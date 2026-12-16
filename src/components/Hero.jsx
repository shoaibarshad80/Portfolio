import { BrandGitHub, BrandLinkedIn } from "./icons/BrandIcons";
import { ArrowRight, Download } from "lucide-react";
import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { usePortfolio } from "../hooks/usePortfolio";
import { useCountUp, useMagnetic, useScrollParallax } from "../hooks/heroMotion";

import SceneBoundary from "./three/SceneBoundary";
import RobotHud from "./RobotHud";

const RobotScene = lazy(() => import("./three/robot/RobotScene"));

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

/** "3d" | "still" (reduced motion: robot shown in a calm pose) | "static" (no WebGL / low power). */
function pick3DMode() {
  if (typeof window === "undefined") return "static";
  if ((navigator.deviceMemory || 8) <= 2) return "static";
  try {
    const c = document.createElement("canvas");
    if (!(c.getContext("webgl2") || c.getContext("webgl"))) return "static";
  } catch {
    return "static";
  }
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "still" : "3d";
}

/** Cycles through roles with a soft slide/blur swap (reduced motion: first role only). */
function RoleRotator({ roles }) {
  const [i, setI] = useState(0);
  useEffect(() => {
    if (roles.length < 2 || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const id = setInterval(() => setI((n) => (n + 1) % roles.length), 2600);
    return () => clearInterval(id);
  }, [roles.length]);
  return (
    <span className="role-rotator" aria-live="polite">
      <span key={i} className="role-swap">{roles[i]}</span>
      <span className="role-caret" aria-hidden="true" />
    </span>
  );
}

const TECH = [
  { name: "React", c: "#61dafb" },
  { name: "Node.js", c: "#4ade80" },
  { name: "Firebase", c: "#fbbf24" },
  { name: "Java", c: "#f97316" },
  { name: "Flutter", c: "#38bdf8" },
  { name: "SQL", c: "#a78bfa" },
];

const STATS = [
  { num: 4, decimals: 1, label: "CGPA" },
  { num: 4, suffix: "+", label: "Apps shipped" },
  { num: 2, label: "Live deploys" },
  { num: 4, suffix: "+", label: "Years coding" },
];

const GitHubIcon = (
  <BrandGitHub size={18} />
);
const LinkedInIcon = (
  <BrandLinkedIn size={18} />
);

export default function Hero() {
  const { personal } = usePortfolio();
  const navigate = useNavigate();
  const ready = useReady();
  const [mode] = useState(pick3DMode);
  const [sceneReady, setSceneReady] = useState(false);
  const magneticPrimary = useMagnetic();
  const magneticTalk = useMagnetic();
  const parallaxRef = useScrollParallax({ rate: 0.06, fade: 0.5, blur: 0 });

  const [first, ...rest] = personal.name.split(" ");
  const roles = (personal.roles?.length ? personal.roles : ["Full Stack Developer"]).slice(0, 5);
  const sectionRef = useRef(null);

  // cursor spotlight: one CSS var write per frame, no React renders
  useEffect(() => {
    const el = sectionRef.current;
    if (!el || !window.matchMedia("(pointer: fine)").matches) return;
    let raf = 0;
    const onMove = (e) => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const r = el.getBoundingClientRect();
        el.style.setProperty("--mx", `${e.clientX - r.left}px`);
        el.style.setProperty("--my", `${e.clientY - r.top}px`);
      });
    };
    el.addEventListener("pointermove", onMove);
    return () => {
      el.removeEventListener("pointermove", onMove);
      cancelAnimationFrame(raf);
    };
  }, []);

  return (
    <section ref={sectionRef} id="home" className="hero-clean relative min-h-[92svh] flex items-center overflow-hidden pt-28 pb-16 md:pt-24">
      {/* Soft ambient glow + faint grid — depth without clutter */}
      <div className="hero-clean-glow" aria-hidden="true" />
      <div className="hero-clean-grid" aria-hidden="true" />
      <div className="hero-aurora" aria-hidden="true"><i /><i /><i /></div>
      <div className="hero-spotlight" aria-hidden="true" />

      <div className="container-x relative z-10 w-full grid items-center gap-10 lg:grid-cols-[1fr_1.1fr]">
        {/* ── Copy ─────────────────────────────────────────────────────── */}
        <div ref={parallaxRef} className={`hero-gate ${ready ? "is-ready" : ""}`}>
          <div className="hero-eyebrow inline-flex items-center gap-2 mb-6 text-[13px] text-text-secondary" style={{ "--d": "0s" }}>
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

          <p className="mt-4 flex items-center gap-2 font-body text-lg font-medium text-text-primary/85" style={{ "--d": "0.18s" }}>
            <span className="font-mono text-accent-indigo" aria-hidden="true">&gt;</span>
            <RoleRotator roles={roles} />
          </p>

          <p className="mt-3 max-w-[32rem] font-body text-[15.5px] leading-[1.7] text-text-secondary [text-wrap:pretty]" style={{ "--d": "0.26s" }}>
            {personal.bio}
          </p>

          <ul className="mt-5 flex max-w-[34rem] flex-wrap gap-2" style={{ "--d": "0.3s" }} aria-label="Tech I ship with">
            {TECH.map((t) => (
              <li key={t.name} className="tech-chip" style={{ "--c": t.c }}>
                <span className="tech-dot" aria-hidden="true" />
                {t.name}
              </li>
            ))}
          </ul>

          <div className="mt-8 flex flex-wrap items-center gap-3" style={{ "--d": "0.34s" }}>
            <button
              ref={magneticPrimary}
              onClick={() => navigate("/projects")}
              className="magnetic btn-primary group flex items-center gap-2.5 rounded-full px-5 py-3 font-body text-sm font-semibold"
            >
              View projects
              <ArrowRight size={15} strokeWidth={2.5} className="transition-transform group-hover:translate-x-1" aria-hidden="true" />
            </button>
            <button
              ref={magneticTalk}
              onClick={() => navigate("/contact")}
              className="magnetic btn-ghost flex items-center gap-2 rounded-full px-5 py-3 font-body text-sm font-semibold"
            >
              Contact me
            </button>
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
            <a
              href={personal.resumePdf}
              download
              className="ml-1 inline-flex items-center gap-1.5 text-[13px] font-medium text-text-secondary hover:text-accent-indigo transition-colors"
            >
              <Download size={14} strokeWidth={2} aria-hidden="true" />
              CV
            </a>
          </div>

          {/* Stats — glass cards */}
          <div className="mt-10 grid max-w-[34rem] grid-cols-2 gap-2.5 sm:grid-cols-4" style={{ "--d": "0.42s" }}>
            {STATS.map((s, i) => (
              <div key={s.label} className="stat-glass">
                <p className="font-display text-2xl font-semibold tracking-tight text-text-primary">
                  <StatValue num={s.num} decimals={s.decimals || 0} suffix={s.suffix || ""} delay={500 + i * 90} />
                </p>
                <p className="mt-0.5 whitespace-nowrap text-xs text-text-muted">{s.label}</p>
              </div>
            ))}
          </div>
        </div>

        {/* ── Visual: 3D developer robot ───────────────────────────────── */}
        <div className="relative mx-auto aspect-[1.08/1] w-full max-w-[640px] max-lg:max-w-[460px] max-md:order-first max-md:max-w-[340px] max-md:-mb-4 lg:-mr-6" aria-hidden="true">
          <div className="robot-stage-glow" />
          {mode === "static" ? (
            <div className="orb-fallback hero-clean-orb" />
          ) : (
            <SceneBoundary fallback={<div className="orb-fallback hero-clean-orb" />}>
              {!sceneReady && <div className="robot-skeleton"><span>booting robot…</span></div>}
              <Suspense fallback={null}>
                <div className={`absolute inset-0 transition-opacity duration-1000 ${sceneReady ? "opacity-100" : "opacity-0"}`}>
                  <RobotScene still={mode === "still"} onReady={() => setSceneReady(true)} />
                </div>
              </Suspense>
            </SceneBoundary>
          )}
          {mode === "3d" && sceneReady && <RobotHud />}
        </div>
      </div>

      <a href="#about" className="hero-scroll" aria-label="Scroll to next section">
        <span className="hero-scroll-mouse" aria-hidden="true"><i /></span>
        <span>Scroll</span>
      </a>

      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 h-24"
        style={{ background: "linear-gradient(to bottom, transparent, rgb(var(--bg-primary)))" }}
      />
    </section>
  );
}
