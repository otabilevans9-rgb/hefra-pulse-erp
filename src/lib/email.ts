import "server-only";
// Sends email through Resend when RESEND_API_KEY is set; otherwise logs and returns false.
export async function sendEmail(to: string, subject: string, text: string) {
  const key = process.env.RESEND_API_KEY;
  if (!key) { console.log(`[email skipped] ${to}: ${subject}`); return false; }
  try {
    const r = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from: process.env.EMAIL_FROM || "HeFRA Pulse ERP <onboarding@resend.dev>", to, subject, text }),
    });
    return r.ok;
  } catch (e) { console.error("email failed", e); return false; }
}
export const emailEnabled = () => !!process.env.RESEND_API_KEY;
