import { waNumber } from "../utils/whatsapp";
import { BrandGitHub, BrandLinkedIn, BrandWhatsApp } from "./icons/BrandIcons";
import { ArrowRight, Download, ExternalLink, Mail } from "lucide-react";
import { Link } from "react-router-dom";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { usePortfolio } from "../hooks/usePortfolio";
import { getLenis } from "../hooks/useLenis";

// v28/v29 — footer navigation walks the real routes now.
const footerNav = [
  { label: "Home", to: "/" },
  { label: "About", to: "/about" },
  { label: "Skills", to: "/skills" },
  { label: "Projects", to: "/projects" },
  { label: "Services", to: "/services" },
  { label: "Journey", to: "/journey" },
  { label: "Certificates", to: "/certificates" },
  { label: "Contact", to: "/contact" },
];

/* v37 — live Islamabad clock (Asia/Karachi, second precision).
   Intl handles DST-less PKT reliably; one interval per footer mount. */
function useIslamabadTime() {
  const fmt = useState(
    () =>
      new Intl.DateTimeFormat("en-GB", {
        timeZone: "Asia/Karachi",
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
        hour12: false,
      })
  )[0];
  const [now, setNow] = useState(() => fmt.format(new Date()));
  useEffect(() => {
    const id = setInterval(() => setNow(fmt.format(new Date())), 1000);
    return () => clearInterval(id);
  }, [fmt]);
  return now;
}

/* ─────────────────────────────────────────────────────────────────────────────
   Footer (v37) — declarative/kinetic rebuild. The old three-column footer
   stacked a brand block, nav and contact cards into ~90vh of static rows with
   a dead gap above the bottom bar, and repeated the WhatsApp number twice.
   Now:
     · CTA band      — "Let's build something that ships." → /contact
     · Giant wordmark — the name IS the back-to-top button; hover runs a
                        specular gradient sweep (CSS .footer-wordmark)
     · Utility grid  — nav chips · contact rows (number shown once) · resume
     · Bottom bar    — © with a live local-time chip (Islamabad · PKT)
   Everything still reads from personal.* (admin-editable via /admin → Content).
   ────────────────────────────────────────────────────────────────────────── */

