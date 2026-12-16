import { lazy, Suspense, useCallback, useEffect, useRef, useState } from "react";
import { usePortfolio } from "../hooks/usePortfolio";
import SceneBoundary from "./three/SceneBoundary";
import "../styles/Splash.css";

// the hero's own 3D android greets in the splash (same GLB + three chunk the
// hero loads anyway, so nothing is downloaded twice)
const SplashScene = lazy(() => import("./three/robot/SplashScene"));
const WAIT_3D = 3000; // ms to wait for the 3D robot before using the flat one

function canDo3D() {
  if (typeof window === "undefined") return false;
  if ((navigator.deviceMemory || 8) <= 2) return false;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return false;
  try {
    const c = document.createElement("canvas");
    return !!(c.getContext("webgl2") || c.getContext("webgl"));
  } catch {
    return false;
  }
}

/* Splash — a tiny robot scene, every load:
   glides in on its thruster → looks left → looks right → faces you, blinks →
   waves + "Hi there!" → "Welcome" flips up letter by letter below it →
   iris reveal into the site. Owns the ready handoff (html.is-ready +
   "sa:ready" fire as the iris opens). Click / key / Skip ends it early. */
const TOTAL = 4700; // ms before the exit starts
const EXIT = 650; // ms of the iris reveal

function Robot() {
  return (
    <svg className="sp-robot" viewBox="0 0 120 150" aria-hidden="true">
      <defs>
        <linearGradient id="sp-metal" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#f6f8f7" />
          <stop offset="0.5" stopColor="#bcc6c1" />
          <stop offset="1" stopColor="#6c7872" />
        </linearGradient>
        <linearGradient id="sp-visor" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#10221a" />
          <stop offset="1" stopColor="#020604" />
        </linearGradient>
        <radialGradient id="sp-core">
          <stop offset="0" stopColor="#e3ffec" />
          <stop offset="0.45" stopColor="#4ade80" />
          <stop offset="1" stopColor="#16a34a" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="sp-flame" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#d9ffe6" />
          <stop offset="0.4" stopColor="#4ade80" />
          <stop offset="1" stopColor="#4ade80" stopOpacity="0" />
        </linearGradient>
      </defs>

      {/* thruster flame under the body */}
      <ellipse className="sp-flame" cx="60" cy="134" rx="9" ry="13" fill="url(#sp-flame)" />

      <g className="sp-body">
        <rect x="36" y="74" width="48" height="46" rx="15" fill="url(#sp-metal)" />
        <rect x="47" y="117" width="26" height="7" rx="3.5" fill="#56625c" />
        <rect x="44" y="82" width="32" height="9" rx="4.5" fill="#0b1410" opacity="0.3" />
        <circle className="sp-core" cx="60" cy="102" r="9" fill="url(#sp-core)" />
        <rect x="24" y="78" width="11" height="32" rx="5.5" fill="url(#sp-metal)" />
        {/* waving arm: pivots at the shoulder */}
        <g className="sp-arm">
          <rect x="85" y="52" width="11" height="32" rx="5.5" fill="url(#sp-metal)" />
          <circle cx="90.5" cy="49" r="7.5" fill="url(#sp-metal)" />
        </g>
      </g>

      <g className="sp-head">
        <line x1="60" y1="9" x2="60" y2="19" stroke="#9aa5a0" strokeWidth="3" strokeLinecap="round" />
        <circle className="sp-antenna" cx="60" cy="8" r="4.5" fill="#4ade80" />
        <rect x="56" y="62" width="8" height="10" rx="3" fill="#7d8984" />
        <rect x="28" y="19" width="64" height="47" rx="18" fill="url(#sp-metal)" />
        <circle className="sp-ear" cx="27" cy="42" r="7" fill="none" stroke="#4ade80" strokeWidth="2.4" strokeDasharray="30 14" />
        <circle className="sp-ear" cx="93" cy="42" r="7" fill="none" stroke="#4ade80" strokeWidth="2.4" strokeDasharray="30 14" />
        <rect x="36" y="29" width="48" height="25" rx="11.5" fill="url(#sp-visor)" />
        <path className="sp-shine" d="M42 34 Q50 30.5 60 31" fill="none" stroke="#fff" strokeOpacity="0.35" strokeWidth="2" strokeLinecap="round" />
        <g className="sp-eyes">
          <g className="sp-look">
            <ellipse cx="50" cy="41.5" rx="5" ry="5.5" fill="#4ade80" />
            <ellipse cx="70" cy="41.5" rx="5" ry="5.5" fill="#4ade80" />
          </g>
        </g>
        <path className="sp-smile" d="M53 48.5 Q60 52.5 67 48.5" fill="none" stroke="#4ade80" strokeWidth="2" strokeLinecap="round" />
      </g>
    </svg>
  );
}

