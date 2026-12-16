import { useLayoutEffect, useMemo, useRef, useState } from "react";
import { useFrame } from "@react-three/fiber";
import { RoundedBox } from "@react-three/drei";
import * as THREE from "three";
import { M, keyMat, KEY_BASE, KEY_LIT } from "./materials";

const { damp } = THREE.MathUtils;
const _c = new THREE.Color();
const _a = new THREE.Vector3();
const _b = new THREE.Vector3();

/** Floating holographic panel: tilts toward the cursor, glitches as it passes. */
export function HoloPanel({
  texture,
  position,
  rotation = [0, 0, 0],
  size,
  pointer,
  phase = 0,
  lite,
  light,
}) {
  const inner = useRef(null);
  const text = useRef(null);
  const back = useRef(null);
  const sweep = useRef(null);
  const g = useRef({ hover: false, glitchAt: -9, tx: 0, ty: 0 });
  const [w, h] = size;

  const corners = useMemo(() => {
    const L = Math.min(w, h) * 0.16;
    const out = [];
    for (const sx of [-1, 1]) {
      for (const sy of [-1, 1]) {
        out.push({
          p: [sx * (w / 2 - L / 2), sy * (h / 2), 0.003],
          s: [L, 0.006, 0.002],
        });
        out.push({
          p: [sx * (w / 2), sy * (h / 2 - L / 2), 0.003],
          s: [0.006, L, 0.002],
        });
      }
    }
    return out;
  }, [w, h]);

  useFrame((state, rawDelta) => {
    const dt = Math.min(rawDelta, 0.1);
    const t = state.clock.elapsedTime;
    const p = pointer.current;
    const st = g.current;
    const el = inner.current;
    if (!el) return;

    // panel rect on screen (centre + half extents in NDC)
    el.getWorldPosition(_a);
    _b.set(w / 2, h / 2, 0);
    el.localToWorld(_b);
    _a.project(state.camera);
    _b.project(state.camera);
    const hw = Math.abs(_b.x - _a.x);
    const hh = Math.abs(_b.y - _a.y);
    const over =
      p.active && Math.abs(p.x - _a.x) < hw && Math.abs(p.y - _a.y) < hh;
    if (over && !st.hover) st.glitchAt = t;
    st.hover = over;

    // tilt toward the cursor
    const tx = p.active
      ? THREE.MathUtils.clamp((p.y - _a.y) * -0.35, -0.22, 0.22)
      : 0;
    const ty = p.active
      ? THREE.MathUtils.clamp((p.x - _a.x) * 0.3, -0.25, 0.25)
      : 0;
    el.rotation.x = damp(el.rotation.x, tx, 4, dt);
    el.rotation.y = damp(el.rotation.y, ty, 4, dt);

    // glitch burst
    const gl = Math.max(0, 1 - (t - st.glitchAt) / 0.4);
    const jitter = gl > 0 && !lite ? (Math.random() - 0.5) * 0.05 * gl : 0;
    el.position.x = jitter;
    el.position.y =
      Math.sin(t * 0.8 + phase) * 0.015 +
      (gl > 0 ? (Math.random() - 0.5) * 0.012 * gl : 0);
    el.position.z = damp(el.position.z, over ? 0.06 : 0, 6, dt);
    text.current.scale.x = 1 + (gl > 0 ? (Math.random() - 0.5) * 0.06 * gl : 0);

    // ambient flicker + hover brighten
    const flick = Math.sin(t * 31 + phase * 7) > 0.985 ? 0.55 : 1;
    text.current.material.opacity =
      (gl > 0 && Math.random() < 0.3 ? 0.4 : 0.95) * flick;
    // light theme: darker glass so the green code stays readable
    const base = light ? 0.88 : 0.42;
    back.current.material.opacity = damp(
      back.current.material.opacity,
      over ? base + 0.1 : base,
      6,
      dt,
    );

    // scan sweep top → bottom
    const k = ((t * 0.33 + phase) % 1.4) / 1.4;
    sweep.current.position.y = h / 2 - k * h * 1.4;
    sweep.current.visible = k < 0.72;
  });

  return (
    <group position={position} rotation={rotation}>
      <group ref={inner}>
        <mesh ref={back}>
          <planeGeometry args={[w, h]} />
          <meshBasicMaterial
            color="#03160b"
            transparent
            opacity={0.42}
            depthWrite={false}
            side={THREE.DoubleSide}
          />
        </mesh>
        <mesh ref={text} position={[0, 0, 0.002]}>
          <planeGeometry args={[w, h]} />
          <meshBasicMaterial
            map={texture}
            transparent
            opacity={0.95}
            depthWrite={false}
            toneMapped={false}
          />
        </mesh>
        <mesh ref={sweep} position={[0, 0, 0.004]}>
          <planeGeometry args={[w, 0.01]} />
          <meshBasicMaterial
            color="#5eead4"
            transparent
            opacity={0.35}
            depthWrite={false}
            blending={THREE.AdditiveBlending}
            toneMapped={false}
          />
        </mesh>
        {corners.map((c, i) => (
          <mesh key={i} position={c.p} material={M.glow}>
            <boxGeometry args={c.s} />
          </mesh>
        ))}
        <mesh position={[0, -h / 2 - 0.02, 0]}>
          <planeGeometry args={[w * 0.6, 0.004]} />
          <meshBasicMaterial
            color="#4ade80"
            transparent
            opacity={0.5}
            toneMapped={false}
          />
        </mesh>
      </group>
    </group>
  );
}

