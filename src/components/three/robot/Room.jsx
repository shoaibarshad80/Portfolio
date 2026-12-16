import { useLayoutEffect, useMemo, useRef, useState } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { M } from "./materials";

/* Cyberpunk coder den, green-themed: back wall, neon-city window, server
   rack with blinking LEDs, hanging + floor cables, neon tube lights. */

function cityTexture() {
  const W = 512;
  const H = 448;
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const g = c.getContext("2d");
  const sky = g.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, "#020806");
  sky.addColorStop(0.6, "#06241a");
  sky.addColorStop(1, "#0b3a2a");
  g.fillStyle = sky;
  g.fillRect(0, 0, W, H);
  // deterministic pseudo-random
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  // three depth layers of towers
  [
    { n: 14, min: 120, max: 260, col: "#06140f", win: 0.25, a: 0.5 },
    { n: 10, min: 180, max: 360, col: "#081a13", win: 0.45, a: 0.8 },
    { n: 7, min: 240, max: 420, col: "#0a1f17", win: 0.7, a: 1 },
  ].forEach((layer) => {
    for (let i = 0; i < layer.n; i++) {
      const w = 28 + rnd() * 50;
      const x = rnd() * W - w / 2;
      const h = layer.min + rnd() * (layer.max - layer.min);
      g.fillStyle = layer.col;
      g.fillRect(x, H - h, w, h);
      for (let wy = H - h + 8; wy < H - 6; wy += 9) {
        for (let wx = x + 4; wx < x + w - 4; wx += 7) {
          if (rnd() > layer.win) continue;
          g.fillStyle =
            rnd() > 0.82
              ? `rgba(94,234,212,${layer.a})`
              : `rgba(74,222,128,${layer.a * 0.7})`;
          g.fillRect(wx, wy, 3, 4);
        }
      }
      // neon signs on the nearest towers
      if (layer.a === 1 && rnd() > 0.4) {
        g.fillStyle = rnd() > 0.5 ? "#4ade80" : "#2dd4bf";
        g.shadowColor = g.fillStyle;
        g.shadowBlur = 14;
        g.fillRect(x + w * 0.3, H - h + 20 + rnd() * 60, 5, 40 + rnd() * 50);
        g.shadowBlur = 0;
      }
    }
  });
  // soft oval fade: the city dissolves into the hero, no window frame / box
  g.globalCompositeOperation = "destination-in";
  const fade = g.createRadialGradient(
    W / 2,
    H * 0.62,
    20,
    W / 2,
    H * 0.62,
    W * 0.52,
  );
  fade.addColorStop(0, "rgba(0,0,0,1)");
  fade.addColorStop(0.55, "rgba(0,0,0,0.75)");
  fade.addColorStop(1, "rgba(0,0,0,0)");
  g.fillStyle = fade;
  g.fillRect(0, 0, W, H);
  g.globalCompositeOperation = "source-over";
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function Cable({ points, r = 0.012 }) {
  const geo = useMemo(
    () =>
      new THREE.TubeGeometry(
        new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p))),
        32,
        r,
        6,
        false,
      ),
    [points, r],
  );
  return <mesh geometry={geo} material={M.cable} />;
}

const FLOOR = [
  [
    [-1.2, 0.01, -1.0],
    [-0.6, 0.012, -0.4],
    [-0.2, 0.01, 0.2],
    [0.4, 0.012, 0.6],
    [1.0, 0.01, 0.4],
  ],
  [
    [-1.25, 0.012, -0.9],
    [-0.9, 0.01, 0.1],
    [-0.4, 0.012, 0.75],
  ],
];

function Rack() {
  const leds = useRef(null);
  const N = 36;
  const phase = useMemo(
    () => Array.from({ length: N }, (_, i) => (i * 2.399) % 6.28),
    [],
  );
  const col = useMemo(() => new THREE.Color(), []);
  useLayoutEffect(() => {
    const m = new THREE.Matrix4();
    for (let i = 0; i < N; i++) {
      m.makeTranslation(
        -0.12 + (i % 6) * 0.045,
        0.2 + Math.floor(i / 6) * 0.2,
        0.181,
      );
      leds.current.setMatrixAt(i, m);
      leds.current.setColorAt(i, col.set("#000"));
    }
    leds.current.instanceMatrix.needsUpdate = true;
  }, [col]);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    const l = leds.current;
    if (!l) return;
    for (let i = 0; i < N; i++) {
      const on = Math.sin(t * (2 + (i % 5)) + phase[i]) > 0.2;
      l.setColorAt(
        i,
        col.set(on ? (i % 7 === 0 ? "#2dd4bf" : "#4ade80") : "#06140d"),
      );
    }
    l.instanceColor.needsUpdate = true;
  });
  return (
    <group position={[-1.3, 0, -1.05]} rotation={[0, 0.5, 0]}>
      <mesh position={[0, 0.7, 0]} material={M.deskFrame}>
        <boxGeometry args={[0.42, 1.4, 0.36]} />
      </mesh>
      {[0.25, 0.45, 0.65, 0.85, 1.05, 1.25].map((y) => (
        <mesh key={y} position={[0, y, 0.18]} material={M.graphite}>
          <boxGeometry args={[0.38, 0.16, 0.004]} />
        </mesh>
      ))}
      <instancedMesh ref={leds} args={[undefined, undefined, N]}>
        <boxGeometry args={[0.012, 0.012, 0.004]} />
        <meshBasicMaterial toneMapped={false} />
      </instancedMesh>
    </group>
  );
}

export default function Room({ lite }) {
  const [city] = useState(cityTexture);
  const neon = useRef(null);
  useFrame(({ clock }) => {
    // faint neon flicker
    if (neon.current)
      neon.current.visible = Math.sin(clock.elapsedTime * 37) > -0.97;
  });

  return (
    <group>
      {/* neon city far behind: soft-faded, no wall or window frame */}
      <group position={[0.6, 1.45, -1.7]}>
        <mesh>
          <planeGeometry args={[2.6, 2.1]} />
          <meshBasicMaterial
            map={city}
            transparent
            opacity={0.85}
            depthWrite={false}
            toneMapped={false}
          />
        </mesh>
        <pointLight
          position={[0, 0, 0.8]}
          color="#2dd4bf"
          intensity={0.9}
          distance={2.6}
          decay={2}
        />
      </group>

      {/* neon tube lights */}
      <group ref={neon}>
        <mesh position={[-0.95, 2.05, -1.55]} material={M.glow}>
          <boxGeometry args={[1.1, 0.014, 0.014]} />
        </mesh>
        <mesh position={[-0.05, 1.45, -1.55]} material={M.glowTeal}>
          <boxGeometry args={[0.014, 1.0, 0.014]} />
        </mesh>
        <mesh position={[-1.2, 0.85, -1.55]} material={M.seam}>
          <boxGeometry args={[0.7, 0.01, 0.01]} />
        </mesh>
      </group>

      {!lite && (
        <>
          <Rack />
          {FLOOR.map((p, i) => (
            <Cable key={`f${i}`} points={p} r={0.01} />
          ))}
        </>
      )}
    </group>
  );
}
