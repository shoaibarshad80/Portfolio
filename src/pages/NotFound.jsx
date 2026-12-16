import { waNumber } from "../utils/whatsapp";
import { BrandWhatsApp } from "../components/icons/BrandIcons";
import { ArrowLeft } from "lucide-react";
import { useEffect } from "react";
import { Link } from "react-router-dom";
import { usePortfolio } from "../hooks/usePortfolio";

/* v37 — the void is no longer static: three shooting stars ride the existing
   .shooting-star keyframes (idle 90% of the time, then streak). Pure CSS,
   zero JS cost, dimmed on small screens by the 640px media query. */
const STARS = [
  { top: "16%", left: "74%", delay: "1.4s", dur: "9.5s" },
  { top: "32%", left: "58%", delay: "5.6s", dur: "12s" },
  { top: "10%", left: "90%", delay: "9.2s", dur: "10.5s" },
];

export default function NotFound() {
  const { personal } = usePortfolio();

  /* v43 SEO: keep dead URLs out of the index — noindex + honest title while
     the 404 route is active; both restored on unmount (route change). */
  useEffect(() => {
    document.title = "404 — Page not found | Shoaib Arshad";
    const meta = document.createElement("meta");
    meta.name = "robots";
    meta.content = "noindex, follow";
    document.head.appendChild(meta);
    return () => {
      meta.remove();
      document.title = "Shoaib Arshad — Full Stack Developer | React, Node.js, Java, Flutter";
    };
  }, []);

  return (
    <div className="min-h-screen flex items-center justify-center bg-bg-primary text-text-primary font-body relative overflow-hidden">
      <div className="noise-overlay" />
      {/* Background glows */}
      <div className="absolute top-1/3 left-1/4 w-[500px] h-[500px] rounded-full opacity-[0.05] blur-[120px] bg-accent-indigo pointer-events-none bg-blob-indigo" />
      <div className="absolute bottom-1/4 right-1/4 w-[400px] h-[400px] rounded-full opacity-[0.04] blur-[100px] bg-accent-cyan pointer-events-none bg-blob-cyan" />
      <div className="absolute inset-0 grid-bg z-0" />
      {/* v37 starfield — occasional shooting stars behind the content */}
      <div className="shooting-stars" aria-hidden="true">
        {STARS.map((s, i) => (
          <span
            key={i}
            className="shooting-star"
            style={{ top: s.top, left: s.left, "--delay": s.delay, "--dur": s.dur }}
          />
        ))}
      </div>

      <div className="relative z-10 text-center px-6 max-w-xl mx-auto">
        <div className="font-mono text-xs uppercase tracking-[0.3em] text-accent-indigo/70 mb-4">
          Error 404
        </div>

        <h1 className="font-display font-bold leading-none mb-6">
          <span className="block text-[clamp(80px,15vw,180px)] text-gradient-indigo">404</span>
        </h1>

        <h2 className="font-display font-bold text-2xl sm:text-3xl text-text-primary mb-4">
          This page drifted off into space.
        </h2>

        <p className="font-body text-text-secondary text-base sm:text-lg leading-relaxed mb-10 max-w-md mx-auto">
          The page you're looking for doesn't exist or has been moved. Let's get you back to safer ground.
        </p>

        <div className="flex flex-wrap items-center justify-center gap-3">
          <Link to="/" className="btn-primary px-6 py-3.5 rounded-xl font-display font-semibold text-sm flex items-center gap-2.5 group glow-on-hover">
            <ArrowLeft size={14} strokeWidth={2.5} className="transition-transform group-hover:-translate-x-1" aria-hidden="true" />
            Back to Home
          </Link>
          <a
            href={`https://wa.me/${waNumber(personal.phone)}`}
            target="_blank"
            rel="noreferrer"
            className="btn-ghost px-6 py-3.5 rounded-xl font-display font-semibold text-sm flex items-center gap-2.5 glow-on-hover"
          >
            <BrandWhatsApp size={14} />
            Contact Me
          </a>
        </div>

        {/* v28 — every real page is one hop away, even from the void */}
        <div className="mt-12 flex flex-wrap items-center justify-center gap-2">
          {[
            { label: "About", to: "/about" },
            { label: "Skills", to: "/skills" },
            { label: "Projects", to: "/projects" },
            { label: "Journey", to: "/journey" },
            { label: "Contact", to: "/contact" },
          ].map(({ label, to }) => (
            <Link
              key={to}
              to={to}
              className="px-3.5 py-1.5 rounded-full border border-border-subtle bg-bg-card/60 font-mono text-[11px] text-text-secondary hover:text-accent-indigo hover:border-accent-indigo/40 transition-all"
            >
              {label}
            </Link>
          ))}
        </div>

        <div className="mt-10 font-mono text-[10px] text-text-muted">
          <a href={`mailto:${personal.email}`} className="hover:text-accent-indigo transition-colors">Email</a>
          <span className="mx-2">·</span>
          <a href={personal.github} target="_blank" rel="noreferrer" className="hover:text-accent-indigo transition-colors">GitHub</a>
        </div>
      </div>
    </div>
  );
}