function BoardCable({ points }) {
  const geo = useMemo(
    () =>
      new THREE.TubeGeometry(
        new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p))),
        24,
        0.006,
        6,
        false,
      ),
    [points],
  );
  return <mesh geometry={geo} material={M.cable} />;
}

/** Desk in the robot's frame: glass-black top, energy edge, slim legs, mouse. */
export function Desk({ st }) {
  const led = useRef(null);
  useFrame(() => {
    if (led.current) led.current.scale.x = 1 + Math.sin(st.current.t * 3) * 0.3;
  });
  return (
    <group>
      <RoundedBox
        args={[1.45, 0.035, 0.6]}
        radius={0.012}
        smoothness={3}
        position={[-0.1, 0.728, 0.62]}
        material={M.deskTop}
      />
      <mesh position={[-0.1, 0.724, 0.92]} material={M.glow}>
        <boxGeometry args={[1.4, 0.005, 0.005]} />
      </mesh>
      <mesh position={[-0.1, 0.724, 0.32]} material={M.seam}>
        <boxGeometry args={[1.4, 0.004, 0.004]} />
      </mesh>
      {[-0.78, 0.58].map((x) => (
        <group key={x} position={[x, 0, 0.62]}>
          <mesh position={[0, 0.36, 0]} material={M.deskFrame}>
            <boxGeometry args={[0.04, 0.72, 0.5]} />
          </mesh>
          <mesh position={[x > 0 ? 0.021 : -0.021, 0.36, 0]} material={M.seam}>
            <boxGeometry args={[0.003, 0.6, 0.003]} />
          </mesh>
        </group>
      ))}
      {/* dev board with chips + cables (robot's right, far end) */}
      <group position={[-0.55, 0.748, 0.78]} rotation={[0, 0.3, 0]}>
        <mesh position={[0, 0.004, 0]} material={M.pcb}>
          <boxGeometry args={[0.26, 0.008, 0.16]} />
        </mesh>
        {[
          [-0.06, -0.03, 0.06, 0.05],
          [0.05, 0.02, 0.05, 0.04],
          [0.02, -0.05, 0.03, 0.025],
        ].map(([x, z, w, d], i) => (
          <mesh key={i} position={[x, 0.014, z]} material={M.joint}>
            <boxGeometry args={[w, 0.012, d]} />
          </mesh>
        ))}
        <mesh position={[0.1, 0.012, 0.055]} material={M.glow}>
          <boxGeometry args={[0.008, 0.006, 0.008]} />
        </mesh>
        <BoardCable
          points={[
            [0.12, 0.01, -0.04],
            [0.25, 0.01, -0.12],
            [0.4, 0.008, -0.08],
            [0.5, 0.008, -0.2],
          ]}
        />
        <BoardCable
          points={[
            [-0.12, 0.01, 0.02],
            [-0.22, 0.008, 0.1],
            [-0.3, 0.006, 0.05],
            [-0.36, -0.2, 0.0],
          ]}
        />
      </group>
      {/* mouse on a pad (robot's right) */}
      <group position={[-0.42, 0.746, 0.5]}>
        <mesh rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[0.2, 0.24]} />
          <meshBasicMaterial color="#0a1a11" />
        </mesh>
        <mesh
          position={[0, 0.014, 0]}
          scale={[1, 0.42, 1.45]}
          material={M.silver}
        >
          <sphereGeometry args={[0.04, 24, 16]} />
        </mesh>
        <mesh ref={led} position={[0, 0.031, -0.018]} material={M.glow}>
          <boxGeometry args={[0.005, 0.003, 0.026]} />
        </mesh>
      </group>
    </group>
  );
}

/** Floating holo keyboard: projected key grid, keys light up as they are struck. */
const ROWS = 4;
const COLS = 13;
const N = ROWS * COLS;
const ENTER = 2 * COLS - 1;
const KW = 0.5;
const KH = 0.17;
const kx = (c) => -KW / 2 + 0.03 + c * ((KW - 0.06) / (COLS - 1));
const ky = (r) => KH / 2 - 0.03 - r * ((KH - 0.06) / (ROWS - 1));

