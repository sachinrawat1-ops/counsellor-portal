import { auth } from "@/auth";
import { isApprover } from "@/lib/config";

export async function currentUser() {
  const session = await auth();
  const email = session?.user?.email?.toLowerCase();
  if (!email) return null;
  return { email, approver: isApprover(email) };
}