export default function Splash() {
  const { personal } = usePortfolio();
  const [stage, setStage] = useState("in"); // in → out → gone
  const announced = useRef(false);
  const [reduced] = useState(
    () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches,
  );

  // "3d" while the model is on its way / on screen, "svg" = flat robot
  const [mode, setMode] = useState(() => (canDo3D() ? "3d" : "svg"));
  const [go, setGo] = useState(() => mode === "svg"); // timeline running

  const leave = useCallback(() => setStage((s) => (s === "in" ? "out" : s)), []);
  const onModel = useCallback(() => setGo(true), []);
  const toFlat = useCallback(() => {
    setMode("svg");
    setGo(true);
  }, []);

  // scroll lock + skip keys for the whole splash life
  useEffect(() => {
    document.body.style.overflow = "hidden";
    const onKey = (e) => e.key !== "Tab" && leave();
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [leave]);

  // 3D model too slow → flat robot takes over
  useEffect(() => {
    if (go) return;
    const t = setTimeout(toFlat, WAIT_3D);
    return () => clearTimeout(t);
  }, [go, toFlat]);

  // the timeline starts once a robot is on screen
  useEffect(() => {
    if (!go) return;
    const t = setTimeout(leave, reduced ? 800 : TOTAL);
    return () => clearTimeout(t);
  }, [go, leave, reduced]);

  useEffect(() => {
    if (stage !== "out") return;
    if (!announced.current) {
      announced.current = true;
      document.body.style.overflow = "";
      document.documentElement.classList.add("is-ready");
      window.dispatchEvent(new CustomEvent("sa:ready"));
    }
    const t = setTimeout(() => setStage("gone"), reduced ? 250 : EXIT);
    return () => clearTimeout(t);
  }, [stage, reduced]);

  if (stage === "gone") return null;

  const first = (personal.name || "").split(" ")[0] || "my";
  const word = "Welcome";

  return (
    <div
      className={`splash ${go ? "is-go" : ""} ${mode === "3d" ? "is-3d" : ""} ${stage === "out" ? "is-out" : ""} ${reduced ? "is-still" : ""}`}
      role="status"
      aria-label={`Welcome to ${first}'s portfolio`}
      onClick={leave}
    >
      <div className="sp-bg" aria-hidden="true">
        <span className="sp-grid" />
        <i className="sp-aura sp-aura-a" />
        <i className="sp-aura sp-aura-b" />
      </div>

      <div className="sp-stage" aria-hidden="true">
        <div className="sp-scene">
          <span className="sp-floor" />
          {mode === "3d" ? (
            <div className="sp-3d">
              <SceneBoundary fallback={null}>
                <Suspense fallback={null}>
                  <SplashScene onReady={onModel} />
                </Suspense>
              </SceneBoundary>
              {!go && <span className="sp-wait" />}
            </div>
          ) : (
            <div className="sp-walker">
              <div className="sp-hover">
                <Robot />
              </div>
            </div>
          )}
          <span className="sp-bubble">Hi there!</span>
        </div>

        <div className="sp-word">
          {word.split("").map((ch, i) => (
            <span key={i} className="sp-ch" style={{ "--i": i }}>
              {ch}
            </span>
          ))}
        </div>
        <span className="sp-underline" />
        <p className="sp-sub">
          to <strong>{first}</strong>&apos;s portfolio
        </p>
        <div className="sp-load">
          <span className="sp-progress">
            <i />
          </span>
          <span className="sp-pct" />
        </div>
      </div>

      <span className="sp-meta" aria-hidden="true">
        {personal.name} · Portfolio {new Date().getFullYear()}
      </span>
      <button
        type="button"
        className="sp-skip"
        onClick={(e) => {
          e.stopPropagation();
          leave();
        }}
      >
        Skip
      </button>
    </div>
  );
}