function keyGridTexture() {
  const c = document.createElement("canvas");
  c.width = 1024;
  c.height = 348;
  const g = c.getContext("2d");
  const sx = c.width / KW;
  const sy = c.height / KH;
  g.strokeStyle = "rgba(74, 222, 128, 0.55)";
  g.lineWidth = 3;
  g.strokeRect(6, 6, c.width - 12, c.height - 12);
  g.strokeStyle = "rgba(94, 234, 212, 0.4)";
  g.lineWidth = 2;
  for (let r = 0; r < ROWS; r++) {
    for (let col = 0; col < COLS; col++) {
      const x = (kx(col) + KW / 2) * sx;
      const y = (KH / 2 - ky(r)) * sy;
      g.strokeRect(x - 30, y - 30, 60, 60);
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function HoloKeyboard({ st }) {
  const keys = useRef(null);
  const heat = useRef(new Float32Array(N));
  const [tex] = useState(keyGridTexture);

  useLayoutEffect(() => {
    const m = new THREE.Matrix4();
    for (let i = 0; i < N; i++) {
      m.makeTranslation(kx(i % COLS), ky(Math.floor(i / COLS)), 0.002);
      keys.current.setMatrixAt(i, m);
      keys.current.setColorAt(i, KEY_BASE);
    }
    keys.current.instanceMatrix.needsUpdate = true;
    keys.current.instanceColor.needsUpdate = true;
    return () => tex.dispose();
  }, [tex]);

  useFrame(() => {
    const { delta, phase, work, wave } = st.current;
    const k = keys.current;
    if (!k || !delta) return;
    const hk = heat.current;
    const rate = (phase === "type" ? 24 : 3) * (1 - wave * 0.5);
    if (Math.random() < rate * work * delta)
      hk[Math.floor(Math.random() * N)] = 1;
    if (phase === "enter") hk[ENTER] = 1;
    for (let i = 0; i < N; i++) {
      if (hk[i] <= 0) continue;
      hk[i] = Math.max(0, hk[i] - delta * 4);
      k.setColorAt(i, _c.copy(KEY_BASE).lerp(KEY_LIT, hk[i]));
    }
    k.instanceColor.needsUpdate = true;
  });

  return (
    <group position={[0, 0.748, 0.45]} rotation={[-Math.PI / 2 + 0.06, 0, 0]}>
      <mesh>
        <planeGeometry args={[KW, KH]} />
        <meshBasicMaterial
          map={tex}
          transparent
          opacity={0.9}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
          toneMapped={false}
          side={THREE.DoubleSide}
        />
      </mesh>
      <mesh position={[0, 0, -0.001]}>
        <planeGeometry args={[KW, KH]} />
        <meshBasicMaterial
          color="#22c55e"
          transparent
          opacity={0.22}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
          side={THREE.DoubleSide}
        />
      </mesh>
      <instancedMesh
        ref={keys}
        args={[undefined, undefined, N]}
        material={keyMat}
      >
        <planeGeometry args={[0.026, 0.026]} />
      </instancedMesh>
    </group>
  );
}

/** Real desk monitor showing the live code (replaces the main floating panel). */
export function Monitor({ texture, position, rotation = [0, 0, 0], light }) {
  const glow = useRef(null);
  useFrame(({ clock }) => {
    if (glow.current)
      glow.current.intensity = 0.55 + Math.sin(clock.elapsedTime * 2.1) * 0.08;
  });
  return (
    <group position={position} rotation={rotation}>
      {/* base + neck */}
      <RoundedBox
        args={[0.22, 0.012, 0.14]}
        radius={0.005}
        smoothness={2}
        position={[0, 0.006, -0.02]}
        material={M.deskFrame}
      />
      <mesh
        position={[0, 0.075, -0.05]}
        rotation={[0.08, 0, 0]}
        material={M.chrome}
      >
        <boxGeometry args={[0.035, 0.15, 0.018]} />
      </mesh>
      {/* bezel, panel, screen */}
      <group position={[0, 0.3, -0.035]} rotation={[-0.06, 0, 0]}>
        <RoundedBox
          args={[0.66, 0.4, 0.028]}
          radius={0.012}
          smoothness={3}
          material={M.graphite}
        />
        <mesh position={[0, 0.005, 0.0145]}>
          <planeGeometry args={[0.63, 0.36]} />
          <meshBasicMaterial
            color={light ? "#0b1411" : "#03070a"}
            toneMapped={false}
          />
        </mesh>
        <mesh position={[0, 0.005, 0.0152]}>
          <planeGeometry args={[0.63, 0.36]} />
          <meshBasicMaterial map={texture} transparent toneMapped={false} />
        </mesh>
        {/* glow lip + power led */}
        <mesh position={[0, -0.199, 0.012]} material={M.glow}>
          <boxGeometry args={[0.5, 0.004, 0.004]} />
        </mesh>
        <mesh position={[0.29, -0.185, 0.0152]} material={M.glowTeal}>
          <circleGeometry args={[0.004, 12]} />
        </mesh>
        <pointLight
          ref={glow}
          position={[0, 0, 0.25]}
          color="#4ade80"
          intensity={0.55}
          distance={0.9}
          decay={2}
        />
      </group>
    </group>
  );
}
