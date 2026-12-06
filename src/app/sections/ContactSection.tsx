"use client";

import { useRef, useState } from "react";
import { Mail, Phone, Loader2, CheckCircle2, AlertCircle } from "lucide-react";
import { FaGithub, FaLinkedin } from "react-icons/fa";
import emailjs from "@emailjs/browser";
import ScrollReveal from "../ScrollReveal";

const RECEIVER_EMAIL = "patilmanojkumar35@gmail.com";

function isConfigured(value?: string): value is string {
  return Boolean(value && value.trim() && !value.trim().startsWith("your_"));
}

type SubmitStatus = "idle" | "sending" | "success" | "activation_needed" | "error";

export default function ContactSection() {
  const formRef = useRef<HTMLFormElement | null>(null);
  const [status, setStatus] = useState<SubmitStatus>("idle");
  const [errorText, setErrorText] = useState<string>("");
  const [mailtoHref, setMailtoHref] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formRef.current || status === "sending") return;

    const formData = new FormData(formRef.current);
    const fromName = String(formData.get("from_name") || "").trim();
    const replyTo = String(formData.get("reply_to") || "").trim();
    const subject = String(formData.get("subject") || "").trim() || `New message from ${fromName}`;
    const message = String(formData.get("message") || "").trim();

    if (!fromName || !replyTo || !message) {
      setStatus("error");
      setErrorText("Please fill in your name, email, and message.");
      return;
    }

    setStatus("sending");
    setErrorText("");
    setMailtoHref(null);

    const buildMailtoLink = () =>
      `mailto:${RECEIVER_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(
        `Name: ${fromName}\nEmail: ${replyTo}\n\n${message}`
      )}`;

    // 1. Primary: EmailJS (when real keys are configured)
    const serviceId = process.env.NEXT_PUBLIC_EMAILJS_SERVICE_ID;
    const templateId = process.env.NEXT_PUBLIC_EMAILJS_TEMPLATE_ID;
    const publicKey = process.env.NEXT_PUBLIC_EMAILJS_PUBLIC_KEY;

    if (isConfigured(serviceId) && isConfigured(templateId) && isConfigured(publicKey)) {
      try {
        await emailjs.sendForm(serviceId, templateId, formRef.current, publicKey);
        setStatus("success");
        formRef.current.reset();
        return;
      } catch (err) {
        console.error("EmailJS send failed, trying server/fallback:", err);
      }
    }

    // 2. Secondary: Server-side API route (Resend / Web3Forms / Formspree if configured)
    try {
      const apiRes = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          from_name: fromName,
          reply_to: replyTo,
          subject,
          message,
        }),
      });
      if (apiRes.ok) {
        const apiData = await apiRes.json().catch(() => null);
        if (apiData?.delivered) {
          setStatus("success");
          formRef.current.reset();
          return;
        }
      }
    } catch (err) {
      console.error("Server API contact failed, trying FormSubmit:", err);
    }

    // 3. Zero-config automated delivery via FormSubmit AJAX
    try {
      const fsRes = await fetch(`https://formsubmit.co/ajax/${RECEIVER_EMAIL}`, {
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
          _template: "table",
        }),
      });

      const fsData = await fsRes.json().catch(() => ({}));
      const fsMessage = String(fsData?.message || "");

      if (fsRes.ok && (fsData?.success === "true" || fsData?.success === true)) {
        setStatus("success");
        formRef.current.reset();
        return;
      }

      if (fsMessage.toLowerCase().includes("activat")) {
        setStatus("activation_needed");
        return;
      }
    } catch (err) {
      console.error("FormSubmit delivery failed:", err);
    }

    // 4. All automated channels failed — surface error + optional manual email app link
    setStatus("error");
    setErrorText("Could not deliver automatically right now. Please try again or email directly.");
    setMailtoHref(buildMailtoLink());
  };

  return (
    <section id="contact" className="scroll-mt-28 rounded-[1.5rem] border border-white/10 bg-white/5 p-8 backdrop-blur-xl">
      <div className="grid gap-8 lg:grid-cols-[0.95fr_1.05fr]">
        <ScrollReveal>
          <div>
            <p className="text-sm uppercase tracking-[0.3em] text-cyan-300">Contact</p>
            <h2 className="mt-3 text-3xl font-semibold">Let&apos;s build something impactful.</h2>
            <div className="mt-6 space-y-3 text-slate-300">
              <a href={`mailto:${RECEIVER_EMAIL}`} className="flex items-center gap-3 transition hover:text-cyan-300">
                <Mail className="h-5 w-5" /> {RECEIVER_EMAIL}
              </a>
              <a href="tel:+918867363609" className="flex items-center gap-3 transition hover:text-cyan-300">
                <Phone className="h-5 w-5" /> +91 8867363609
              </a>
              <a href="https://github.com/Man-8437" target="_blank" rel="noreferrer" className="flex items-center gap-3 transition hover:text-cyan-300">
                <FaGithub className="h-5 w-5" /> GitHub
              </a>
              <a href="https://www.linkedin.com/in/manoj-kumar-patil-a0a314284" target="_blank" rel="noreferrer" className="flex items-center gap-3 transition hover:text-cyan-300">
                <FaLinkedin className="h-5 w-5" /> LinkedIn
              </a>
            </div>
          </div>
        </ScrollReveal>

        <ScrollReveal delay={0.1}>
          <form ref={formRef} onSubmit={handleSubmit} className="rounded-[1.25rem] border border-white/10 bg-slate-950/40 p-6">
            <div className="grid gap-4 sm:grid-cols-2">
              <input
                name="from_name"
                required
                className="rounded-xl border border-white/10 bg-slate-900/70 px-4 py-3 text-slate-100 placeholder:text-slate-400 focus:border-cyan-400/50 focus:outline-none"
                placeholder="Name"
              />
              <input
                name="reply_to"
                required
                type="email"
                className="rounded-xl border border-white/10 bg-slate-900/70 px-4 py-3 text-slate-100 placeholder:text-slate-400 focus:border-cyan-400/50 focus:outline-none"
                placeholder="Email"
              />
            </div>
            <input
              name="subject"
              className="mt-4 w-full rounded-xl border border-white/10 bg-slate-900/70 px-4 py-3 text-slate-100 placeholder:text-slate-400 focus:border-cyan-400/50 focus:outline-none"
              placeholder="Subject"
            />
            <textarea
              name="message"
              required
              className="mt-4 min-h-32 w-full rounded-xl border border-white/10 bg-slate-900/70 px-4 py-3 text-slate-100 placeholder:text-slate-400 focus:border-cyan-400/50 focus:outline-none"
              placeholder="Message"
            />

            <div className="mt-5 flex flex-wrap items-center gap-4">
              <button
                type="submit"
                disabled={status === "sending"}
                className="inline-flex items-center gap-2 rounded-full border border-cyan-400/30 bg-cyan-500/10 px-5 py-3 text-sm font-medium text-cyan-200 transition hover:bg-cyan-500/20 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {status === "sending" ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Sending...
                  </>
                ) : (
                  "Send Message"
                )}
              </button>

              {status === "success" && (
                <div className="inline-flex items-center gap-2 text-sm text-emerald-400">
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                  <span>Message sent — thank you!</span>
                </div>
              )}

              {status === "activation_needed" && (
                <div className="text-sm text-amber-300">
                  One-time form activation link sent to {RECEIVER_EMAIL}. Open your Gmail and click &quot;Activate Form&quot;, then submit again.
                </div>
              )}

              {status === "error" && (
                <div className="flex flex-wrap items-center gap-3 text-sm text-red-400">
                  <span className="inline-flex items-center gap-1.5">
                    <AlertCircle className="h-4 w-4 shrink-0" />
                    {errorText || "Please fill all fields and try again."}
                  </span>
                  {mailtoHref && (
                    <a
                      href={mailtoHref}
                      className="rounded-full border border-cyan-400/30 bg-cyan-500/10 px-3 py-1 text-xs text-cyan-200 transition hover:bg-cyan-500/20"
                    >
                      Open Email App
                    </a>
                  )}
                </div>
              )}
            </div>
          </form>
        </ScrollReveal>
      </div>
    </section>
  );
}
