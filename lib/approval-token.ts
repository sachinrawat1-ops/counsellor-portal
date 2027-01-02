import { createHmac, timingSafeEqual } from "crypto";

const DAYS_VALID = 7;

function secret() {
  const s = process.env.AUTH_SECRET;
  if (!s) throw new Error("AUTH_SECRET is not set");
  return s;
}

function sign(payload: string) {
  return createHmac("sha256", secret()).update(payload).digest("base64url");
}

// The token carries only the request id, the approver's email and an expiry, signed with AUTH_SECRET.
// Opening it still requires signing in as that approver.
export function makeApprovalToken(requestId: number, approver: string) {
  const exp = Date.now() + DAYS_VALID * 24 * 60 * 60 * 1000;
  const payload = `${requestId}|${approver.toLowerCase()}|${exp}`;
  return `${Buffer.from(payload).toString("base64url")}.${sign(payload)}`;
}

export function readApprovalToken(token: string): { requestId: number; approver: string } | null {
  const [encoded, signature] = token.split(".");
  if (!encoded || !signature) return null;
  const payload = Buffer.from(encoded, "base64url").toString("utf8");
  const a = Buffer.from(signature);
  const b = Buffer.from(sign(payload));
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  const [id, approver, exp] = payload.split("|");
  if (!id || !approver || Number(exp) < Date.now()) return null;
  return { requestId: Number(id), approver };
}
