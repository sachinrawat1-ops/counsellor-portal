"use client";

import { useEffect, useState } from "react";

type Row = {
  email: string;
  name: string;
  employee_type: string;
  category: string;
  fields: Record<string, string> | null;
};

const FIELDS = [
  { key: "manager_id", label: "Manager ID (e.g. PW123)" },
  { key: "doj", label: "Date of joining", type: "date" },
  { key: "ameyo_id", label: "Ameyo ID" },
  { key: "exotel_id", label: "Exotel ID" },
];

const emptyForm = {
  email: "",
  name: "",
  employee_type: "",
  category: "",
  fields: {} as Record<string, string>,
};

export default function Portal({ email, approver }: { email: string; approver: boolean }) {
  const [tab, setTab] = useState<"new" | "search" | "approvals">("new");
  const [categories, setCategories] = useState<string[]>([]);
  const [employeeTypes, setEmployeeTypes] = useState<string[]>([]);
  const [message, setMessage] = useState("");
  const [duplicate, setDuplicate] = useState<Row | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<Row[]>([]);
  const [picked, setPicked] = useState<Row | null>(null);
  const [edit, setEdit] = useState(emptyForm);
  const [pending, setPending] = useState<any[]>([]);

  useEffect(() => {
    fetch("/api/counsellors")
      .then((r) => r.json())
      .then((d) => {
        setCategories(d.options.categories);
        setEmployeeTypes(d.options.employeeTypes);
      });
  }, []);

  useEffect(() => {
    if (tab === "approvals") loadPending();
  }, [tab]);

  async function loadPending() {
    const d = await fetch("/api/requests").then((r) => r.json());
    setPending(d.rows ?? []);
  }

  async function runSearch(text: string) {
    setQuery(text);
    const d = await fetch(`/api/counsellors?q=${encodeURIComponent(text)}`).then((r) => r.json());
    setResults(d.rows ?? []);
  }

  function openEdit(row: Row) {
    setPicked(row);
    setEdit({
      email: row.email,
      name: row.name,
      employee_type: row.employee_type,
      category: row.category,
      fields: { ...(row.fields ?? {}) },
    });
    setDuplicate(null);
    setTab("search");
    setMessage("");
  }

  async function createEntry(e: React.FormEvent) {
    e.preventDefault();
    setMessage("");
    const res = await fetch("/api/counsellors", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form),
    });
    const d = await res.json();
    if (res.status === 409 && d.existing) {
      setDuplicate(d.existing);
      return;
    }
    if (!res.ok) {
      setMessage(d.error ?? "Could not save");
      return;
    }
    setMessage("Saved.");
    setForm(emptyForm);
  }

  async function submitEdit() {
    if (!picked) return;
    const changes: Record<string, unknown> = {};
    if (edit.name !== picked.name) changes.name = edit.name;
    if (edit.employee_type !== picked.employee_type) changes.employee_type = edit.employee_type;
    if (edit.category !== picked.category) changes.category = edit.category;
    const fieldChanges: Record<string, string> = {};
    for (const f of FIELDS) {
      const before = picked.fields?.[f.key] ?? "";
      const after = edit.fields[f.key] ?? "";
      if (before !== after) fieldChanges[f.key] = after;
    }
    if (Object.keys(fieldChanges).length) changes.fields = fieldChanges;
    if (!Object.keys(changes).length) {
      setMessage("No changes made.");
      return;
    }
    const res = await fetch("/api/requests", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: picked.email, changes }),
    });
    const d = await res.json();
    if (!res.ok) {
      setMessage(d.error ?? "Could not send request");
      return;
    }
    setMessage("Request sent for approval.");
    setPicked(null);
  }

  async function decide(id: number, action: "approve" | "reject") {
    await fetch(`/api/requests/${id}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action }),
    });
    loadPending();
  }

  const select = (value: string, onChange: (v: string) => void, options: string[], placeholder: string) => (
    <select required value={value} onChange={(e) => onChange(e.target.value)}>
      <option value="">{placeholder}</option>
      {options.map((o) => (
        <option key={o} value={o}>{o}</option>
      ))}
    </select>
  );

  return (
    <div style={{ maxWidth: 900, margin: "0 auto", padding: 24, fontFamily: "system-ui" }}>
      <p>Signed in as {email}</p>
      <nav style={{ display: "flex", gap: 8, marginBottom: 16 }}>
        <button onClick={() => setTab("new")}>New Entry</button>
        <button onClick={() => setTab("search")}>Search & Request Edit</button>
        {approver && <button onClick={() => setTab("approvals")}>Approvals</button>}
      </nav>
      {message && <p>{message}</p>}

      {tab === "new" && (
        <form onSubmit={createEntry} style={{ display: "grid", gap: 10, maxWidth: 480 }}>
          <input required type="email" placeholder="Email" value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })} />
          <input required placeholder="Name" value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })} />
          {select(form.employee_type, (v) => setForm({ ...form, employee_type: v }), employeeTypes, "Employee type")}
          {select(form.category, (v) => setForm({ ...form, category: v }), categories, "Category")}
          {FIELDS.map((f) => (
            <label key={f.key} style={{ display: "grid", gap: 4 }}>
              {f.label}
              <input
                type={f.type ?? "text"}
                value={form.fields[f.key] ?? ""}
                onChange={(e) => setForm({ ...form, fields: { ...form.fields, [f.key]: e.target.value } })}
              />
            </label>
          ))}
          <button type="submit">Save new counsellor</button>
        </form>
      )}

      {tab === "search" && (
        <div>
          <input placeholder="Search by name or email" value={query}
            onChange={(e) => runSearch(e.target.value)} style={{ width: 360 }} />
          <ul>
            {results.map((r) => (
              <li key={r.email}>
                {r.name} · {r.email} · {r.category}{" "}
                <button onClick={() => openEdit(r)}>Request edit</button>
              </li>
            ))}
          </ul>

          {picked && (
            <div style={{ marginTop: 16, display: "grid", gap: 10, maxWidth: 480 }}>
              <h3>Request edit for {picked.email}</h3>
              <input value={edit.name} onChange={(e) => setEdit({ ...edit, name: e.target.value })} />
              {select(edit.employee_type, (v) => setEdit({ ...edit, employee_type: v }), employeeTypes, "Employee type")}
              {select(edit.category, (v) => setEdit({ ...edit, category: v }), categories, "Category")}
              {FIELDS.map((f) => (
                <label key={f.key} style={{ display: "grid", gap: 4 }}>
                  {f.label}
                  <input
                    type={f.type ?? "text"}
                    value={edit.fields[f.key] ?? ""}
                    onChange={(e) => setEdit({ ...edit, fields: { ...edit.fields, [f.key]: e.target.value } })}
                  />
                </label>
              ))}
              <button onClick={submitEdit}>Send for approval</button>
            </div>
          )}
        </div>
      )}

      {tab === "approvals" && approver && (
        <div>
          {pending.length === 0 && <p>No pending requests.</p>}
          {pending.map((r) => (
            <div key={r.id} style={{ border: "1px solid #ccc", padding: 12, marginBottom: 10 }}>
              <p>
                <b>{r.counsellor_name ?? r.counsellor_email}</b> ({r.counsellor_email}), requested by {r.requested_by}
              </p>
              <pre>{JSON.stringify(r.changes, null, 2)}</pre>
              <button onClick={() => decide(r.id, "approve")}>Approve</button>{" "}
              <button onClick={() => decide(r.id, "reject")}>Reject</button>
            </div>
          ))}
        </div>
      )}

      {duplicate && (
        <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.4)", display: "grid", placeItems: "center" }}>
          <div style={{ background: "white", padding: 24, borderRadius: 8, maxWidth: 420 }}>
            <h3>This counsellor already exists</h3>
            <p>{duplicate.name} · {duplicate.email} · {duplicate.category}</p>
            <p>To change this entry, request an edit instead of adding a new one.</p>
            <button onClick={() => openEdit(duplicate)}>Request edit instead</button>{" "}
            <button onClick={() => setDuplicate(null)}>Cancel</button>
          </div>
        </div>
      )}
    </div>
  );
}
