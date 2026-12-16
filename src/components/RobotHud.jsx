import { useEffect, useRef } from "react";

/* Targeting HUD over the robot visual (desktop, fine pointer only).
   Brackets trail the cursor; when the robot "sees" you (sa:robot-lock)
   they snap tight and read TARGET LOCKED. Pure DOM writes — no re-renders. */
export default function RobotHud() {
  const root = useRef(null);
  const box = useRef(null);
  const label = useRef(null);
  const coords = useRef(null);

  useEffect(() => {
    const el = root.current;
    const area = el?.parentElement;
    if (!el || !area || !window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const s = { x: 0, y: 0, tx: 0, ty: 0, in: false, locked: false, raf: 0, frame: 0 };

    const onMove = (e) => {
      const r = area.getBoundingClientRect();
      s.tx = e.clientX - r.left;
      s.ty = e.clientY - r.top;
      const inside = s.tx >= 0 && s.ty >= 0 && s.tx <= r.width && s.ty <= r.height;
      if (inside && !s.in) {
        s.x = s.tx;
        s.y = s.ty;
      }
      s.in = inside;
      el.classList.toggle("is-on", inside);
    };
    const onLock = (e) => {
      s.locked = !!e.detail;
      el.classList.toggle("is-locked", s.locked);
      label.current.textContent = s.locked ? "SHHH… CODING" : "TRACKING";
    };
    const tick = () => {
      const k = reduce ? 1 : 0.22;
      s.x += (s.tx - s.x) * k;
      s.y += (s.ty - s.y) * k;
      box.current.style.transform = `translate3d(${s.x}px, ${s.y}px, 0)`;
      if (++s.frame % 6 === 0 && s.in) {
        const r = area.getBoundingClientRect();
        coords.current.textContent = `X ${((s.x / r.width) * 2 - 1).toFixed(2)}  Y ${(-(s.y / r.height) * 2 + 1).toFixed(2)}`;
      }
      s.raf = requestAnimationFrame(tick);
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("sa:robot-lock", onLock);
    s.raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(s.raf);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("sa:robot-lock", onLock);
    };
  }, []);

  return (
    <div ref={root} className="robot-hud" aria-hidden="true">
      <div ref={box} className="robot-hud-box">
        <span className="robot-hud-frame">
          <i />
          <i />
          <i />
          <i />
        </span>
        <span className="robot-hud-dot" />
        <span className="robot-hud-meta">
          <b ref={label}>TRACKING</b>
          <em ref={coords}>X 0.00  Y 0.00</em>
        </span>
      </div>
    </div>
  );
}
