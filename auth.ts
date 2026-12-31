import NextAuth from "next-auth";
import Google from "next-auth/providers/google";
import { WORK_DOMAIN } from "@/lib/config";

export const { handlers, auth, signIn, signOut } = NextAuth({
  providers: [
    Google({
      authorization: { params: { hd: WORK_DOMAIN, prompt: "select_account" } },
    }),
  ],
  callbacks: {
    async signIn({ profile }) {
      const email = String(profile?.email ?? "").toLowerCase();
      const hd = (profile as { hd?: string } | undefined)?.hd;
      return email.endsWith("@" + WORK_DOMAIN) && hd === WORK_DOMAIN;
    },
    async session({ session, token }) {
      if (session.user && token.email) session.user.email = String(token.email);
      return session;
    },
  },
});
