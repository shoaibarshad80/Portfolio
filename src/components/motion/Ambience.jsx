import { useEffect } from "react";
import { useLocation } from "react-router-dom";

const SPOT = ".card-border-glow, .bento-card, .tilt-card, [data-spotlight], .rounded-2xl.border";

/* Cursor spotlight for every card: the card under the pointer gets
   .is-spot plus --sx/--sy (CSS draws a soft glow + lit border there).
   One listener, rAF-throttled, fine pointers only. */
export function CardSpotlight() {
  useEffect(() => {
    if (!window.matchMedia("(pointer: fine)").matches) return;
    let raf = 0;
    let cur = null;
    let ev = null;
    const run = () => {
      raf = 0;
      const el = ev.target instanceof Element ? ev.target.closest(SPOT) : null;
      const ok = el && el.offsetWidth > 160 && el.offsetHeight > 90 ? el : null;
      if (cur && cur !== ok) cur.classList.remove("is-spot");
      cur = ok;
      if (!ok) return;
      const r = ok.getBoundingClientRect();
      ok.style.setProperty("--sx", `${ev.clientX - r.left}px`);
      ok.style.setProperty("--sy", `${ev.clientY - r.top}px`);
      ok.classList.add("is-spot");
    };
    const onMove = (e) => {
      ev = e;
      if (!raf) raf = requestAnimationFrame(run);
    };
    const onLeave = () => cur && cur.classList.remove("is-spot");
    window.addEventListener("pointermove", onMove, { passive: true });
    document.addEventListener("pointerleave", onLeave);
    return () => {
      window.removeEventListener("pointermove", onMove);
      document.removeEventListener("pointerleave", onLeave);
      cancelAnimationFrame(raf);
    };
  }, []);
  return null;
}

/* Route curtain: a thin green light sweep + top progress line on every
   page change (keyed by pathname, so it re-mounts per route). Purely
   decorative, never blocks input. */
export function RouteCurtain() {
  const { pathname } = useLocation();
  return (
    <div key={pathname} className="route-curtain" aria-hidden="true">
      <span className="route-curtain-bar" />
    </div>
  );
}
