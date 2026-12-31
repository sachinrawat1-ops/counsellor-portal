import { signIn, signOut } from "@/auth";
import { currentUser } from "@/lib/user";
import Portal from "@/components/Portal";

export default async function Home() {
  const user = await currentUser();

  if (!user) {
    return (
      <main style={{ padding: 40, fontFamily: "system-ui" }}>
        <h1>Counsellor Portal</h1>
        <p>Sign in with your work Google account.</p>
        <form
          action={async () => {
            "use server";
            await signIn("google");
          }}
        >
          <button type="submit">Sign in with Google</button>
        </form>
      </main>
    );
  }

  return (
    <main>
      <div style={{ maxWidth: 900, margin: "0 auto", padding: "16px 24px 0" }}>
        <form
          action={async () => {
            "use server";
            await signOut();
          }}
        >
          <button type="submit">Sign out</button>
        </form>
      </div>
      <Portal email={user.email} approver={user.approver} />
    </main>
  );
}
