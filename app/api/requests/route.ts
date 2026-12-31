import { NextResponse } from "next/server";
import { audit, db } from "@/lib/db";
import { currentUser } from "@/lib/user";

export async function GET() {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: "Not signed in" }, { status: 401 });

  const sql = db();
  const rows = user.approver
    ? await sql`select r.*, c.name as counsellor_name from edit_requests r
                left join counsellors c on c.email = r.counsellor_email
                where r.status = 'Pending' order by r.created_at`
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
  const changes = body.changes && typeof body.changes === "object" ? body.changes : {};
  if (!Object.keys(changes).length)
    return NextResponse.json({ error: "No changes" }, { status: 400 });

  const sql = db();
  const found = await sql`select email from counsellors where email = ${email}`;
  if (!found.length)
    return NextResponse.json({ error: "Counsellor not found" }, { status: 404 });

  await sql`insert into edit_requests (counsellor_email, requested_by, changes)
            values (${email}, ${user.email}, ${JSON.stringify(changes)}::jsonb)`;
  await audit(user.email, "request_edit", { email, changes });
  return NextResponse.json({ ok: true });
}
