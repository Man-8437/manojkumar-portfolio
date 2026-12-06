import { NextResponse } from "next/server";

const DEFAULT_RECEIVER_EMAIL = "patilmanojkumar35@gmail.com";
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function isConfigured(value?: string): value is string {
  return Boolean(value && value.trim() && !value.trim().startsWith("your_"));
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const fromName = String(body?.from_name || "").trim();
    const replyTo = String(body?.reply_to || "").trim();
    const subject = String(body?.subject || "").trim() || `New portfolio message from ${fromName}`;
    const message = String(body?.message || "").trim();

    if (!fromName || !replyTo || !message) {
      return NextResponse.json({ ok: false, error: "missing_fields" }, { status: 400 });
    }

    if (!EMAIL_REGEX.test(replyTo)) {
      return NextResponse.json({ ok: false, error: "invalid_email" }, { status: 400 });
    }

    const receiver = process.env.RECEIVER_EMAIL || DEFAULT_RECEIVER_EMAIL;

    // 1. Resend (if configured on server)
    const resendKey = process.env.RESEND_API_KEY;
    if (isConfigured(resendKey)) {
      const resendRes = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${resendKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          from: process.env.RESEND_FROM_EMAIL || "Portfolio Contact <onboarding@resend.dev>",
          to: [receiver],
          reply_to: replyTo,
          subject,
          text: `Name: ${fromName}\nEmail: ${replyTo}\n\n${message}`,
        }),
      });

      if (resendRes.ok) {
        return NextResponse.json({ ok: true, delivered: true, provider: "resend" });
      }
      console.error("Resend delivery failed:", await resendRes.text());
    }

    // 2. Web3Forms (if configured on server)
    const web3FormsKey = process.env.WEB3FORMS_ACCESS_KEY;
    if (isConfigured(web3FormsKey)) {
      const w3fRes = await fetch("https://api.web3forms.com/submit", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify({
          access_key: web3FormsKey,
          name: fromName,
          email: replyTo,
          subject,
          message,
        }),
      });

      if (w3fRes.ok) {
        const data = await w3fRes.json().catch(() => null);
        if (data?.success) {
          return NextResponse.json({ ok: true, delivered: true, provider: "web3forms" });
        }
      }
      console.error("Web3Forms delivery failed:", await w3fRes.text());
    }

    // 3. Formspree (if configured on server)
    const formspreeId = process.env.FORMSPREE_FORM_ID;
    if (isConfigured(formspreeId)) {
      const fsRes = await fetch(`https://formspree.io/f/${formspreeId}`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify({
          name: fromName,
          email: replyTo,
          _replyto: replyTo,
          _subject: subject,
          message,
        }),
      });

      if (fsRes.ok) {
        return NextResponse.json({ ok: true, delivered: true, provider: "formspree" });
      }
      console.error("Formspree delivery failed:", await fsRes.text());
    }

    return NextResponse.json({
      ok: true,
      delivered: false,
      reason: "no_server_provider_configured",
    });
  } catch (error) {
    console.error("Contact route error:", error);
    return NextResponse.json({ ok: false, error: "server_error" }, { status: 500 });
  }
}
