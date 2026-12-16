import { waNumber } from "../utils/whatsapp";
import { BrandLinkedIn, BrandWhatsApp } from "./icons/BrandIcons";
import { useEffect, useRef, useState } from "react";
import emailjs from "@emailjs/browser";
import { ArrowRight, CircleAlert, CircleCheckBig, LoaderCircle, Mail, MapPin, Send } from "lucide-react";
import { usePortfolio } from "../hooks/usePortfolio";
import SectionHeader from "./motion/SectionHeader";

// ─── EmailJS configuration ────────────────────────────────────────────────
// Replace these with your real EmailJS credentials. Get them from
// https://dashboard.emailjs.com/admin
//
//   SERVICE_ID  →  EmailJS Services → your service ID (e.g. "service_xxx")
//   TEMPLATE_ID →  EmailJS Templates → your template ID (e.g. "template_xxx")
//   PUBLIC_KEY  →  EmailJS Account → API Keys → Public Key
//
// Until these are filled in, the form will gracefully fall back to opening
// the user's email client via a mailto: link.
const EMAILJS_SERVICE_ID  = import.meta.env.VITE_EMAILJS_SERVICE_ID  || "";
const EMAILJS_TEMPLATE_ID = import.meta.env.VITE_EMAILJS_TEMPLATE_ID || "";
const EMAILJS_PUBLIC_KEY  = import.meta.env.VITE_EMAILJS_PUBLIC_KEY  || "";

const EMAILJS_ENABLED = Boolean(EMAILJS_SERVICE_ID && EMAILJS_TEMPLATE_ID && EMAILJS_PUBLIC_KEY);

if (EMAILJS_ENABLED) {
  emailjs.init({ publicKey: EMAILJS_PUBLIC_KEY });
}

const INITIAL_FORM = { name: "", email: "", subject: "", message: "", website: "" };

