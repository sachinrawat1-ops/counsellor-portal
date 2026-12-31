import { NextResponse } from "next/server";
import { audit, db } from "@/lib/db";
import { currentUser } from "@/lib/user";
import { CATEGORIES, EMPLOYEE_TYPES } from "@/lib/config";

export async function GET(req: Request) {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: "Not signed in" }, { status: 401 });

  const q = (new URL(req.url).searchParams.get("q") ?? "").trim();
  const sql = db();
  const like = `%${q}%`;
  const rows = q
    ? await sql`select * from counsellors where email ilike ${like} or name ilike ${like} order by name limit 50`
    : await sql`select * from counsellors order by name limit 50`;

  return NextResponse.json({
    rows,
    options: { categories: CATEGORIES, employeeTypes: EMPLOYEE_TYPES },
  });
}

export async function POST(req: Request) {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: "Not signed in" }, { status: 401 });

  const body = await req.json();
  const email = String(body.email ?? "").trim().toLowerCase();
  const name = String(body.name ?? "").trim();
  const employee_type = String(body.employee_type ?? "");
  const category = String(body.category ?? "");
  const fields: Record<string, string> =
    body.fields && typeof body.fields === "object" ? body.fields : {};

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
    return NextResponse.json({ error: "Enter a valid email" }, { status: 400 });
  if (!name) return NextResponse.json({ error: "Name is required" }, { status: 400 });
  if (!EMPLOYEE_TYPES.includes(employee_type))
    return NextResponse.json({ error: "Choose an employee type" }, { status: 400 });
  if (!CATEGORIES.includes(category))
    return NextResponse.json({ error: "Choose a category" }, { status: 400 });
  if (!fields.doj)
    return NextResponse.json({ error: "Date of joining is required" }, { status: 400 });
  if (fields.manager_id && !/^PW\d+$/.test(fields.manager_id))
    return NextResponse.json({ error: "Manager ID must look like PW123" }, { status: 400 });
  if ((fields.ameyo_id ?? "").includes("@") || (fields.exotel_id ?? "").includes("@"))
    return NextResponse.json({ error: "Ameyo/Exotel IDs cannot be email addresses" }, { status: 400 });

  const sql = db();
  const existing = await sql`select * from counsellors where email = ${email}`;
  if (existing.length)
    return NextResponse.json({ error: "exists", existing: existing[0] }, { status: 409 });

  try {
    await sql`insert into counsellors (email, name, employee_type, category, fields, created_by)
              values (${email}, ${name}, ${employee_type}, ${category}, ${JSON.stringify(fields)}::jsonb, ${user.email})`;
  } catch (err: any) {
    if (err?.code === "23505")
      return NextResponse.json({ error: "exists" }, { status: 409 });
    throw err;
  }

  await audit(user.email, "create", { email });
  return NextResponse.json({ ok: true });
}
