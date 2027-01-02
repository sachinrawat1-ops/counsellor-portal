import { signIn, signOut } from "@/auth";
import { currentUser } from "@/lib/user";
import { APPROVER_EMAILS } from "@/lib/config";
import Portal from "@/components/Portal";
import Logo from "@/components/Logo";

export default async function Home() {
  const user = await currentUser();

  if (!user) {
    return (
      <main style={{ minHeight: "100vh", display: "grid", placeItems: "center", background: "#0b0d12", color: "#e7eaf1", fontFamily: "system-ui, -apple-system, sans-serif", padding: 20 }}>
        <div style={{ width: "100%", maxWidth: 380, background: "#141821", border: "1px solid #252b38", borderRadius: 16, padding: 32, textAlign: "center" }}>
          <div style={{ display: "flex", justifyContent: "center", marginBottom: 18 }}>
            <Logo height={44} />
          </div>
          <h1 style={{ margin: "0 0 8px", fontSize: 22 }}>Counsellor Portal</h1>
          <p style={{ margin: "0 0 24px", color: "#8b94a7", fontSize: 14 }}>Sign in with your work Google account to continue.</p>
          <form
            action={async () => {
              "use server";
              await signIn("google");
            }}
          >
            <button type="submit" style={{ width: "100%", padding: 12, borderRadius: 10, border: "none", background: "#5b84ff", color: "#fff", fontWeight: 600, fontSize: 15, cursor: "pointer" }}>
              Sign in with Google
            </button>
          </form>
        </div>
      </main>
    );
  }

  return (
    <main style={{ minHeight: "100vh", background: "#0b0d12" }}>
      <Portal
        approver={user.approver}
        approvers={APPROVER_EMAILS}
        signOutAction={async () => {
          "use server";
          await signOut();
        }}
      />
    </main>
  );
}
