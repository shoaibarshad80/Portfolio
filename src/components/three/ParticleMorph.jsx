import { useEffect, useMemo, useRef, useState } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Float, Line } from "@react-three/drei";
import * as THREE from "three";

/* ─────────────────────────────────────────────────────────────────────────────
   Hero 3D: one particle cloud that tells the story "idea → code → systems →
   shipped". It morphs between four forms (sphere, </>, knot, your initials),
   parts around the cursor, and pauses when off-screen.
   ───────────────────────────────────────────────────────────────────────────── */

const HOLD = 3.4; // seconds a form is held
const MORPH = 1.8; // seconds a morph takes
const SPREAD = 0.55; // per-particle stagger, seconds

const THEMES = {
  dark: { a: "#4ade80", b: "#2dd4bf", spark: "#ffffff", blending: THREE.AdditiveBlending, size: 0.042, opacity: 1 },
  light: { a: "#15803d", b: "#0f766e", spark: "#052e16", blending: THREE.NormalBlending, size: 0.036, opacity: 0.9 },
};

/* ─── Shape samplers: each returns a Float32Array of n * 3 ──────────────── */
function sphere(n, r = 1.45) {
  const out = new Float32Array(n * 3);
  const golden = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < n; i++) {
    const y = 1 - (i / (n - 1)) * 2;
    const rad = Math.sqrt(1 - y * y);
    const th = golden * i;
    const jitter = r * (0.96 + Math.random() * 0.08);
    out[i * 3] = Math.cos(th) * rad * jitter;
    out[i * 3 + 1] = y * jitter;
    out[i * 3 + 2] = Math.sin(th) * rad * jitter;
  }
  return out;
}

function torusKnot(n, R = 1.05, tube = 0.34, p = 2, q = 3) {
  const out = new Float32Array(n * 3);
  const pt = (t) => {
    const r = R * (0.5 * (2 + Math.cos((q * t))));
    return new THREE.Vector3(r * Math.cos(p * t), r * Math.sin(p * t), R * 0.5 * Math.sin(q * t));
  };
  for (let i = 0; i < n; i++) {
    const t = Math.random() * Math.PI * 2;
    const c = pt(t);
    const tangent = pt(t + 0.001).sub(c).normalize();
    const normal = new THREE.Vector3(0, 0, 1).cross(tangent).normalize();
    const binormal = tangent.clone().cross(normal);
    const a = Math.random() * Math.PI * 2;
    const rr = tube * Math.sqrt(Math.random()) * 0.35 + tube * 0.65;
    c.addScaledVector(normal, Math.cos(a) * rr).addScaledVector(binormal, Math.sin(a) * rr);
    out[i * 3] = c.x;
    out[i * 3 + 1] = c.y;
    out[i * 3 + 2] = c.z;
  }
  return out;
}

function text(n, label, width = 3.4) {
  const W = 640;
  const H = 320;
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#fff";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  let size = 230;
  ctx.font = `700 ${size}px "Clash Display", system-ui, sans-serif`;
  while (ctx.measureText(label).width > W * 0.9 && size > 40) {
    size -= 10;
    ctx.font = `700 ${size}px "Clash Display", system-ui, sans-serif`;
  }
  ctx.fillText(label, W / 2, H / 2 + size * 0.04);
  const data = ctx.getImageData(0, 0, W, H).data;
  const pts = [];
  for (let y = 0; y < H; y += 2) {
    for (let x = 0; x < W; x += 2) {
      if (data[(y * W + x) * 4 + 3] > 140) pts.push(x, y);
    }
  }
  const out = new Float32Array(n * 3);
  const count = pts.length / 2 || 1;
  const scale = width / W;
  for (let i = 0; i < n; i++) {
    const k = Math.floor(Math.random() * count) * 2;
    out[i * 3] = (pts[k] - W / 2 + Math.random() * 2) * scale;
    out[i * 3 + 1] = -(pts[k + 1] - H / 2 + Math.random() * 2) * scale;
    out[i * 3 + 2] = (Math.random() - 0.5) * 0.28;
  }
  return out;
}

