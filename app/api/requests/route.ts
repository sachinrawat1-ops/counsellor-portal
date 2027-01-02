import { NextResponse } from "next/server";
import { audit, db } from "@/lib/db";
import { currentUser } from "@/lib/user";
import { isApprover } from "@/lib/config";
import { notifyApproverOfRequest, notifyRequesterSubmitted } from "@/lib/mail";

export async function GET() {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: "Not signed in" }, { status: 401 });

  const sql = db();
  const rows = user.approver
    ? await sql`select r.*, c.name as counsellor_name from edit_requests r
                left join counsellors c on c.email = r.counsellor_email
                where r.status = 'Pending'
                  and (r.approver_email = ${user.email} or r.approver_email is null)
                order by r.created_at`
    : await sql`select r.*, c.name as counsellor_name from edit_requests r
                left join counsellors c on c.email = r.counsellor_email
                where r.requested_by = ${user.email} order by r.created_at desc`;

  return NextResponse.json({ rows, approver: user.approver });
}

export async function POST(req: Request) {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: "Not signed in" }, { status: 401 });

  const body = await req.json();
  const email = String(body.email ?? "").trim().toLowerCase();
  const approver = String(body.approver ?? "").trim().toLowerCase();
  const changes = body.changes && typeof body.changes === "object" ? body.changes : {};
  if (!isApprover(approver))
    return NextResponse.json({ error: "Choose an approver" }, { status: 400 });
  if (!Object.keys(changes).length)
    return NextResponse.json({ error: "No changes" }, { status: 400 });

  const sql = db();
  const found = await sql`select email, name from counsellors where email = ${email}`;
  if (!found.length)
    return NextResponse.json({ error: "Counsellor not found" }, { status: 404 });

  const [created] = await sql`insert into edit_requests (counsellor_email, requested_by, changes, approver_email)
            values (${email}, ${user.email}, ${JSON.stringify(changes)}::jsonb, ${approver})
            returning id`;
  await audit(user.email, "request_edit", { email, changes, approver });

  await notifyApproverOfRequest({
    requestId: created.id,
    approver,
    requester: user.email,
    counsellorName: found[0].name,
    counsellorEmail: email,
    changes,
  });
  await notifyRequesterSubmitted({ to: user.email, counsellorName: found[0].name, approver, changes });

  return NextResponse.json({ ok: true });
}
