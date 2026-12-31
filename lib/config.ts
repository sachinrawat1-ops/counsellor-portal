export const WORK_DOMAIN = "physicswallah.org";

// Paste the full CATEGORIES list from Portal.gs here. Keep "Other Team" in it.
export const CATEGORIES = ["Saarthi", "Other Team"];

export const EMPLOYEE_TYPES = ["GIG", "Inhouse", "BPO"];

export const APPROVER_EMAILS = (process.env.APPROVER_EMAILS ?? "")
  .split(",")
  .map((s) => s.trim().toLowerCase())
  .filter(Boolean);

export function isApprover(email: string) {
  return APPROVER_EMAILS.includes(email.toLowerCase());
}