function dotTexture() {
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const ctx = c.getContext("2d");
  const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, "rgba(255,255,255,1)");
  g.addColorStop(0.35, "rgba(255,255,255,0.85)");
  g.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}

// Deterministic per-index noise (keeps render pure)
const hash = (n) => {
  const x = Math.sin(n * 12.9898) * 43758.5453;
  return x - Math.floor(x);
};

const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

/* ─── Hooks ─────────────────────────────────────────────────────────────── */
function useTheme() {
  const [theme, setTheme] = useState(() => document.documentElement.dataset.theme || "dark");
  useEffect(() => {
    const root = document.documentElement;
    const mo = new MutationObserver(() => setTheme(root.dataset.theme || "dark"));
    mo.observe(root, { attributes: true, attributeFilter: ["data-theme"] });
    return () => mo.disconnect();
  }, []);
  return theme;
}

/** Pointer relative to the canvas, in NDC; far away when outside it. */
function useCanvasPointer(wrap) {
  const p = useRef({ x: 9, y: 9, active: false });
  useEffect(() => {
    const onMove = (e) => {
      const r = wrap.current?.getBoundingClientRect();
      if (!r) return;
      p.current.x = ((e.clientX - r.left) / r.width) * 2 - 1;
      p.current.y = -((e.clientY - r.top) / r.height) * 2 + 1;
      p.current.active = Math.abs(p.current.x) < 1.2 && Math.abs(p.current.y) < 1.2;
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    return () => window.removeEventListener("pointermove", onMove);
  }, [wrap]);
  return p;
}

/* ─── The cloud ─────────────────────────────────────────────────────────── */
function Cloud({ shapes, count, pointer, theme, onStage, onReady }) {
  const points = useRef(null);
  const group = useRef(null);
  const { camera, size } = useThree();
  const pal = THEMES[theme] || THEMES.dark;

  const { positions, colors, delays, scratch } = useMemo(() => {
    const positions = new Float32Array(shapes[0]);
    const colors = new Float32Array(count * 3);
    const delays = new Float32Array(count);
    const a = new THREE.Color(pal.a);
    const b = new THREE.Color(pal.b);
    const s = new THREE.Color(pal.spark);
    const tmp = new THREE.Color();
    for (let i = 0; i < count; i++) {
      const isSpark = hash(i + 0.5) < 0.05;
      tmp.copy(a).lerp(b, hash(i + 1.7));
      if (isSpark) tmp.copy(s);
      colors.set([tmp.r, tmp.g, tmp.b], i * 3);
      delays[i] = hash(i + 3.1) * SPREAD;
    }
    return { positions, colors, delays, scratch: new THREE.Vector3() };
  }, [shapes, count, pal.a, pal.b, pal.spark]);

  const texture = useMemo(() => dotTexture(), []);
  useEffect(() => () => texture.dispose(), [texture]);

  const clock = useRef({ stage: 0, t0: 0, reported: -1, ready: false });

  useFrame((state, delta) => {
    const pts = points.current;
    const g = group.current;
    if (!pts || !g) return;
    const c = clock.current;
    const t = state.clock.elapsedTime;
    if (!c.ready) {
      c.ready = true;
      c.t0 = t;
      onReady?.();
    }

    // Stage timing: hold, then morph to the next form
    const cycle = HOLD + MORPH + SPREAD;
    let local = t - c.t0;
    if (local > cycle) {
      c.stage = (c.stage + 1) % shapes.length;
      c.t0 = t;
      local = 0;
    }
    const from = shapes[c.stage];
    const to = shapes[(c.stage + 1) % shapes.length];
    const morphStart = HOLD;
    const showing = local > morphStart + MORPH * 0.5 ? (c.stage + 1) % shapes.length : c.stage;
    if (showing !== c.reported) {
      c.reported = showing;
      onStage?.(showing);
    }

    // Cursor in the cloud's plane (z = 0), in world units
    const dist = camera.position.z;
    const halfH = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * dist;
    const halfW = halfH * (size.width / size.height);
    const mx = pointer.current.active ? pointer.current.x * halfW : 99;
    const my = pointer.current.active ? pointer.current.y * halfH : 99;
    // Undo the group's tilt for the cursor so the "hole" sits under the mouse
    scratch.set(mx, my, 0);
    g.worldToLocal(scratch);

    const arr = pts.geometry.attributes.position.array;
    const follow = Math.min(1, delta * 7);
    const R = 0.75;
    for (let i = 0; i < count; i++) {
      const i3 = i * 3;
      const raw = Math.min(1, Math.max(0, (local - morphStart - delays[i]) / MORPH));
      const k = ease(raw);
      let x = from[i3] + (to[i3] - from[i3]) * k;
      let y = from[i3 + 1] + (to[i3 + 1] - from[i3 + 1]) * k;
      let z = from[i3 + 2] + (to[i3 + 2] - from[i3 + 2]) * k;

      // Mid-morph the cloud breathes outward, so forms dissolve, not slide
      const burst = Math.sin(raw * Math.PI) * 0.45;
      if (burst > 0) {
        const len = Math.hypot(x, y, z) || 1;
        x += (x / len) * burst;
        y += (y / len) * burst;
        z += (z / len) * burst;
      }
      // Idle shimmer
      y += Math.sin(t * 1.3 + i * 0.37) * 0.012;

      // Part around the cursor
      const dx = x - scratch.x;
      const dy = y - scratch.y;
      const d = Math.hypot(dx, dy);
      if (d < R && d > 0.0001) {
        const f = (1 - d / R) ** 2 * 0.6;
        x += (dx / d) * f;
        y += (dy / d) * f;
        z += f * 0.6;
      }

      arr[i3] += (x - arr[i3]) * follow;
      arr[i3 + 1] += (y - arr[i3 + 1]) * follow;
      arr[i3 + 2] += (z - arr[i3 + 2]) * follow;
    }
    pts.geometry.attributes.position.needsUpdate = true;

    // Gentle sway keeps it 3D but always readable; tilts toward the pointer
    const px = pointer.current.active ? pointer.current.x : 0;
    const py = pointer.current.active ? pointer.current.y : 0;
    g.rotation.y = THREE.MathUtils.damp(g.rotation.y, Math.sin(t * 0.35) * 0.4 + px * 0.25, 3, delta);
    g.rotation.x = THREE.MathUtils.damp(g.rotation.x, Math.sin(t * 0.27) * 0.12 - py * 0.15, 3, delta);
  });

  return (
    <group ref={group}>
      <points ref={points} key={theme}>
        <bufferGeometry>
          <bufferAttribute attach="attributes-position" args={[positions, 3]} />
          <bufferAttribute attach="attributes-color" args={[colors, 3]} />
        </bufferGeometry>
        <pointsMaterial
          map={texture}
          size={pal.size}
          sizeAttenuation
          vertexColors
          transparent
          opacity={pal.opacity}
          depthWrite={false}
          blending={pal.blending}
        />
      </points>
    </group>
  );
}

/* ─── Orbit rings with satellites that leave light trails ─────────────── */
const RINGS = [
  { r: 2.2, tilt: [1.2, 0.2, 0], speed: 0.42, phase: 0, key: "a" },
  { r: 2.6, tilt: [1.38, -0.55, 0.35], speed: -0.3, phase: 2.1, key: "b" },
  { r: 1.9, tilt: [0.45, 0.95, -0.2], speed: 0.55, phase: 4.2, key: "a" },
];

function ringPoints(r) {
  const pts = [];
  for (let i = 0; i <= 128; i++) {
    const a = (i / 128) * Math.PI * 2;
    pts.push(new THREE.Vector3(Math.cos(a) * r, Math.sin(a) * r, 0));
  }
  return pts;
}

// Comet tail drawn along the ring itself — frame-rate independent, so a
// dropped frame can never stretch it into a straight streak
const TAIL = 28;
const TAIL_ARC = 0.9; // radians

function Ring({ ring, color, dark }) {
  const sat = useRef(null);
  const tail = useRef(null);
  const points = useMemo(() => ringPoints(ring.r), [ring.r]);
  const tailGeo = useMemo(() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(TAIL * 3), 3));
    const col = new Float32Array(TAIL * 3);
    const head = new THREE.Color(color);
    const fade = new THREE.Color(dark ? "#000000" : "#f5f8f6");
    const tmp = new THREE.Color();
    for (let k = 0; k < TAIL; k++) {
      tmp.copy(fade).lerp(head, (k / (TAIL - 1)) ** 2);
      col.set([tmp.r, tmp.g, tmp.b], k * 3);
    }
    g.setAttribute("color", new THREE.BufferAttribute(col, 3));
    return g;
  }, [color, dark]);
  useEffect(() => () => tailGeo.dispose(), [tailGeo]);

  useFrame((state) => {
    const dir = Math.sign(ring.speed);
    const a = state.clock.elapsedTime * ring.speed + ring.phase;
    sat.current?.position.set(Math.cos(a) * ring.r, Math.sin(a) * ring.r, 0);
    const geo = tail.current?.geometry;
    if (!geo) return;
    const attr = geo.attributes.position;
    for (let k = 0; k < TAIL; k++) {
      const ak = a - dir * TAIL_ARC * (1 - k / (TAIL - 1));
      attr.setXYZ(k, Math.cos(ak) * ring.r, Math.sin(ak) * ring.r, 0);
    }
    attr.needsUpdate = true;
  });

  return (
    <group rotation={ring.tilt}>
      <Line points={points} color={color} lineWidth={1} transparent opacity={dark ? 0.2 : 0.3} />
      <line ref={tail} geometry={tailGeo}>
        <lineBasicMaterial vertexColors transparent depthWrite={false} blending={dark ? THREE.AdditiveBlending : THREE.NormalBlending} />
      </line>
      <mesh ref={sat}>
        <sphereGeometry args={[0.055, 16, 16]} />
        <meshBasicMaterial color={color} toneMapped={false} />
      </mesh>
    </group>
  );
}

