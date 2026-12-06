"use client";

import { useRef, useState } from "react";
import { Mail, Phone, Loader2, CheckCircle2, AlertCircle } from "lucide-react";
import { FaGithub, FaLinkedin } from "react-icons/fa";
import emailjs from "@emailjs/browser";
import ScrollReveal from "../ScrollReveal";

const RECEIVER_EMAIL = "patilmanojkumar35@gmail.com";
const DEFAULT_WEB3FORMS_ACCESS_KEY = "9ad35f1d-98b5-46db-80c9-1720fd223907";

function isConfigured(value?: string): value is string {
  return Boolean(value && value.trim() && !value.trim().startsWith("your_"));
}

type SubmitStatus = "idle" | "sending" | "success" | "not_configured" | "error";

const inputClass =
  "rounded-xl border border-white/10 bg-slate-900/70 px-4 py-3 text-slate-100 placeholder:text-slate-400 focus:border-cyan-400/50 focus:outline-none [&:-webkit-autofill]:shadow-[inset_0_0_0px_1000px_#0f172a] [&:-webkit-autofill]:[-webkit-text-fill-color:#f1f5f9]";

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

    let attemptedProvider = false;

    // 1. EmailJS (when real keys are configured)
    const serviceId = process.env.NEXT_PUBLIC_EMAILJS_SERVICE_ID;
    const templateId = process.env.NEXT_PUBLIC_EMAILJS_TEMPLATE_ID;
    const publicKey = process.env.NEXT_PUBLIC_EMAILJS_PUBLIC_KEY;

    if (isConfigured(serviceId) && isConfigured(templateId) && isConfigured(publicKey)) {
      attemptedProvider = true;
      try {
        await emailjs.sendForm(serviceId, templateId, formRef.current, publicKey);
        setStatus("success");
        formRef.current.reset();
        return;
      } catch (err) {
        console.error("EmailJS send failed:", err);
      }
    }

    // 2. Web3Forms (client-side using env key or public fallback key)
    const envWeb3FormsKey = process.env.NEXT_PUBLIC_WEB3FORMS_ACCESS_KEY;
    const web3FormsKey = isConfigured(envWeb3FormsKey) ? envWeb3FormsKey : DEFAULT_WEB3FORMS_ACCESS_KEY;
    if (isConfigured(web3FormsKey)) {
      attemptedProvider = true;
      try {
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
        const w3fData = await w3fRes.json().catch(() => null);
        if (w3fRes.ok && w3fData?.success) {
          setStatus("success");
          formRef.current.reset();
          return;
        }
        console.error("Web3Forms send failed:", w3fData);
      } catch (err) {
        console.error("Web3Forms network error:", err);
      }
    }

    // 3. Server-side API route (Resend / Formspree / server Web3Forms if configured)
    let apiReachable = true;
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
        if (apiData?.reason && apiData.reason !== "no_server_provider_configured") {
          attemptedProvider = true;
        }
      }
    } catch (err) {
      apiReachable = false;
      console.error("Server API contact failed:", err);
    }

    setMailtoHref(buildMailtoLink());
    if (!apiReachable && !attemptedProvider) {
      setStatus("error");
      setErrorText("Local server is not running or page needs refresh (Ctrl+R). Please refresh or use the email button.");
    } else if (!attemptedProvider) {
      setStatus("not_configured");
    } else {
      setStatus("error");
      setErrorText("Email service rejected the request. Check your EmailJS/Web3Forms keys or use the button below.");
    }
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
                className={inputClass}
                placeholder="Name"
              />
              <input
                name="reply_to"
                required
                type="email"
                className={inputClass}
                placeholder="Email"
              />
            </div>
            <input
              name="subject"
              className={`mt-4 w-full ${inputClass}`}
              placeholder="Subject"
            />
            <textarea
              name="message"
              required
              className={`mt-4 min-h-32 w-full ${inputClass}`}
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

              {status === "not_configured" && (
                <div className="flex flex-wrap items-center gap-3 text-sm text-amber-300">
                  <span className="inline-flex items-center gap-1.5">
                    <AlertCircle className="h-4 w-4 shrink-0" />
                    Add a Web3Forms or EmailJS key in .env.local to send automatically.
                  </span>
                  {mailtoHref && (
                    <a
                      href={mailtoHref}
                      className="rounded-full border border-cyan-400/30 bg-cyan-500/10 px-3 py-1 text-xs text-cyan-200 transition hover:bg-cyan-500/20"
                    >
                      Send via Email App
                    </a>
                  )}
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
                      Send via Email App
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