export default function Contact() {
  const { personal } = usePortfolio();
  const ref = useRef(null);
  const formRef = useRef(null);

  const [form, setForm] = useState(INITIAL_FORM);
  const [status, setStatus] = useState("idle"); // idle | sending | success | error | fallback
  const [errors, setErrors] = useState({});

  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => entries.forEach((e) => { if (e.isIntersecting) e.target.classList.add("visible"); }),
      { threshold: 0.15 }
    );
    ref.current?.querySelectorAll(".animate-on-scroll").forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, []);

  const phoneDigits = waNumber(personal.phone);

  const validate = () => {
    const errs = {};
    if (!form.name.trim()) errs.name = "Please enter your name";
    if (!form.email.trim()) errs.email = "Please enter your email";
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) errs.email = "Please enter a valid email";
    if (!form.message.trim()) errs.message = "Please enter a message";
    else if (form.message.trim().length < 10) errs.message = "Message should be at least 10 characters";
    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
    if (errors[name]) setErrors((prev) => ({ ...prev, [name]: undefined }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validate()) return;

    setStatus("sending");

    // Primary path: persist to the admin inbox (/api/messages → /admin → Messages).
    // The hidden `website` field is a honeypot — bots fill it, humans never see it.
    try {
      const res = await fetch("/api/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: form.name,
          email: form.email,
          subject: form.subject,
          message: form.message,
          website: form.website,
        }),
      });
      const data = await res.json().catch(() => null);
      if (res.ok && data?.ok) {
        // Deliver an email copy too when EmailJS is configured (best effort).
        if (EMAILJS_ENABLED) {
          try {
            await emailjs.sendForm(EMAILJS_SERVICE_ID, EMAILJS_TEMPLATE_ID, formRef.current, {
              publicKey: EMAILJS_PUBLIC_KEY,
            });
          } catch { /* inbox already has it */ }
        }
        setStatus("success");
        setForm(INITIAL_FORM);
        setTimeout(() => setStatus("idle"), 5000);
        return;
      }
    } catch { /* API unreachable → fall through to fallback paths */ }

    // Fallback path: EmailJS not configured → open mail client
    if (!EMAILJS_ENABLED) {
      const mailto = `mailto:${personal.email}?subject=${encodeURIComponent(
        `[Portfolio Contact] ${form.subject || "New message"}`
      )}&body=${encodeURIComponent(
        `Name: ${form.name}\nEmail: ${form.email}\n\n${form.message}`
      )}`;
      window.location.href = mailto;
      setStatus("fallback");
      setTimeout(() => setStatus("idle"), 4000);
      return;
    }

    try {
      await emailjs.sendForm(EMAILJS_SERVICE_ID, EMAILJS_TEMPLATE_ID, formRef.current, {
        publicKey: EMAILJS_PUBLIC_KEY,
      });
      setStatus("success");
      setForm(INITIAL_FORM);
      setTimeout(() => setStatus("idle"), 5000);
    } catch {
      setStatus("error");
      setTimeout(() => setStatus("idle"), 5000);
    }
  };

  return (
    <section id="contact" ref={ref} className="section-y relative">
      <div className="absolute inset-0 bg-gradient-to-b from-transparent via-accent-indigo/[0.025] to-transparent pointer-events-none" />
      <div className="max-w-5xl mx-auto px-6">
        {/* v26: joined the v24 SectionHeader system — same numbered eyebrow,
            blur-to-sharp H2 and drawn underline as About/Skills/Projects/Journey */}
        <SectionHeader
          index="07"
          icon={Mail}
          tint="#4ade80"
          label="Contact"
          title="Let's build something together."
          accent={["together."]}
          subtitle="I'm actively looking for internships, junior roles, or freelance projects. If you have something interesting in mind, I'd love to hear about it."
        />

        <div className="grid lg:grid-cols-5 gap-8 items-start">
          {/* LEFT — Contact Form */}
          <form
            ref={formRef}
            onSubmit={handleSubmit}
            noValidate
            className="animate-on-scroll lg:col-span-3 card-border-glow rounded-2xl p-6 md:p-8 bg-bg-card space-y-4"
            style={{ transitionDelay: "0.16s" }}
          >
            <input type="hidden" name="to_email" value={personal.email} />
            <input type="hidden" name="portfolio_owner" value={personal.name} />
            {/* Honeypot — hidden from humans, catches bots */}
            <div className="absolute -left-[9999px] top-auto" aria-hidden="true">
              <label htmlFor="contact-website">Website</label>
              <input
                id="contact-website"
                name="website"
                type="text"
                tabIndex={-1}
                autoComplete="off"
                value={form.website}
                onChange={handleChange}
              />
            </div>

            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="contact-name" className="block font-mono text-[10px] uppercase tracking-widest text-text-muted mb-2">
                  Your Name <span className="text-accent-indigo">*</span>
                </label>
                <input
                  id="contact-name"
                  name="name"
                  type="text"
                  value={form.name}
                  onChange={handleChange}
                  placeholder="John Doe"
                  aria-invalid={!!errors.name}
                  aria-describedby={errors.name ? "err-name" : undefined}
                  className={`w-full bg-bg-primary border rounded-xl px-4 py-3 font-body text-sm text-text-primary placeholder:text-text-muted focus:outline-none focus:border-accent-indigo/60 transition-colors ${
                    errors.name ? "border-red-500/50" : "border-border-mid"
                  }`}
                />
                {errors.name && (
                  <p id="err-name" className="font-mono text-[10px] text-red-400 mt-1.5">{errors.name}</p>
                )}
              </div>
              <div>
                <label htmlFor="contact-email" className="block font-mono text-[10px] uppercase tracking-widest text-text-muted mb-2">
                  Your Email <span className="text-accent-indigo">*</span>
                </label>
                <input
                  id="contact-email"
                  name="email"
                  type="email"
                  value={form.email}
                  onChange={handleChange}
                  placeholder="john@example.com"
                  aria-invalid={!!errors.email}
                  aria-describedby={errors.email ? "err-email" : undefined}
                  className={`w-full bg-bg-primary border rounded-xl px-4 py-3 font-body text-sm text-text-primary placeholder:text-text-muted focus:outline-none focus:border-accent-indigo/60 transition-colors ${
                    errors.email ? "border-red-500/50" : "border-border-mid"
                  }`}
                />
                {errors.email && (
                  <p id="err-email" className="font-mono text-[10px] text-red-400 mt-1.5">{errors.email}</p>
                )}
              </div>
            </div>

            <div>
              <label htmlFor="contact-subject" className="block font-mono text-[10px] uppercase tracking-widest text-text-muted mb-2">
                Subject
              </label>
              <input
                id="contact-subject"
                name="subject"
                type="text"
                value={form.subject}
                onChange={handleChange}
                placeholder="Project inquiry, job opportunity, etc."
                className="w-full bg-bg-primary border border-border-mid rounded-xl px-4 py-3 font-body text-sm text-text-primary placeholder:text-text-muted focus:outline-none focus:border-accent-indigo/60 transition-colors"
              />
            </div>

            <div>
              <label htmlFor="contact-message" className="block font-mono text-[10px] uppercase tracking-widest text-text-muted mb-2">
                Message <span className="text-accent-indigo">*</span>
              </label>
              <textarea
                id="contact-message"
                name="message"
                value={form.message}
                onChange={handleChange}
                rows={5}
                placeholder="Tell me about your project, role, or idea..."
                aria-invalid={!!errors.message}
                aria-describedby={errors.message ? "err-message" : undefined}
                className={`w-full bg-bg-primary border rounded-xl px-4 py-3 font-body text-sm text-text-primary placeholder:text-text-muted resize-none focus:outline-none focus:border-accent-indigo/60 transition-colors ${
                  errors.message ? "border-red-500/50" : "border-border-mid"
                }`}
              />
              {errors.message && (
                <p id="err-message" className="font-mono text-[10px] text-red-400 mt-1.5">{errors.message}</p>
              )}
            </div>

            <button
              type="submit"
              disabled={status === "sending"}
              className="btn-primary w-full sm:w-auto px-8 py-3.5 rounded-xl font-display font-medium text-sm flex items-center justify-center gap-2.5 glow-on-hover disabled:opacity-60 disabled:cursor-not-allowed"
            >
              {status === "sending" ? (
                <>
                  <LoaderCircle size={16} strokeWidth={2.5} className="animate-spin" aria-hidden="true" />
                  Sending...
                </>
              ) : (
                <>
                  <Send size={16} strokeWidth={2.5} aria-hidden="true" />
                  Send Message
                </>
              )}
            </button>

            {/* Status messages */}
            {status === "success" && (
              <div role="status" className="flex items-center gap-2.5 px-4 py-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30">
                <CircleCheckBig size={18} strokeWidth={2.5} color="#34d399" aria-hidden="true" />
                <p className="font-body text-sm text-emerald-400">Thanks! Your message has been sent. I'll get back to you soon.</p>
              </div>
            )}
            {status === "error" && (
              <div role="alert" className="flex items-center gap-2.5 px-4 py-3 rounded-xl bg-red-500/10 border border-red-500/30">
                <CircleAlert size={18} strokeWidth={2.5} color="#f87171" aria-hidden="true" />
                <p className="font-body text-sm text-red-400">Something went wrong. Please try again or email me directly.</p>
              </div>
            )}
            {status === "fallback" && (
              <div role="status" className="flex items-center gap-2.5 px-4 py-3 rounded-xl bg-accent-cyan/10 border border-accent-cyan/30">
                <Mail size={18} strokeWidth={2.5} color="#2dd4bf" aria-hidden="true" />
                <p className="font-body text-sm text-accent-cyan">
                  Your email app should open in a moment. If nothing happens, email me directly at{" "}
                  <a href={`mailto:${personal.email}?subject=${encodeURIComponent("[Portfolio Contact] Hello")}`} className="underline">{personal.email}</a>
                </p>
              </div>
            )}
          </form>

          {/* RIGHT — Direct contact options */}
          <div className="animate-on-scroll lg:col-span-2 space-y-4" style={{ transitionDelay: "0.2s" }}>
            <a
              href={`https://wa.me/${phoneDigits}?text=Hi%20${encodeURIComponent(personal.name.split(" ")[0])}!%20I%27d%20like%20to%20talk%20about%20a%20project.`}
              target="_blank"
              rel="noreferrer"
              className="card-border-glow rounded-xl p-5 bg-bg-card flex items-center gap-4 group"
            >
              <div className="ico-tile w-11 h-11 rounded-xl bg-[#25D366]/10 border border-[#25D366]/25 flex items-center justify-center flex-shrink-0">
                <BrandWhatsApp size={20} color="#25D366" />
              </div>
              <div className="flex-1 min-w-0">
                <div className="font-display font-semibold text-text-primary text-sm">Message on WhatsApp</div>
                <div className="font-body text-xs text-text-muted">Fastest reply · usually within hours</div>
              </div>
              <ArrowRight size={14} strokeWidth={2.5} className="text-text-muted group-hover:text-accent-indigo transition-colors" aria-hidden="true" />
            </a>

            <a
              href={`mailto:${personal.email}`}
              className="card-border-glow rounded-xl p-5 bg-bg-card flex items-center gap-4 group"
            >
              <div className="ico-tile w-11 h-11 rounded-xl bg-accent-indigo/10 border border-accent-indigo/25 flex items-center justify-center flex-shrink-0">
                <Mail size={20} strokeWidth={2} color="#4ade80" aria-hidden="true" />
              </div>
              <div className="flex-1 min-w-0">
                <div className="font-display font-semibold text-text-primary text-sm">Email Me</div>
                <div className="font-body text-xs text-text-muted truncate">{personal.email}</div>
              </div>
              <ArrowRight size={14} strokeWidth={2.5} className="text-text-muted group-hover:text-accent-indigo transition-colors" aria-hidden="true" />
            </a>

            <a
              href={personal.linkedin}
              target="_blank"
              rel="noreferrer"
              className="card-border-glow rounded-xl p-5 bg-bg-card flex items-center gap-4 group"
            >
              <div className="ico-tile w-11 h-11 rounded-xl bg-[#0A66C2]/10 border border-[#0A66C2]/25 flex items-center justify-center flex-shrink-0">
                <BrandLinkedIn size={20} color="#0A66C2" />
              </div>
              <div className="flex-1 min-w-0">
                <div className="font-display font-semibold text-text-primary text-sm">Connect on LinkedIn</div>
                <div className="font-body text-xs text-text-muted">shoaib-arshad</div>
              </div>
              <ArrowRight size={14} strokeWidth={2.5} className="text-text-muted group-hover:text-accent-indigo transition-colors" aria-hidden="true" />
            </a>

            <div className="card-border-glow rounded-xl p-5 bg-bg-card">
              <div className="flex items-center gap-2 mb-2">
                <MapPin size={16} strokeWidth={2} className="text-text-muted" aria-hidden="true" />
                <span className="font-mono text-[10px] uppercase tracking-widest text-text-muted">Location</span>
              </div>
              <div className="font-body text-sm text-text-secondary">{personal.location}</div>
              <div className="flex items-center gap-2 mt-3 pt-3 border-t border-border-subtle">
                <div className="relative flex h-2 w-2">
                  <span className="pulse-ring absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-60" />
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500" />
                </div>
                <span className="font-mono text-[10px] text-emerald-500 uppercase tracking-widest">
                  {personal.available ? "Available for opportunities" : "Currently unavailable"}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
