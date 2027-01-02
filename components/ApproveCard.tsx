"use client";

import { useState } from "react";

type Props = {
  id: number;
  counsellorName: string;
  counsellorEmail: string;
  requester: string;
  rows: [string, string][];
};

const line = "#252b38";
const muted = "#8b94a7";

export default function ApproveCard({ id, counsellorName, counsellorEmail, requester, rows }: Props) {
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function decide(action: "approve" | "reject") {
    setBusy(true);
    setError(null);
    const res = await fetch(`/api/requests/${id}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action }),
    });
    const d = await res.json().catch(() => ({}));
    setBusy(false);
    if (!res.ok) {
      setError(d.error ?? "Could not update this request.");
      return;
    }
    setDone(action === "approve" ? "Approved. The changes are now applied." : "Rejected. The requester has been notified.");
  }

  if (done) {
    return (
      <div>
        <h1 style={{ margin: "0 0 8px", fontSize: 20 }}>Done</h1>
        <p style={{ color: muted, margin: "0 0 20px", fontSize: 14 }}>{done}</p>
        <a href="/" style={{ color: "#9db5ff", fontSize: 14 }}>Open the Counsellor Portal</a>
      </div>
    );
  }

  return (
    <div>
      <h1 style={{ margin: "0 0 6px", fontSize: 20 }}>Review edit request</h1>
      <p style={{ color: muted, margin: "0 0 18px", fontSize: 14 }}>
        {requester} asked to change <strong style={{ color: "#e7eaf1" }}>{counsellorName}</strong> ({counsellorEmail}).
      </p>
      <div style={{ display: "grid", gap: 8, background: "#0e1117", border: `1px solid ${line}`, borderRadius: 10, padding: 14 }}>
        {rows.map(([k, v]) => (
          <div key={k} style={{ display: "flex", gap: 12, fontSize: 14 }}>
            <span style={{ color: muted, minWidth: 130 }}>{k}</span>
            <span>{v}</span>
          </div>
        ))}
      </div>
      {error && <p style={{ color: "#ff6b6b", fontSize: 13, margin: "14px 0 0" }}>{error}</p>}
      <div style={{ display: "flex", gap: 10, justifyContent: "flex-end", marginTop: 20 }}>
        <button
          disabled={busy}
          onClick={() => decide("reject")}
          style={{ padding: "11px 18px", borderRadius: 10, border: `1px solid ${line}`, background: "transparent", color: "#e7eaf1", fontSize: 14, cursor: "pointer" }}
        >
          Reject
        </button>
        <button
          disabled={busy}
          onClick={() => decide("approve")}
          style={{ padding: "11px 18px", borderRadius: 10, border: "none", background: "#5b84ff", color: "#fff", fontWeight: 600, fontSize: 14, cursor: "pointer", opacity: busy ? 0.6 : 1 }}
        >
          {busy ? "Saving…" : "Approve"}
        </button>
      </div>
    </div>
  );
}
