"use client";

import { useEffect, useState } from "react";
import Logo from "@/components/Logo";
import { LABELS, summarize } from "@/lib/labels";

type Fields = Record<string, string>;
type Row = { email: string; name: string; employee_type: string; category: string; fields: Fields | null };
type Req = { id: number; counsellor_email: string; counsellor_name: string | null; requested_by: string; approver_email: string | null; changes: Record<string, any>; status: string; created_at: string };
type Form = { email: string; name: string; employee_type: string; category: string; fields: Fields };

const FIELDS = [
  { key: "manager_id", label: "Manager ID", placeholder: "PW123", type: "text" },
  { key: "doj", label: "Date of joining", placeholder: "", type: "date" },
  { key: "ameyo_id", label: "Ameyo ID", placeholder: "", type: "text" },
  { key: "exotel_id", label: "Exotel ID", placeholder: "", type: "text" },
];

const blank: Form = { email: "", name: "", employee_type: "", category: "", fields: {} };

const c = { panel: "#141821", line: "#252b38", text: "#e7eaf1", muted: "#8b94a7", accent: "#5b84ff", ok: "#2fbf71", bad: "#ff6b6b", warn: "#f5b84b" };

const field: React.CSSProperties = {
  width: "100%", padding: "11px 12px", borderRadius: 10, border: `1px solid ${c.line}`,
  background: "#0e1117", color: c.text, fontSize: 14, outline: "none", boxSizing: "border-box",
};
const btn: React.CSSProperties = { padding: "11px 18px", borderRadius: 10, border: "none", background: c.accent, color: "#fff", fontWeight: 600, fontSize: 14, cursor: "pointer" };
const ghost: React.CSSProperties = { padding: "9px 14px", borderRadius: 10, border: `1px solid ${c.line}`, background: "transparent", color: c.text, fontSize: 13, cursor: "pointer" };
const card: React.CSSProperties = { background: c.panel, border: `1px solid ${c.line}`, borderRadius: 14, padding: 22 };
const pill: React.CSSProperties = { display: "inline-block", padding: "3px 10px", borderRadius: 999, background: "rgba(91,132,255,0.15)", color: "#9db5ff", fontSize: 12 };

function Label({ text, children }: { text: string; children: React.ReactNode }) {
  return (
    <label style={{ display: "grid", gap: 6 }}>
      <span style={{ fontSize: 12, color: c.muted }}>{text}</span>
      {children}
    </label>
  );
}

function StatusBadge({ status }: { status: string }) {
  const color = status === "Approved" ? c.ok : status === "Rejected" ? c.bad : c.warn;
  return <span style={{ fontSize: 12, fontWeight: 600, color, border: `1px solid ${color}`, borderRadius: 999, padding: "3px 10px" }}>{status}</span>;
}