/* ─── Small wireframe solids drifting around the cloud ─────────────────── */
const DEBRIS = [
  { pos: [-2.6, 1.4, -0.6], geo: "octa", s: 0.22, key: "a" },
  { pos: [2.5, 1.7, -1.2], geo: "ico", s: 0.2, key: "b" },
  { pos: [2.3, -1.6, 0.4], geo: "tetra", s: 0.24, key: "a" },
  { pos: [-2.2, -1.8, -1], geo: "ico", s: 0.16, key: "b" },
  { pos: [0.2, 2.45, -1.6], geo: "tetra", s: 0.14, key: "a" },
];

function Debris({ item, color, dark }) {
  const ref = useRef(null);
  useFrame((_, delta) => {
    if (!ref.current) return;
    ref.current.rotation.x += delta * 0.35;
    ref.current.rotation.y += delta * 0.5;
  });
  return (
    <Float speed={1.4} rotationIntensity={0.6} floatIntensity={1.1}>
      <mesh ref={ref} position={item.pos} scale={item.s}>
        {item.geo === "octa" && <octahedronGeometry args={[1, 0]} />}
        {item.geo === "ico" && <icosahedronGeometry args={[1, 0]} />}
        {item.geo === "tetra" && <tetrahedronGeometry args={[1, 0]} />}
        <meshBasicMaterial color={color} wireframe transparent opacity={dark ? 0.7 : 0.8} />
      </mesh>
    </Float>
  );
}

