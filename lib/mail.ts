import nodemailer, { Transporter } from "nodemailer";
import { APP_URL } from "@/lib/config";
import { makeApprovalToken } from "@/lib/approval-token";
import { summarize } from "@/lib/labels";

let transporter: Transporter | null = null;

function getTransporter(): Transporter | null {
  const user = process.env.GMAIL_USER;
  const pass = process.env.GMAIL_APP_PASSWORD;
  if (!user || !pass) return null;
  transporter ??= nodemailer.createTransport({
    host: "smtp.gmail.com",
    port: 465,
    secure: true,
    auth: { user, pass },
  });
  return transporter;
}

function esc(s: unknown) {
  return String(s ?? "").replace(/[&<>"']/g, (ch) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" } as Record<string, string>)[ch]
  );
}

// Sends from the work Gmail account through Gmail SMTP. If the App Password is missing or the send fails,
// the app still works; the error is logged.
export async function sendMail(to: string[], subject: string, html: string) {
  const t = getTransporter();
  if (!t || to.length === 0) {
    console.warn("Email skipped: GMAIL_USER / GMAIL_APP_PASSWORD or recipient missing");
    return;
  }
  try {
    await t.sendMail({
      from: `"Counsellor Portal" <${process.env.GMAIL_USER}>`,
      to,
      subject,
      html,
    });
  } catch (err) {
    console.error("Email error", err);
  }
}

function shell(body: string) {
  return `<div style="font-family:system-ui,-apple-system,sans-serif;max-width:560px;margin:0 auto;color:#1b1f2a">
<div style="padding:20px 0;font-weight:700;font-size:16px;color:#5b84ff">Physics Wallah · Counsellor Portal</div>
<div style="background:#ffffff;border:1px solid #e5e8ef;border-radius:12px;padding:24px">${body}</div>
<p style="color:#8b94a7;font-size:12px;margin:16px 0 0">Automated message from the Counsellor Portal.</p>
</div>`;
}

function changeRows(changes: Record<string, any>) {
  return summarize(changes)
    .map(([k, v]) => `<tr><td style="padding:6px 16px 6px 0;color:#6b7280;vertical-align:top">${esc(k)}</td><td style="padding:6px 0">${esc(v)}</td></tr>`)
    .join("");
}

function button(href: string, label: string, color: string) {
  return `<a href="${href}" style="display:inline-block;padding:12px 20px;border-radius:8px;background:${color};color:#ffffff;text-decoration:none;font-weight:600">${label}</a>`;
}

export async function notifyApproverOfRequest(p: {
  requestId: number;
  approver: string;
  requester: string;
  counsellorName: string;
  counsellorEmail: string;
  changes: Record<string, any>;
}) {
  const link = `${APP_URL}/approve?t=${makeApprovalToken(p.requestId, p.approver)}`;
  const html = shell(`
    <h2 style="margin:0 0 6px;font-size:18px">Edit request needs your approval</h2>
    <p style="margin:0 0 16px;color:#6b7280;font-size:14px">${esc(p.requester)} asked to change <strong>${esc(p.counsellorName)}</strong> (${esc(p.counsellorEmail)}).</p>
    <table style="font-size:14px;border-collapse:collapse;margin-bottom:20px">${changeRows(p.changes)}</table>
    <p style="margin:0 0 16px">${button(link, "Review and approve", "#5b84ff")}</p>
    <p style="color:#8b94a7;font-size:12px;margin:0">You will be asked to sign in with your work Google account. This link expires in 7 days.</p>`);
  await sendMail([p.approver], `Approval needed: ${p.counsellorName}`, html);
}

export async function notifyRequesterSubmitted(p: {
  to: string;
  counsellorName: string;
  approver: string;
  changes: Record<string, any>;
}) {
  const html = shell(`
    <h2 style="margin:0 0 6px;font-size:18px">Your edit request was sent</h2>
    <p style="margin:0 0 16px;color:#6b7280;font-size:14px">Changes to <strong>${esc(p.counsellorName)}</strong> are waiting for <strong>${esc(p.approver)}</strong>. You will get an email when it is decided.</p>
    <table style="font-size:14px;border-collapse:collapse">${changeRows(p.changes)}</table>`);
  await sendMail([p.to], `Edit request sent: ${p.counsellorName}`, html);
}

export async function notifyRequesterDecided(p: {
  to: string;
  counsellorName: string;
  status: "Approved" | "Rejected";
  decidedBy: string;
}) {
  const html = shell(`
    <h2 style="margin:0 0 6px;font-size:18px">Your edit request was ${p.status.toLowerCase()}</h2>
    <p style="margin:0;color:#6b7280;font-size:14px">Request for <strong>${esc(p.counsellorName)}</strong> was ${p.status.toLowerCase()} by ${esc(p.decidedBy)}.</p>
    ${p.status === "Approved" ? "<p style=\"margin:16px 0 0;font-size:14px\">The changes are now live in the portal.</p>" : ""}`);
  await sendMail([p.to], `Edit request ${p.status.toLowerCase()}: ${p.counsellorName}`, html);
}