export default function Portal({ approver, approvers, signOutAction }: { approver: boolean; approvers: string[]; signOutAction: () => Promise<void> }) {
  const [tab, setTab] = useState<"new" | "search" | "approvals">("new");
  const [categories, setCategories] = useState<string[]>([]);
  const [employeeTypes, setEmployeeTypes] = useState<string[]>([]);
  const [form, setForm] = useState<Form>(blank);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<Row[]>([]);
  const [picked, setPicked] = useState<Row | null>(null);
  const [edit, setEdit] = useState<Form>(blank);
  const [chosenApprover, setChosenApprover] = useState("");
  const [reqs, setReqs] = useState<Req[]>([]);
  const [duplicate, setDuplicate] = useState<Row | null>(null);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<{ ok: boolean; text: string } | null>(null);

  function notify(ok: boolean, text: string) {
    setToast({ ok, text });
    setTimeout(() => setToast(null), 3500);
  }

  useEffect(() => {
    fetch("/api/counsellors").then((r) => r.json()).then((d) => {
      setCategories(d.options.categories);
      setEmployeeTypes(d.options.employeeTypes);
    });
  }, []);

  async function loadRequests() {
    const d = await fetch("/api/requests").then((r) => r.json());
    setReqs(d.rows ?? []);
  }

  useEffect(() => {
    if (tab === "approvals" || tab === "search") loadRequests();
  }, [tab]);

  async function runSearch(text: string) {
    setQuery(text);
    const d = await fetch(`/api/counsellors?q=${encodeURIComponent(text)}`).then((r) => r.json());
    setResults(d.rows ?? []);
  }

  function openEdit(row: Row) {
    setPicked(row);
    setEdit({ email: row.email, name: row.name, employee_type: row.employee_type, category: row.category, fields: { ...(row.fields ?? {}) } });
    setChosenApprover("");
    setDuplicate(null);
    setTab("search");
  }

  async function createEntry(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    const res = await fetch("/api/counsellors", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form),
    });
    const d = await res.json();
    setBusy(false);
    if (res.status === 409 && d.existing) {
      setDuplicate(d.existing);
      return;
    }
    if (!res.ok) {
      notify(false, d.error ?? "Could not save");
      return;
    }
    notify(true, "Counsellor saved.");
    setForm(blank);
  }

  const changedCount = picked
    ? [
        edit.name !== picked.name,
        edit.employee_type !== picked.employee_type,
        edit.category !== picked.category,
        ...FIELDS.map((f) => (edit.fields[f.key] ?? "") !== (picked.fields?.[f.key] ?? "")),
      ].filter(Boolean).length
    : 0;

  async function submitEdit() {
    if (!picked) return;
    const changes: Record<string, unknown> = {};
    if (edit.name !== picked.name) changes.name = edit.name;
    if (edit.employee_type !== picked.employee_type) changes.employee_type = edit.employee_type;
    if (edit.category !== picked.category) changes.category = edit.category;
    const fieldChanges: Fields = {};
    for (const f of FIELDS) {
      const before = picked.fields?.[f.key] ?? "";
      const after = edit.fields[f.key] ?? "";
      if (before !== after) fieldChanges[f.key] = after;
    }
    if (Object.keys(fieldChanges).length) changes.fields = fieldChanges;
    if (!Object.keys(changes).length) {
      notify(false, "No changes to send.");
      return;
    }
    if (!chosenApprover) {
      notify(false, "Choose an approver.");
      return;
    }
    setBusy(true);
    const res = await fetch("/api/requests", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: picked.email, changes, approver: chosenApprover }),
    });
    const d = await res.json();
    setBusy(false);
    if (!res.ok) {
      notify(false, d.error ?? "Could not send request");
      return;
    }
    notify(true, "Sent for approval. Emails are on their way.");
    setPicked(null);
    loadRequests();
  }

  async function decide(id: number, action: "approve" | "reject") {
    const res = await fetch(`/api/requests/${id}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action }),
    });
    const d = await res.json();
    if (!res.ok) {
      notify(false, d.error ?? "Could not update");
      return;
    }
    notify(true, action === "approve" ? "Approved and applied." : "Rejected.");
    loadRequests();
  }

  const tabs: [typeof tab, string][] = [["new", "New entry"], ["search", "Edit a counsellor"]];
  if (approver) tabs.push(["approvals", "Approvals"]);

  return (
    <div style={{ maxWidth: 980, margin: "0 auto", padding: "32px 24px 80px", color: c.text, fontFamily: "system-ui, -apple-system, sans-serif" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 16, marginBottom: 28, paddingBottom: 20, borderBottom: `1px solid ${c.line}` }}>
        <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
          <Logo height={40} />
          <div>
            <h1 style={{ margin: 0, fontSize: 20, fontWeight: 700 }}>Counsellor Portal</h1>
            <p style={{ margin: "2px 0 0", color: c.muted, fontSize: 13 }}>Physics Wallah</p>
          </div>
        </div>
        <div style={{ display: "flex", gap: 12, alignItems: "center", flexWrap: "wrap" }}>
          <div style={{ display: "flex", gap: 4, background: c.panel, border: `1px solid ${c.line}`, borderRadius: 12, padding: 4 }}>
            {tabs.map(([key, label]) => (
              <button
                key={key}
                onClick={() => setTab(key)}
                style={{
                  padding: "8px 14px", borderRadius: 9, border: "none", cursor: "pointer", fontSize: 13, fontWeight: 600,
                  background: tab === key ? c.accent : "transparent", color: tab === key ? "#fff" : c.muted,
                }}
              >
                {label}
              </button>
            ))}
          </div>
          <form action={signOutAction}>
            <button type="submit" style={ghost}>Sign out</button>
          </form>
        </div>
      </div>

      {toast && (
        <div style={{ position: "fixed", bottom: 24, right: 24, padding: "12px 16px", borderRadius: 10, background: toast.ok ? c.ok : c.bad, color: "#fff", fontWeight: 600, fontSize: 14, boxShadow: "0 8px 24px rgba(0,0,0,0.4)" }}>
          {toast.text}
        </div>
      )}

      {tab === "new" && (
        <form onSubmit={createEntry} style={card}>
          <h2 style={{ margin: "0 0 4px", fontSize: 18 }}>Add a counsellor</h2>
          <p style={{ margin: "0 0 22px", color: c.muted, fontSize: 13 }}>
            If the email already exists, you'll be offered an edit request instead of a duplicate.
          </p>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16 }}>
            <Label text="Work email">
              <input required type="email" style={field} value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
            </Label>
            <Label text="Full name">
              <input required style={field} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
            </Label>
            <Label text="Employee type">
              <select required style={field} value={form.employee_type} onChange={(e) => setForm({ ...form, employee_type: e.target.value })}>
                <option value="">Select…</option>
                {employeeTypes.map((t) => <option key={t} value={t}>{t}</option>)}
              </select>
            </Label>
            <Label text="Category">
              <select required style={field} value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
                <option value="">Select…</option>
                {categories.map((t) => <option key={t} value={t}>{t}</option>)}
              </select>
            </Label>
            {FIELDS.map((f) => (
              <Label key={f.key} text={f.label}>
                <input
                  type={f.type}
                  placeholder={f.placeholder}
                  style={field}
                  value={form.fields[f.key] ?? ""}
                  onChange={(e) => setForm({ ...form, fields: { ...form.fields, [f.key]: e.target.value } })}
                />
              </Label>
            ))}
          </div>
          <div style={{ display: "flex", justifyContent: "flex-end", marginTop: 26 }}>
            <button type="submit" disabled={busy} style={{ ...btn, opacity: busy ? 0.6 : 1 }}>
              {busy ? "Saving…" : "Save counsellor"}
            </button>
          </div>
        </form>
      )}

      {tab === "search" && (
        <div style={{ display: "grid", gap: 20 }}>
          <div style={card}>
            <input
              placeholder="Search by name or email"
              value={query}
              onChange={(e) => runSearch(e.target.value)}
              style={{ ...field, padding: "13px 14px", fontSize: 15 }}
            />
            <div style={{ display: "grid", gap: 8, marginTop: 14 }}>
              {query && results.length === 0 && <p style={{ color: c.muted, fontSize: 13, margin: 0 }}>No counsellors found.</p>}
              {results.map((r) => (
                <div key={r.email} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, padding: "12px 14px", borderRadius: 10, border: `1px solid ${c.line}`, flexWrap: "wrap" }}>
                  <div>
                    <div style={{ fontWeight: 600 }}>{r.name}</div>
                    <div style={{ color: c.muted, fontSize: 13 }}>{r.email}</div>
                  </div>
                  <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                    <span style={pill}>{r.category}</span>
                    <button style={ghost} onClick={() => openEdit(r)}>Request edit</button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {picked && (
            <div style={card}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 20, flexWrap: "wrap", gap: 8 }}>
                <div>
                  <h2 style={{ margin: 0, fontSize: 18 }}>Edit {picked.name}</h2>
                  <p style={{ margin: "4px 0 0", color: c.muted, fontSize: 13 }}>
                    {picked.email} · {changedCount} change{changedCount === 1 ? "" : "s"}
                  </p>
                </div>
                <button style={ghost} onClick={() => setPicked(null)}>Close</button>
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16 }}>
                <Label text="Full name">
                  <input style={field} value={edit.name} onChange={(e) => setEdit({ ...edit, name: e.target.value })} />
                </Label>
                <Label text="Employee type">
                  <select style={field} value={edit.employee_type} onChange={(e) => setEdit({ ...edit, employee_type: e.target.value })}>
                    {employeeTypes.map((t) => <option key={t} value={t}>{t}</option>)}
                  </select>
                </Label>
                <Label text="Category">
                  <select style={field} value={edit.category} onChange={(e) => setEdit({ ...edit, category: e.target.value })}>
                    {categories.map((t) => <option key={t} value={t}>{t}</option>)}
                  </select>
                </Label>
                {FIELDS.map((f) => (
                  <Label key={f.key} text={f.label}>
                    <input
                      type={f.type}
                      placeholder={f.placeholder}
                      style={field}
                      value={edit.fields[f.key] ?? ""}
                      onChange={(e) => setEdit({ ...edit, fields: { ...edit.fields, [f.key]: e.target.value } })}
                    />
                  </Label>
                ))}
              </div>
              <div style={{ marginTop: 20 }}>
                <Label text="Send approval to">
                  <select required style={field} value={chosenApprover} onChange={(e) => setChosenApprover(e.target.value)}>
                    <option value="">Choose an approver…</option>
                    {approvers.map((a) => <option key={a} value={a}>{a}</option>)}
                  </select>
                </Label>
              </div>
              <div style={{ display: "flex", justifyContent: "flex-end", marginTop: 24 }}>
                <button onClick={submitEdit} disabled={busy || changedCount === 0} style={{ ...btn, opacity: changedCount === 0 ? 0.5 : 1 }}>
                  Send for approval
                </button>
              </div>
            </div>
          )}

          {!approver && reqs.length > 0 && (
            <div style={card}>
              <h3 style={{ margin: "0 0 10px", fontSize: 15 }}>Your recent requests</h3>
              {reqs.slice(0, 8).map((r) => (
                <div key={r.id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, padding: "10px 0", borderTop: `1px solid ${c.line}`, fontSize: 14, flexWrap: "wrap" }}>
                  <span>
                    {r.counsellor_name ?? r.counsellor_email}
                    {r.approver_email && <span style={{ color: c.muted, fontSize: 12 }}> · {r.approver_email}</span>}
                  </span>
                  <StatusBadge status={r.status} />
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {tab === "approvals" && approver && (
        <div style={{ display: "grid", gap: 14 }}>
          {reqs.length === 0 && (
            <div style={{ ...card, textAlign: "center", color: c.muted }}>No pending requests. You're all caught up.</div>
          )}
          {reqs.map((r) => (
            <div key={r.id} style={card}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", flexWrap: "wrap", gap: 8 }}>
                <div>
                  <div style={{ fontWeight: 600 }}>{r.counsellor_name ?? r.counsellor_email}</div>
                  <div style={{ color: c.muted, fontSize: 13 }}>{r.counsellor_email} · requested by {r.requested_by}</div>
                </div>
                <StatusBadge status={r.status} />
              </div>
              <div style={{ marginTop: 14, display: "grid", gap: 6, background: "#0e1117", borderRadius: 10, padding: 14 }}>
                {summarize(r.changes).map(([k, v]) => (
                  <div key={k} style={{ display: "flex", gap: 12, fontSize: 14 }}>
                    <span style={{ color: c.muted, minWidth: 150 }}>{k}</span>
                    <span>{v}</span>
                  </div>
                ))}
              </div>
              {r.status === "Pending" && (
                <div style={{ display: "flex", gap: 10, justifyContent: "flex-end", marginTop: 16 }}>
                  <button style={ghost} onClick={() => decide(r.id, "reject")}>Reject</button>
                  <button style={btn} onClick={() => decide(r.id, "approve")}>Approve</button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {duplicate && (
        <div onClick={() => setDuplicate(null)} style={{ position: "fixed", inset: 0, background: "rgba(5,7,12,0.7)", display: "grid", placeItems: "center", padding: 20 }}>
          <div onClick={(e) => e.stopPropagation()} style={{ ...card, maxWidth: 440, width: "100%", boxShadow: "0 20px 60px rgba(0,0,0,0.5)" }}>
            <div style={{ ...pill, background: "rgba(245,184,75,0.15)", color: "#f5c96b", marginBottom: 12 }}>Already exists</div>
            <h2 style={{ margin: "0 0 8px", fontSize: 18 }}>This counsellor is already in the system</h2>
            <div style={{ border: `1px solid ${c.line}`, borderRadius: 10, padding: 14, margin: "14px 0" }}>
              <div style={{ fontWeight: 600 }}>{duplicate.name}</div>
              <div style={{ color: c.muted, fontSize: 13 }}>{duplicate.email}</div>
              <div style={{ color: c.muted, fontSize: 13, marginTop: 6 }}>{duplicate.employee_type} · {duplicate.category}</div>
            </div>
            <p style={{ color: c.muted, fontSize: 13, margin: "0 0 18px" }}>
              To change this entry, request an edit so an approver can review it.
            </p>
            <div style={{ display: "flex", justifyContent: "flex-end", gap: 10 }}>
              <button style={ghost} onClick={() => setDuplicate(null)}>Cancel</button>
              <button style={btn} onClick={() => openEdit(duplicate)}>Request edit instead</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