/* ─── Deep starfield for parallax depth ────────────────────────────────── */
function Stars({ count, color, dark }) {
  const ref = useRef(null);
  const positions = useMemo(() => {
    const arr = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const r = 5 + hash(i + 9.1) * 5;
      const th = hash(i + 4.4) * Math.PI * 2;
      const ph = Math.acos(2 * hash(i + 7.7) - 1);
      arr[i * 3] = r * Math.sin(ph) * Math.cos(th);
      arr[i * 3 + 1] = r * Math.sin(ph) * Math.sin(th) * 0.6;
      arr[i * 3 + 2] = -Math.abs(r * Math.cos(ph)) - 1;
    }
    return arr;
  }, [count]);
  useFrame((_, delta) => {
    if (ref.current) ref.current.rotation.z += delta * 0.01;
  });
  return (
    <points ref={ref}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[positions, 3]} />
      </bufferGeometry>
      <pointsMaterial color={color} size={0.03} sizeAttenuation transparent opacity={dark ? 0.55 : 0.35} depthWrite={false} />
    </points>
  );
}

/* ─── Camera drifts with the pointer: real parallax between layers ─────── */
function CameraRig({ pointer }) {
  useFrame((state, delta) => {
    const cam = state.camera;
    const px = pointer.current.active ? pointer.current.x : Math.sin(state.clock.elapsedTime * 0.2) * 0.3;
    const py = pointer.current.active ? pointer.current.y : Math.cos(state.clock.elapsedTime * 0.17) * 0.2;
    cam.position.x = THREE.MathUtils.damp(cam.position.x, px * 0.7, 2, delta);
    cam.position.y = THREE.MathUtils.damp(cam.position.y, py * 0.45, 2, delta);
    cam.lookAt(0, 0, 0);
  });
  return null;
}

