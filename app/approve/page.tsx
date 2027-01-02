import { signIn, signOut } from "@/auth";
import { currentUser } from "@/lib/user";
import { db } from "@/lib/db";
import { readApprovalToken } from "@/lib/approval-token";
import { summarize } from "@/lib/labels";
import ApproveCard from "@/components/ApproveCard";
import Logo from "@/components/Logo";

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <main style={{ minHeight: "100vh", display: "grid", placeItems: "center", background: "#0b0d12", color: "#e7eaf1", fontFamily: "system-ui, -apple-system, sans-serif", padding: 20 }}>
      <div style={{ width: "100%", maxWidth: 520, background: "#141821", border: "1px solid #252b38", borderRadius: 16, padding: 28 }}>
        <div style={{ marginBottom: 20 }}>
          <Logo height={36} />
        </div>
        {children}
      </div>
    </main>
  );
}

const linkStyle = { color: "#9db5ff", fontSize: 14 } as const;
const primary = { width: "100%", padding: 12, borderRadius: 10, border: "none", background: "#5b84ff", color: "#fff", fontWeight: 600, fontSize: 15, cursor: "pointer" } as const;

export default async function ApprovePage({ searchParams }: { searchParams: Promise<{ t?: string }> }) {
  const { t } = await searchParams;
  const link = t ? readApprovalToken(t) : null;

  if (!t || !link) {
    return (
      <Shell>
        <h1 style={{ margin: "0 0 8px", fontSize: 20 }}>Link not valid</h1>
        <p style={{ color: "#8b94a7", fontSize: 14, margin: "0 0 18px" }}>This approval link is invalid or has expired. Open the portal and check the Approvals tab.</p>
        <a href="/" style={linkStyle}>Go to the Counsellor Portal</a>
      </Shell>
    );
  }

  const here = `/approve?t=${encodeURIComponent(t)}`;
  const user = await currentUser();

  if (!user) {
    return (
      <Shell>
        <h1 style={{ margin: "0 0 8px", fontSize: 20 }}>Sign in to review</h1>
        <p style={{ color: "#8b94a7", fontSize: 14, margin: "0 0 18px" }}>Sign in as <strong style={{ color: "#e7eaf1" }}>{link.approver}</strong> to review this request.</p>
        <form
          action={async () => {
            "use server";
            await signIn("google", { redirectTo: here });
          }}
        >
          <button type="submit" style={primary}>Sign in with Google</button>
        </form>
      </Shell>
    );
  }

  if (user.email !== link.approver) {
    return (
      <Shell>
        <h1 style={{ margin: "0 0 8px", fontSize: 20 }}>Wrong account</h1>
        <p style={{ color: "#8b94a7", fontSize: 14, margin: "0 0 18px" }}>
          This link is for <strong style={{ color: "#e7eaf1" }}>{link.approver}</strong>. You are signed in as {user.email}.
        </p>
        <form
          action={async () => {
            "use server";
            await signOut({ redirectTo: here });
          }}
        >
          <button type="submit" style={primary}>Sign out and sign in as {link.approver}</button>
        </form>
      </Shell>
    );
  }

  const [r] = await db()`select r.*, c.name as counsellor_name from edit_requests r
                         left join counsellors c on c.email = r.counsellor_email
                         where r.id = ${link.requestId}`;
  if (!r) {
    return (
      <Shell>
        <h1 style={{ margin: "0 0 8px", fontSize: 20 }}>Request not found</h1>
        <a href="/" style={linkStyle}>Go to the Counsellor Portal</a>
      </Shell>
    );
  }

  if (r.status !== "Pending") {
    return (
      <Shell>
        <h1 style={{ margin: "0 0 8px", fontSize: 20 }}>Already decided</h1>
        <p style={{ color: "#8b94a7", fontSize: 14, margin: "0 0 18px" }}>This request was {String(r.status).toLowerCase()} by {r.decided_by}.</p>
        <a href="/" style={linkStyle}>Go to the Counsellor Portal</a>
      </Shell>
    );
  }

  return (
    <Shell>
      <ApproveCard
        id={r.id}
        counsellorName={r.counsellor_name ?? r.counsellor_email}
        counsellorEmail={r.counsellor_email}
        requester={r.requested_by}
        rows={summarize(r.changes)}
      />
    </Shell>
  );
}
