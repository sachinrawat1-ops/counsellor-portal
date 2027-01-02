import { NextResponse } from "next/server";
import { audit, db } from "@/lib/db";
import { currentUser } from "@/lib/user";
import { notifyRequesterDecided } from "@/lib/mail";

export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  if (!user.approver)
    return NextResponse.json({ error: "Only approvers can decide" }, { status: 403 });

  const { id } = await params;
  const { action } = await req.json();
  if (action !== "approve" && action !== "reject")
    return NextResponse.json({ error: "Bad action" }, { status: 400 });

  const sql = db();
  const [r] = await sql`select * from edit_requests where id = ${Number(id)}`;
  if (!r) return NextResponse.json({ error: "Not found" }, { status: 404 });
  if (r.approver_email && r.approver_email !== user.email)
    return NextResponse.json({ error: "This request is assigned to another approver" }, { status: 403 });
  if (r.status !== "Pending")
    return NextResponse.json({ error: "Already decided" }, { status: 409 });

  if (action === "approve") {
    const [row] = await sql`select * from counsellors where email = ${r.counsellor_email}`;
    if (!row) return NextResponse.json({ error: "Counsellor missing" }, { status: 404 });
    const c = r.changes ?? {};
    const newFields = { ...(row.fields ?? {}), ...(c.fields ?? {}) };
    await sql`update counsellors set
                name = ${c.name ?? row.name},
                employee_type = ${c.employee_type ?? row.employee_type},
                category = ${c.category ?? row.category},
                fields = ${JSON.stringify(newFields)}::jsonb,
                updated_at = now()
              where email = ${row.email}`;
  }

  const status = action === "approve" ? "Approved" : "Rejected";
  await sql`update edit_requests set status = ${status}, decided_by = ${user.email}, decided_at = now()
            where id = ${r.id}`;
  await audit(user.email, action, { request_id: r.id, email: r.counsellor_email });

  const [cn] = await sql`select name from counsellors where email = ${r.counsellor_email}`;
  await notifyRequesterDecided({
    to: r.requested_by,
    counsellorName: cn?.name ?? r.counsellor_email,
    status,
    decidedBy: user.email,
  });

  return NextResponse.json({ ok: true });
}