function Scene({ shapes, count, pointer, theme, lite, onStage, onReady }) {
  const pal = THEMES[theme] || THEMES.dark;
  const dark = theme !== "light";
  const rings = lite ? RINGS.slice(0, 2) : RINGS;
  const debris = lite ? DEBRIS.slice(0, 3) : DEBRIS;
  return (
    <>
      <CameraRig pointer={pointer} />
      <Stars count={lite ? 300 : 700} color={pal.b} dark={dark} />
      {rings.map((r, i) => (
        <Ring key={i} ring={r} color={pal[r.key]} dark={dark} />
      ))}
      {debris.map((d, i) => (
        <Debris key={i} item={d} color={pal[d.key]} dark={dark} />
      ))}
      <Cloud shapes={shapes} count={count} pointer={pointer} theme={theme} onStage={onStage} onReady={onReady} />
    </>
  );
}

export default function ParticleMorph({ initials = "SA", onStage, onReady }) {
  const wrap = useRef(null);
  const [visible, setVisible] = useState(true);
  const [shapes, setShapes] = useState(null);
  const pointer = useCanvasPointer(wrap);
  const theme = useTheme();
  const w = typeof window !== "undefined" ? window.innerWidth : 1280;
  const lite = w < 1024;
  const count = w < 768 ? 2600 : lite ? 4000 : 7000;

  // Build the four forms once the display font is ready (text uses it)
  useEffect(() => {
    let alive = true;
    const build = () => {
      if (!alive) return;
      setShapes([sphere(count), text(count, "</>"), torusKnot(count), text(count, initials, 2.9)]);
    };
    if (document.fonts?.load) {
      document.fonts.load('700 200px "Clash Display"').then(build, build);
    } else {
      build();
    }
    return () => {
      alive = false;
    };
  }, [count, initials]);

  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setVisible(e.isIntersecting), { threshold: 0 });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  return (
    <div ref={wrap} className="absolute inset-0">
      {shapes && (
        <Canvas
          frameloop={visible ? "always" : "never"}
          dpr={[1, 1.75]}
          camera={{ position: [0, 0, 6.6], fov: 42 }}
          gl={{ antialias: false, alpha: true, powerPreference: "high-performance" }}
        >
          <Scene shapes={shapes} count={count} pointer={pointer} theme={theme} lite={lite} onStage={onStage} onReady={onReady} />
        </Canvas>
      )}
    </div>
  );
}
