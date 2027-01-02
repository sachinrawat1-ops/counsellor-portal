export const WORK_DOMAIN = "pw.live";

// Paste the full CATEGORIES list from Portal.gs here. Keep "Other Team" in it.
export const CATEGORIES = ["Saarthi", "Other Team"];

export const EMPLOYEE_TYPES = ["GIG", "Inhouse", "BPO"];

// Comma-separated in Vercel, e.g. sachin.rawat1@pw.live,rajeev.kumar5@pw.live
export const APPROVER_EMAILS = (process.env.APPROVER_EMAILS ?? "")
  .split(",")
  .map((s) => s.trim().toLowerCase())
  .filter(Boolean);

export const APP_URL = process.env.APP_URL ?? "https://counsellor-portal-omega.vercel.app";

export function isApprover(email: string) {
  return APPROVER_EMAILS.includes(email.toLowerCase());
}
