import { lazy, Suspense, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { usePortfolio } from "../hooks/usePortfolio";
import { useCountUp, useMagnetic, useScrollParallax } from "../hooks/heroMotion";

const ParticleMorph = lazy(() => import("./three/ParticleMorph"));
const STAGES = ["Idea", "Code", "Systems", "Shipped"];

// Animated stat number — counts up once visible (reduced motion: instant)
function StatValue({ num, decimals = 0, suffix = "", delay = 0 }) {
  const value = useCountUp(num, { decimals, delay });
  return (
    <>
      {value}
      {suffix}
    </>
  );
}

/** True once the preloader has lifted (html.is-ready / "sa:ready" event). */
function useReady() {
  const [ready, setReady] = useState(
    () => typeof document !== "undefined" && document.documentElement.classList.contains("is-ready")
  );
  useEffect(() => {
    const onReady = () => setReady(true);
    window.addEventListener("sa:ready", onReady);
    return () => window.removeEventListener("sa:ready", onReady);
  }, []);
  return ready;
}

/** "3d" on capable desktops/tablets; "static" on phones, reduced motion or no WebGL. */
function pick3DMode() {
  if (typeof window === "undefined") return "static";
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return "static";
  if (window.innerWidth < 768) return "static";
  if ((navigator.deviceMemory || 8) <= 2) return "static";
  try {
    const c = document.createElement("canvas");
    if (!(c.getContext("webgl2") || c.getContext("webgl"))) return "static";
  } catch {
    return "static";
  }
  return "3d";
}

const STATS = [
  { num: 4, decimals: 1, label: "CGPA" },
  { num: 4, suffix: "+", label: "Apps shipped" },
  { num: 2, label: "Live deploys" },
  { num: 4, suffix: "+", label: "Years coding" },
];

const GitHubIcon = (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12" /></svg>
);
const LinkedInIcon = (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M16 8a6 6 0 0 1 6 6v7h-4v-7a2 2 0 0 0-2-2 2 2 0 0 0-2 2v7h-4v-7a6 6 0 0 1 6-6z" /><rect x="2" y="9" width="4" height="12" /><circle cx="4" cy="4" r="2" /></svg>
);

export default function Hero() {
  const { personal } = usePortfolio();
  const navigate = useNavigate();
  const ready = useReady();
  const [mode] = useState(pick3DMode);
  const [sceneReady, setSceneReady] = useState(false);
  const [stage, setStage] = useState(0);
  const magneticPrimary = useMagnetic();
  const magneticCv = useMagnetic();
  const parallaxRef = useScrollParallax({ rate: 0.06, fade: 0.5, blur: 0 });

  const [first, ...rest] = personal.name.split(" ");
  const role = personal.roles?.[0] || "Full Stack Developer";
  const initials = personal.name.split(" ").map((w) => w[0]).join("").slice(0, 2).toUpperCase();

  return (
    <section id="home" className="hero-clean relative min-h-[92svh] flex items-center overflow-hidden pt-28 pb-16 md:pt-24">
      {/* Soft ambient glow + faint grid — depth without clutter */}
      <div className="hero-clean-glow" aria-hidden="true" />
      <div className="hero-clean-grid" aria-hidden="true" />

      <div className="container-x relative z-10 w-full grid items-center gap-10 lg:grid-cols-[1.05fr_1fr]">
        {/* ── Copy ─────────────────────────────────────────────────────── */}
        <div ref={parallaxRef} className={`hero-gate ${ready ? "is-ready" : ""}`}>
          <div className="inline-flex items-center gap-2 mb-6 text-[13px] text-text-secondary" style={{ "--d": "0s" }}>
            <span className="relative flex h-2 w-2">
              {personal.available && <span className="pulse-ring absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-60" />}
              <span className={`relative inline-flex h-2 w-2 rounded-full ${personal.available ? "bg-emerald-400" : "bg-text-muted"}`} />
            </span>
            {personal.available ? "Available for new projects" : "Currently unavailable"}
          </div>

          <h1 className="font-display font-semibold tracking-[-0.025em] leading-[1.02] text-[clamp(2.4rem,4.6vw,4.25rem)]" style={{ "--d": "0.08s" }}>
            <span className="text-text-primary">{first}</span>{" "}
            <span className="text-gradient-indigo">{rest.join(" ")}.</span>
          </h1>

          <p className="mt-4 font-body text-lg font-medium text-text-primary/85" style={{ "--d": "0.18s" }}>
            {role}
          </p>

          <p className="mt-3 max-w-[32rem] font-body text-[15.5px] leading-[1.7] text-text-secondary [text-wrap:pretty]" style={{ "--d": "0.26s" }}>
            {personal.bio}
          </p>

          <div className="mt-8 flex flex-wrap items-center gap-3" style={{ "--d": "0.34s" }}>
            <button
              ref={magneticPrimary}
              onClick={() => navigate("/projects")}
              className="magnetic btn-primary group flex items-center gap-2.5 rounded-full px-5 py-3 font-body text-sm font-semibold"
            >
              View my work
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" className="transition-transform group-hover:translate-x-1" aria-hidden="true"><path d="M5 12h14M12 5l7 7-7 7" /></svg>
            </button>
            <a
              ref={magneticCv}
              href={personal.resumePdf}
              download
              className="magnetic btn-ghost flex items-center gap-2 rounded-full px-5 py-3 font-body text-sm font-semibold"
            >
              Download CV
            </a>
            <span className="mx-1 hidden h-6 w-px bg-border-mid sm:block" aria-hidden="true" />
            {[
              { label: "GitHub", href: personal.github, icon: GitHubIcon },
              { label: "LinkedIn", href: personal.linkedin, icon: LinkedInIcon },
            ].map((s) => (
              <a
                key={s.label}
                href={s.href}
                target="_blank"
                rel="noreferrer"
                aria-label={s.label}
                className="grid h-10 w-10 place-items-center rounded-full border border-border-subtle text-text-secondary transition-colors hover:border-border-bright hover:text-text-primary"
              >
                {s.icon}
              </a>
            ))}
          </div>

          {/* Stats — plain numbers, hairline dividers */}
          <div className="mt-12 grid max-w-[32rem] grid-cols-2 gap-y-6 sm:grid-cols-4 sm:divide-x sm:divide-border-subtle" style={{ "--d": "0.42s" }}>
            {STATS.map((s, i) => (
              <div key={s.label} className="sm:px-4 first:sm:pl-0">
                <p className="font-display text-2xl font-semibold tracking-tight text-text-primary">
                  <StatValue num={s.num} decimals={s.decimals || 0} suffix={s.suffix || ""} delay={500 + i * 90} />
                </p>
                <p className="mt-0.5 whitespace-nowrap text-xs text-text-muted">{s.label}</p>
              </div>
            ))}
          </div>
        </div>

        {/* ── Visual ───────────────────────────────────────────────────── */}
        <div className="relative mx-auto aspect-square w-full max-w-[560px] max-lg:max-w-[340px] max-md:hidden" aria-hidden="true">
          {mode === "3d" ? (
            <>
              {!sceneReady && <div className="orb-fallback hero-clean-orb" />}
              <Suspense fallback={<div className="orb-fallback hero-clean-orb" />}>
                <div className={`absolute inset-0 transition-opacity duration-700 ${sceneReady ? "opacity-100" : "opacity-0"}`}>
                  <ParticleMorph initials={initials} onStage={setStage} onReady={() => setSceneReady(true)} />
                </div>
              </Suspense>
              {/* Stage caption — the cloud's story, in sync with the morph */}
              <div className={`absolute inset-x-0 -bottom-2 flex justify-center gap-5 transition-opacity duration-700 ${sceneReady ? "opacity-100" : "opacity-0"}`}>
                {STAGES.map((label, i) => (
                  <span
                    key={label}
                    className={`flex items-center gap-1.5 text-xs transition-colors duration-500 ${i === stage ? "text-text-primary" : "text-text-muted/60"}`}
                  >
                    <span className={`h-1 rounded-full transition-all duration-500 ${i === stage ? "w-5 bg-accent-indigo" : "w-1 bg-text-muted/40"}`} />
                    {label}
                  </span>
                ))}
              </div>
            </>
          ) : (
            <>
              <div className="orb-halo" />
              <div className="orb-fallback hero-clean-orb" />
            </>
          )}
        </div>
      </div>

      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 h-24"
        style={{ background: "linear-gradient(to bottom, transparent, rgb(var(--bg-primary)))" }}
      />
    </section>
  );
}