export default function Footer() {
  const { personal } = usePortfolio();
  const time = useIslamabadTime();
  const year = new Date().getFullYear();
  const waDigits = waNumber(personal.phone);
  const wordmarkRef = useRef(null);

  // Fit-to-width wordmark: the name must span the container edge-to-edge at
  // ANY viewport (a fixed clamp overflows ≥1440px and floats at ultrawide).
  // Measures once, on resize and again after webfonts swap in.
  useLayoutEffect(() => {
    const el = wordmarkRef.current;
    if (!el) return undefined;
    const fit = () => {
      const target = el.clientWidth;
      const content = el.scrollWidth;
      if (!target || !content || content <= target + 1) return; // fits — done
      const cur = parseFloat(getComputedStyle(el).fontSize);
      const next = Math.max(26, Math.min(220, cur * (target / content) * 0.995));
      el.style.fontSize = `${next}px`;
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    if (document.fonts?.ready) document.fonts.ready.then(fit).catch(() => {});
    return () => ro.disconnect();
  }, [personal.name]);

  const scrollToTop = () => {
    const lenis = getLenis();
    if (lenis) lenis.scrollTo(0, { duration: 1.35 });
    else window.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    <footer className="border-t border-border-subtle relative overflow-hidden bg-bg-primary z-10">
      {/* Top glow */}
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-96 h-px bg-gradient-to-r from-transparent via-accent-indigo/50 to-transparent" />
      {/* Ambient blobs (kept from v31, dimmed to sit under the wordmark) */}
      <div className="absolute top-1/3 left-1/4 w-[250px] h-[250px] rounded-full opacity-[0.02] blur-[80px] bg-accent-indigo pointer-events-none z-0 bg-blob-indigo" />
      <div className="absolute bottom-0 right-1/4 w-[200px] h-[200px] rounded-full opacity-[0.015] blur-[80px] bg-accent-cyan pointer-events-none z-0 bg-blob-cyan" />

      <div className="container-x relative z-10 pt-9 pb-7 md:pt-12 md:pb-8">
        {/* ── CTA band ──────────────────────────────────────────────────── */}
        <div className="flex items-start justify-between gap-6 mb-7 md:mb-9">
          <Link to="/contact" data-testid="footer-cta" className="group/cta min-w-0 block">
            <span className="font-mono text-[10px] uppercase tracking-[0.28em] text-accent-indigo/80 flex items-center gap-2.5 mb-3">
              <span className="w-7 h-px bg-accent-indigo/50 transition-all duration-300 group-hover/cta:w-11 group-hover/cta:bg-accent-indigo" aria-hidden="true" />
              Next project?
            </span>
            <span className="block font-display font-bold text-text-primary leading-[1.05] text-[clamp(26px,4.6vw,54px)]">
              Let&apos;s build something <span className="text-gradient-indigo">that ships.</span>
            </span>
            <span className="mt-3.5 inline-flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.18em] text-text-muted transition-colors duration-300 group-hover/cta:text-accent-indigo">
              Start a conversation
              <ArrowRight size={13} strokeWidth={2.5} className="transition-transform duration-300 group-hover/cta:translate-x-1.5" aria-hidden="true" />
            </span>
          </Link>

          {/* Availability — moved here so it reads before the utility grid */}
          <div className="hidden sm:flex items-center gap-2 shrink-0 rounded-full border border-border-subtle bg-bg-card px-3.5 py-2 mt-1">
            <span
              className={`w-2 h-2 rounded-full ${personal.available ? "bg-emerald-400 animate-pulse shadow-[0_0_8px_rgba(52,211,153,0.5)]" : "bg-text-muted"}`}
              aria-hidden="true"
            />
            <span className="font-mono text-[10px] text-text-muted whitespace-nowrap">
              {personal.available ? "Available for opportunities" : "Currently unavailable"}
            </span>
          </div>
        </div>

        {/* ── Giant wordmark — the name doubles as back-to-top ──────────── */}
        <button
          type="button"
          ref={wordmarkRef}
          onClick={scrollToTop}
          data-testid="footer-wordmark"
          aria-label={`${personal.name} — back to top`}
          title="Back to top"
          className="footer-wordmark block w-full text-left font-display font-bold uppercase leading-[0.95] tracking-[-0.015em] whitespace-nowrap text-[clamp(36px,9vw,150px)] mb-7 md:mb-9"
        >
          {personal.name}
        </button>

        {/* ── Utility grid ──────────────────────────────────────────────── */}
        <div className="grid grid-cols-2 md:grid-cols-[1.1fr_1fr_1fr] gap-x-5 gap-y-6 pt-6 border-t border-border-subtle/70">
          {/* Navigation */}
          <div>
            <h4 className="font-mono text-[10px] uppercase tracking-widest text-text-muted mb-3.5">Navigation</h4>
            <nav aria-label="Footer" className="flex flex-wrap gap-x-4 gap-y-2">
              {footerNav.map(({ label, to }) => (
                <Link
                  key={to}
                  to={to}
                  className="font-body text-sm text-text-secondary hover:text-accent-indigo transition-colors link-underline-effect w-fit"
                >
                  {label}
                </Link>
              ))}
            </nav>
          </div>

          {/* Contact — each channel once; the phone number appears only here */}
          <div>
            <h4 className="font-mono text-[10px] uppercase tracking-widest text-text-muted mb-3.5">Get in touch</h4>
            <div className="space-y-2.5">
              <a href={personal.email ? `mailto:${personal.email}` : "#"} className="flex items-center gap-2.5 font-body text-sm text-text-secondary hover:text-accent-indigo transition-colors group w-fit">
                <Mail size={14} strokeWidth={2} className="text-text-muted group-hover:text-accent-indigo transition-colors" aria-hidden="true" />
                <span className="link-underline-effect truncate max-w-[200px]">{personal.email}</span>
              </a>
              <a href={`https://wa.me/${waDigits}`} target="_blank" rel="noreferrer" className="flex items-center gap-2.5 font-body text-sm text-text-secondary hover:text-accent-indigo transition-colors group w-fit">
                <BrandWhatsApp size={14} className="text-text-muted group-hover:text-accent-indigo transition-colors" />
                <span className="link-underline-effect">WhatsApp · {personal.phone}</span>
              </a>
              <a href={personal.linkedin} target="_blank" rel="noreferrer" className="flex items-center gap-2.5 font-body text-sm text-text-secondary hover:text-accent-indigo transition-colors group w-fit">
                <BrandLinkedIn size={14} className="text-text-muted group-hover:text-accent-indigo transition-colors" />
                <span className="link-underline-effect">LinkedIn</span>
              </a>
              {personal.github && (
                <a href={personal.github} target="_blank" rel="noreferrer" className="flex items-center gap-2.5 font-body text-sm text-text-secondary hover:text-accent-indigo transition-colors group w-fit">
                  <BrandGitHub size={14} className="text-text-muted group-hover:text-accent-indigo transition-colors" />
                  <span className="link-underline-effect">GitHub</span>
                </a>
              )}
            </div>
          </div>

          {/* Resume + local time */}
          <div className="col-span-2 md:col-span-1">
            <h4 className="font-mono text-[10px] uppercase tracking-widest text-text-muted mb-3.5">Résumé</h4>
            <div className="flex flex-row gap-2.5 mb-4">
              <a
                href={personal.resumePdf}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl font-display font-semibold text-xs btn-ghost justify-center group glow-on-hover flex-1"
              >
                <ExternalLink size={13} strokeWidth={2.5} className="transition-transform group-hover:scale-105" aria-hidden="true" />
                View
              </a>
              <a
                href={personal.resumePdf}
                download
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl font-display font-semibold text-xs btn-primary justify-center group glow-on-hover flex-1"
              >
                <Download size={13} strokeWidth={2.5} className="transition-transform group-hover:-translate-y-0.5" aria-hidden="true" />
                Download
              </a>
            </div>
            {/* Live local time — Islamabad · PKT (second precision) */}
            <div
              data-testid="footer-time"
              className="inline-flex items-center gap-2.5 rounded-xl border border-border-subtle bg-bg-card px-3.5 py-2.5 font-mono text-[11px] text-text-secondary tabular-nums"
              title="Local time — Islamabad, Pakistan (UTC+5)"
            >
              <span className="w-1.5 h-1.5 rounded-full bg-accent-cyan/80 animate-pulse" aria-hidden="true" />
              <span className="text-text-muted uppercase tracking-[0.14em] text-[9px]">Islamabad</span>
              <span>{time} <span className="text-text-muted">PKT</span></span>
            </div>
          </div>
        </div>

        {/* ── Bottom bar ────────────────────────────────────────────────── */}
        <div className="mt-7 pt-5 border-t border-border-subtle flex flex-col sm:flex-row items-center justify-between gap-3">
          <span className="font-mono text-[10px] text-text-muted text-center sm:text-left">
            © {year} {personal.name} · Built with React, Vite &amp; Tailwind CSS · AI answers grounded in the fact sheet
          </span>
          <div className="flex items-center gap-3">
            <a href={personal.github} target="_blank" rel="noreferrer" aria-label="GitHub profile" className="contact-link p-2 -m-1 transition-transform hover:scale-110">
              <BrandGitHub size={16} />
            </a>
            <a href={personal.linkedin} target="_blank" rel="noreferrer" aria-label="LinkedIn profile" className="contact-link p-2 -m-1 transition-transform hover:scale-110">
              <BrandLinkedIn size={16} />
            </a>
            <a href={`https://wa.me/${waDigits}`} aria-label="Chat on WhatsApp" className="contact-link p-2 -m-1 transition-transform hover:scale-110" target="_blank" rel="noreferrer">
              <BrandWhatsApp size={16} />
            </a>
          </div>
        </div>
      </div>
    </footer>
  );
}
