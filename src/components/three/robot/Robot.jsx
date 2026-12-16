import { Suspense, useMemo, useRef, useState } from "react";
import { useFrame } from "@react-three/fiber";
import { RoundedBox } from "@react-three/drei";
import * as THREE from "three";
import { M, eyeMat, coreMat, EYE_BASE, EYE_HOT } from "./materials";
import { Desk, HoloKeyboard } from "./Holo";
import RobotModel, { ModelBoundary } from "./RobotModel";

/* ─────────────────────────────────────────────────────────────────────────────
   Sleek silver android: upper body, coding on a floating holo keyboard.
   Brain (one ref, no React state):
     work  type bursts → short think pauses → Enter. Never stops on its own.
     look  reads the code panel; head + eyes follow the cursor on a spring.
     wave  cursor over the robot: left hand waves, right hand keeps typing.
     flash click/tap: eyes + core flare, terminal prints a deploy.
   ───────────────────────────────────────────────────────────────────────────── */

const { damp, clamp, lerp } = THREE.MathUtils;
const ROOT_POS = [0.26, 0, -0.06];
const ROOT_YAW = -0.95;

// Arm poses (radians)
const TYPE = { sx: -0.52, sz: 0.2, ex: -1.0, ez: 0, wx: -0.15 };
const HOVER = { sx: -0.46, sz: 0.2, ex: -1.12, ez: 0, wx: 0.05 };
const REST = { sx: -0.32, sz: 0.12, ex: -0.95, ez: 0, wx: 0.1 };
const SWIVEL = 0.7; // chair turns toward the viewer while waving
const WAVE = { sx: -0.25, sz: 1.3, ex: -0.15, ez: 1.45, wx: 0 };

const _v = new THREE.Vector3();

function setPhase(st, phase, t, dur) {
  st.phase = phase;
  st.phaseStart = t;
  st.phaseEnd = t + dur;
}
function nextPhase(st, t) {
  if (st.phase === "type") {
    if (Math.random() < 0.35) return setPhase(st, "enter", t, 0.26);
    return setPhase(st, "pause", t, 0.4 + Math.random() * 0.6);
  }
  return setPhase(st, "type", t, 1.6 + Math.random() * 3);
}

/** Spring toward target with a little overshoot. */
function spring(st, key, target, dt, k = 34, c = 8) {
  const v = key + "V";
  st[v] += (target - st[key]) * k * dt;
  st[v] *= Math.exp(-c * dt);
  st[key] += st[v] * dt;
}

/** Smooth tapered limb segment (lathe), length along -y. */
function useLimb(r0, r1, len) {
  return useMemo(() => {
    const pts = [];
    for (let i = 0; i <= 10; i++) {
      const k = i / 10;
      const r = lerp(r0, r1, k) * (1 + Math.sin(k * Math.PI) * 0.18);
      pts.push(new THREE.Vector2(r, -k * len));
    }
    pts.unshift(new THREE.Vector2(0, 0));
    pts.push(new THREE.Vector2(0, -len));
    return new THREE.LatheGeometry(pts, 28);
  }, [r0, r1, len]);
}

/** Glowing joint ring (the reference's signature detail). */
function JointRing({ position, rotation, r }) {
  return (
    <group position={position} rotation={rotation}>
      <mesh material={M.graphite}>
        <cylinderGeometry args={[r * 1.15, r * 1.15, 0.012, 28]} />
      </mesh>
      <mesh
        position={[0, 0, 0]}
        rotation={[Math.PI / 2, 0, 0]}
        material={M.glowTeal}
      >
        <torusGeometry args={[r, r * 0.11, 8, 36]} />
      </mesh>
    </group>
  );
}

/** Seated leg: thigh forward, shin down, glowing knee ring. */
function Leg({ side }) {
  const thigh = useLimb(0.068, 0.05, 0.4);
  const shin = useLimb(0.05, 0.036, 0.38);
  return (
    <group
      position={[side * 0.1, 0.4, 0.02]}
      rotation={[-Math.PI / 2 + 0.08, 0, side * -0.06]}
    >
      <mesh material={M.joint}>
        <sphereGeometry args={[0.07, 20, 14]} />
      </mesh>
      <mesh geometry={thigh} position={[0, -0.02, 0]} material={M.graphite} />
      <mesh
        position={[0, -0.2, 0.025]}
        scale={[0.072, 0.19, 0.06]}
        material={M.silver}
      >
        <sphereGeometry args={[1, 32, 20, 0, Math.PI * 2, 0, Math.PI * 0.62]} />
      </mesh>
      <mesh position={[side * 0.05, -0.22, 0.05]} material={M.seam}>
        <boxGeometry args={[0.003, 0.18, 0.003]} />
      </mesh>
      <group
        position={[0, -0.41, 0]}
        rotation={[Math.PI / 2 - 0.08 + 0.12, 0, 0]}
      >
        <mesh material={M.joint}>
          <sphereGeometry args={[0.05, 18, 12]} />
        </mesh>
        <JointRing
          position={[side * 0.05, 0, 0]}
          rotation={[0, (side * Math.PI) / 2, 0]}
          r={0.034}
        />
        <mesh geometry={shin} position={[0, -0.02, 0]} material={M.silver} />
        <mesh position={[0, -0.16, 0.035]} material={M.graphite}>
          <boxGeometry args={[0.03, 0.16, 0.01]} />
        </mesh>
        <group position={[0, -0.4, 0]}>
          <RoundedBox
            args={[0.08, 0.04, 0.16]}
            radius={0.012}
            smoothness={2}
            position={[0, -0.01, 0.04]}
            material={M.graphite}
          />
          <mesh position={[0, 0.004, 0.11]} material={M.glow}>
            <boxGeometry args={[0.05, 0.003, 0.003]} />
          </mesh>
        </group>
      </group>
    </group>
  );
}

/** Gaming chair behind the robot. */
function Chair() {
  return (
    <group position={[0, 0, -0.02]}>
      {/* headrest + armrests */}
      <RoundedBox
        args={[0.3, 0.12, 0.06]}
        radius={0.03}
        smoothness={3}
        position={[0, 1.12, -0.3]}
        rotation={[-0.12, 0, 0]}
        material={M.chair}
      />
      {[-1, 1].map((sd) => (
        <group key={sd} position={[sd * 0.28, 0, 0.02]}>
          <mesh position={[0, 0.44, -0.04]} material={M.chrome}>
            <boxGeometry args={[0.02, 0.2, 0.02]} />
          </mesh>
          <RoundedBox
            args={[0.06, 0.03, 0.26]}
            radius={0.012}
            smoothness={2}
            position={[0, 0.555, 0.02]}
            material={M.chair}
          />
          <mesh position={[sd * 0.031, 0.555, 0.02]} material={M.seam}>
            <boxGeometry args={[0.003, 0.003, 0.2]} />
          </mesh>
        </group>
      ))}
      <RoundedBox
        args={[0.5, 0.07, 0.48]}
        radius={0.025}
        smoothness={2}
        position={[0, 0.33, 0.04]}
        material={M.chair}
      />
      <RoundedBox
        args={[0.46, 0.62, 0.06]}
        radius={0.03}
        smoothness={3}
        position={[0, 0.72, -0.24]}
        rotation={[-0.12, 0, 0]}
        material={M.chair}
      />
      {[-1, 1].map((sd) => (
        <mesh
          key={sd}
          position={[sd * 0.2, 0.72, -0.205]}
          rotation={[-0.12, 0, 0]}
          material={M.seam}
        >
          <boxGeometry args={[0.004, 0.52, 0.004]} />
        </mesh>
      ))}
      <mesh position={[0, 0.18, 0.02]} material={M.chrome}>
        <cylinderGeometry args={[0.026, 0.026, 0.28, 10]} />
      </mesh>
      {[0, 1, 2, 3, 4].map((i) => (
        <mesh
          key={i}
          position={[
            Math.sin((i * Math.PI * 2) / 5) * 0.13,
            0.03,
            0.02 + Math.cos((i * Math.PI * 2) / 5) * 0.13,
          ]}
          rotation={[0, (i * Math.PI * 2) / 5, 0]}
          material={M.chair}
        >
          <boxGeometry args={[0.03, 0.025, 0.26]} />
        </mesh>
      ))}
    </group>
  );
}

/* ── Arm ─────────────────────────────────────────────────────────────────── */
function Arm({ side, st }) {
  // side +1 = robot's left (faces the camera, waves), -1 = robot's right
  const shoulder = useRef(null);
  const elbow = useRef(null);
  const wrist = useRef(null);
  const f0 = useRef(null);
  const f1 = useRef(null);
  const f2 = useRef(null);
  const f3 = useRef(null);
  const t0 = useRef(null);
  const t1 = useRef(null);
  const t2 = useRef(null);
  const t3 = useRef(null);
  const upperGeo = useLimb(0.055, 0.046, 0.28);
  const foreGeo = useLimb(0.048, 0.034, 0.26);

  useFrame(() => {
    const { t, delta, phase, phaseStart, work, wave } = st.current;
    if (!shoulder.current) return;
    const ph = side === 1 ? 0 : 1.9;
    const w = side === 1 ? wave : 0;
    const rest = side === -1 ? wave : 0; // other hand leaves the keyboard too
    const typing = phase === "type" || phase === "enter" ? 1 : 0;
    const b0 = typing ? TYPE : HOVER;
    const base = {
      sx: lerp(b0.sx, REST.sx, rest),
      sz: lerp(b0.sz, REST.sz, rest),
      ex: lerp(b0.ex, REST.ex, rest),
      wx: lerp(b0.wx, REST.wx, rest),
    };
    const tap =
      typing *
      (1 - wave) *
      work *
      Math.max(0, Math.sin(t * 11 + ph)) *
      (0.55 + 0.45 * Math.sin(t * 1.7 + ph));
    const enter =
      phase === "enter" && side === -1
        ? Math.sin(clamp((t - phaseStart) / 0.26, 0, 1) * Math.PI)
        : 0;
    const swing = Math.sin(t * 9) * 0.38 * w;
    const k = w > 0.02 ? 6 : 10;

    shoulder.current.rotation.x = damp(
      shoulder.current.rotation.x,
      lerp(base.sx - tap * 0.03 + enter * 0.06, WAVE.sx, w),
      k,
      delta,
    );
    shoulder.current.rotation.z = damp(
      shoulder.current.rotation.z,
      lerp(-side * base.sz, WAVE.sz, w),
      k,
      delta,
    );
    elbow.current.rotation.x = damp(
      elbow.current.rotation.x,
      lerp(base.ex + tap * 0.07 + enter * 0.2, WAVE.ex, w),
      k,
      delta,
    );
    elbow.current.rotation.z = damp(
      elbow.current.rotation.z,
      WAVE.ez * w + swing,
      9,
      delta,
    );
    wrist.current.rotation.x = damp(
      wrist.current.rotation.x,
      lerp(base.wx - enter * 0.25, WAVE.wx, w),
      k,
      delta,
    );

    const F = [f0.current, f1.current, f2.current, f3.current];
    const T = [t0.current, t1.current, t2.current, t3.current];
    for (let i = 0; i < 4; i++) {
      if (!F[i] || !T[i]) continue;
      const strike =
        typing *
        (1 - wave) *
        Math.max(0, Math.sin(t * 15 + i * 2.3 + ph * 3)) ** 3;
      const curl = lerp(0.28, 0.05, w);
      const pinky = enter && i === 0 ? enter * 0.9 : 0;
      F[i].rotation.x = damp(
        F[i].rotation.x,
        curl + strike * 0.85 + pinky,
        18,
        delta,
      );
      F[i].rotation.z = damp(F[i].rotation.z, w * (i - 1.5) * 0.12, 8, delta);
      T[i].rotation.x = damp(
        T[i].rotation.x,
        curl * 1.3 + strike * 0.5,
        18,
        delta,
      );
    }
  });

  const fingers = [
    [f0, t0],
    [f1, t1],
    [f2, t2],
    [f3, t3],
  ];

  return (
    <group ref={shoulder} position={[side * 0.25, 1.09, -0.01]}>
      {/* shoulder: joint + polished cap with an energy seam */}
      <mesh material={M.joint}>
        <sphereGeometry args={[0.07, 24, 18]} />
      </mesh>
      <mesh
        position={[side * 0.012, 0.008, 0]}
        scale={[1, 0.78, 0.92]}
        material={M.silver}
      >
        <sphereGeometry
          args={[0.1, 32, 24, 0, Math.PI * 2, 0, Math.PI * 0.62]}
        />
      </mesh>
      <mesh
        position={[side * 0.012, -0.018, 0]}
        rotation={[Math.PI / 2, 0, 0]}
        material={M.seam}
      >
        <torusGeometry args={[0.094, 0.0025, 6, 40]} />
      </mesh>
      <JointRing
        position={[side * 0.104, -0.005, 0]}
        rotation={[0, (side * Math.PI) / 2, 0]}
        r={0.046}
      />

      <mesh
        geometry={upperGeo}
        position={[0, -0.04, 0]}
        material={M.graphite}
      />
      <mesh
        position={[side * 0.01, -0.17, 0.012]}
        scale={[0.064, 0.15, 0.062]}
        material={M.silver}
      >
        <sphereGeometry
          args={[
            1,
            32,
            24,
            side === 1 ? -Math.PI / 2 : Math.PI / 2,
            Math.PI * 1.3,
          ]}
        />
      </mesh>
      <mesh position={[side * 0.035, -0.17, 0.03]} material={M.glow}>
        <boxGeometry args={[0.003, 0.12, 0.003]} />
      </mesh>
      <group ref={elbow} position={[0, -0.32, 0]}>
        <mesh material={M.joint}>
          <sphereGeometry args={[0.045, 20, 14]} />
        </mesh>
        <JointRing
          position={[side * 0.044, 0, 0]}
          rotation={[0, (side * Math.PI) / 2, 0]}
          r={0.03}
        />
        <mesh geometry={foreGeo} position={[0, -0.02, 0]} material={M.silver} />
        {[0.07, 0.12, 0.17].map((y) => (
          <mesh
            key={y}
            position={[side * 0.043, -y, 0.012]}
            material={M.glowTeal}
          >
            <sphereGeometry args={[0.0055, 8, 6]} />
          </mesh>
        ))}
        <mesh
          position={[0, -0.14, 0.04]}
          rotation={[0.08, 0, 0]}
          material={M.graphite}
        >
          <boxGeometry args={[0.03, 0.12, 0.012]} />
        </mesh>
        <group ref={wrist} position={[0, -0.29, 0]}>
          <mesh material={M.joint}>
            <sphereGeometry args={[0.026, 12, 10]} />
          </mesh>
          <mesh rotation={[Math.PI / 2, 0, 0]} material={M.glowTeal}>
            <torusGeometry args={[0.03, 0.003, 6, 28]} />
          </mesh>
          <RoundedBox
            args={[0.072, 0.08, 0.026]}
            radius={0.01}
            smoothness={2}
            position={[0, -0.045, 0]}
            material={M.silver}
          />
          {fingers.map(([fr, tr], i) => {
            const x = -0.027 + i * 0.018;
            const len = i === 0 || i === 3 ? 0.85 : 1;
            return (
              <group key={i} ref={fr} position={[x, -0.088, 0]}>
                <mesh position={[0, -0.018 * len, 0]} material={M.graphite}>
                  <capsuleGeometry args={[0.0075, 0.026 * len, 3, 8]} />
                </mesh>
                <mesh position={[0, 0, 0.008]} material={M.glow}>
                  <sphereGeometry args={[0.003, 6, 4]} />
                </mesh>
                <group ref={tr} position={[0, -0.04 * len, 0]}>
                  <mesh position={[0, -0.014, 0]} material={M.silver}>
                    <capsuleGeometry args={[0.007, 0.018, 3, 8]} />
                  </mesh>
                </group>
              </group>
            );
          })}
          <group
            position={[-side * 0.042, -0.04, 0.008]}
            rotation={[0.35, 0, side * 0.75]}
          >
            <mesh position={[0, -0.022, 0]} material={M.graphite}>
              <capsuleGeometry args={[0.008, 0.03, 3, 8]} />
            </mesh>
          </group>
        </group>
      </group>
    </group>
  );
}

/* ── Robot ───────────────────────────────────────────────────────────────── */
export default function Robot({ pointer, brain, still, lite }) {
  const body = useRef(null);
  const chest = useRef(null);
  const head = useRef(null);
  const eyes = useRef(null);
  const ring = useRef(null);
  const swivel = useRef(null);
  const [modelReady, setModelReady] = useState(false);
  const s = useRef({
    t: 0,
    delta: 0,
    phase: "type",
    phaseStart: 0,
    phaseEnd: 2,
    work: 1,
    yaw: -0.25,
    yawV: 0,
    pitch: 0.2,
    pitchV: 0,
    look: 0,
    wave: 0,
    lastNear: -9,
    flash: 0,
    flashAt: -9,
    tapSeen: -99,
    near: false,
    blinkAt: 2.5,
    blinkT: -9,
    readAt: 0,
    readRight: false,
    posed: false,
  });

  // sculpted torso: broad chest → narrow waist
  const torsoGeo = useMemo(() => {
    const P = [
      [0, 0],
      [0.15, 0],
      [0.17, 0.07],
      [0.21, 0.15],
      [0.25, 0.24],
      [0.272, 0.32],
      [0.274, 0.38],
      [0.25, 0.43],
      [0.18, 0.47],
      [0.08, 0.49],
      [0, 0.495],
    ];
    return new THREE.LatheGeometry(
      P.map(([x, y]) => new THREE.Vector2(x, y)),
      40,
    );
  }, []);
  const cranium = useMemo(() => new THREE.SphereGeometry(1, 48, 36), []);

  useFrame((state, rawDelta) => {
    const st = s.current;
    if (still && st.posed) return;
    const delta = still ? 1 : Math.min(rawDelta, 0.1);
    const t = still ? 0 : state.clock.elapsedTime;
    const p = pointer.current;
    st.t = t;
    st.delta = delta;

    // ── Work rhythm ───────────────────────────────────────────────────
    if (!still && t > st.phaseEnd) {
      nextPhase(st, t);
      if (st.phase === "enter") brain.pressEnter();
    }
    st.work = damp(
      st.work,
      st.phase === "type" ? 1 : st.phase === "enter" ? 0.6 : 0.15,
      8,
      delta,
    );
    brain.setTyping(st.work);

    // ── Cursor vs head on screen ──────────────────────────────────────
    head.current.getWorldPosition(_v);
    _v.y -= 0.05;
    _v.project(state.camera);
    const hx = _v.x;
    const hy = _v.y;
    const near =
      p.active &&
      Math.abs(p.x - hx) < 0.34 &&
      p.y > hy - 0.75 &&
      p.y < hy + 0.3;
    if (near !== st.near) {
      st.near = near;
      window.dispatchEvent(new CustomEvent("sa:robot-lock", { detail: near }));
    }
    if (near) st.lastNear = t;
    if (p.tapAt !== st.tapSeen) {
      st.tapSeen = p.tapAt;
      if (p.tapAt > 0) {
        st.flashAt = t;
        st.lastNear = t;
        brain.deploy();
      }
    }
    const waving = !still && t - st.lastNear < 1.2;
    st.wave = damp(st.wave, waving ? 1 : 0, waving ? 4 : 2.5, delta);
    st.flash = Math.max(0, 1 - (t - st.flashAt) / 1.1);
    st.look = damp(st.look, p.active && !still ? 1 : 0, 3, delta);

    // ── Head: read the panels ↔ look at the cursor (spring) ───────────
    if (t > st.readAt) {
      st.readRight = Math.random() < 0.25;
      st.readAt = t + 2 + Math.random() * 3;
    }
    // reads the desk monitor (straight ahead, below eye level); glances at the
    // terminal panel now and then; looks up at the top panel while thinking
    const readYaw = st.phase === "pause" ? 0.03 : st.readRight ? -0.5 : 0;
    const readPitch = st.phase === "pause" ? -0.12 : st.readRight ? 0.02 : 0.32;
    const curYaw = clamp(
      (p.x - hx) * 1.1 - ROOT_YAW * 0.8 - st.wave * SWIVEL,
      -0.5,
      1.15,
    );
    const curPitch = clamp(-(p.y - hy) * 0.7, -0.4, 0.45);
    const w = Math.max(st.look * 0.85, st.wave);
    if (still) {
      st.yaw = -0.1;
      st.pitch = 0.28;
    } else {
      spring(st, "yaw", lerp(readYaw, curYaw, w), delta);
      spring(st, "pitch", lerp(readPitch, curPitch, w), delta);
    }
    head.current.rotation.y = st.yaw;
    head.current.rotation.x = st.pitch;
    head.current.rotation.z = damp(
      head.current.rotation.z,
      st.phase === "pause" ? 0.1 : st.wave * -0.08,
      4,
      delta,
    );

    // ── Eyes: blink, flare when it sees you ───────────────────────────
    if (!still && t > st.blinkAt) {
      st.blinkT = t;
      st.blinkAt = t + 3 + Math.random() * 4;
    }
    const bt = t - st.blinkT;
    const blink = bt >= 0 && bt < 0.13 ? Math.sin((bt / 0.13) * Math.PI) : 0;
    eyes.current.scale.y = 1 - blink * 0.85 + st.flash * 0.4;
    eyeMat.color
      .copy(EYE_BASE)
      .lerp(EYE_HOT, Math.max(st.flash, st.wave * 0.45));
    ring.current.rotation.z += delta * (0.6 + st.work * 1.6 + st.wave * 3);

    // ── Core pulses with keystrokes ───────────────────────────────────
    const beat = 0.55 + 0.45 * Math.abs(Math.sin(t * 5.5)) * st.work;
    coreMat.color.copy(EYE_BASE).multiplyScalar(beat).lerp(EYE_HOT, st.flash);

    swivel.current.rotation.y = st.wave * SWIVEL;

    // ── Body: breathing, turns a little toward you ────────────────────
    const breath = Math.sin(t * 1.4);
    chest.current.scale.set(
      1 + breath * 0.008,
      1 + breath * 0.008,
      1 + breath * 0.012,
    );
    body.current.position.y = breath * 0.004;
    body.current.rotation.y = damp(
      body.current.rotation.y,
      st.yaw * 0.22,
      3,
      delta,
    );
    body.current.rotation.x = damp(
      body.current.rotation.x,
      0.06 - st.wave * 0.04,
      3,
      delta,
    );

    st.posed = true;
    if (still) state.invalidate();
  });

  return (
    <group position={ROOT_POS} rotation={[0, ROOT_YAW, 0]}>
      {/* swivel: chair + robot turn together; desk stays put */}
      <group ref={swivel}>
        <group ref={body}>
          <ModelBoundary>
            <Suspense fallback={null}>
              <RobotModel st={s} onReady={setModelReady} />
            </Suspense>
          </ModelBoundary>
          {/* code-built body: shown while the GLB loads, or if it fails */}
          <group visible={!modelReady}>
            {/* pelvis */}
            <RoundedBox
              args={[0.3, 0.12, 0.22]}
              radius={0.04}
              smoothness={3}
              position={[0, 0.41, 0]}
              material={M.graphite}
            />
            {/* abdomen: segmented graphite spine (fades out below the frame) */}
            {[0.42, 0.5, 0.58, 0.66].map((y, i) => (
              <mesh
                key={y}
                position={[0, y, 0]}
                scale={[1, 1, 0.72]}
                material={i % 2 ? M.joint : M.graphite}
              >
                <cylinderGeometry
                  args={[0.135 + i * 0.006, 0.13 + i * 0.006, 0.07, 28]}
                />
              </mesh>
            ))}

            {/* chest */}
            <group ref={chest} position={[0, 0.66, 0]}>
              <mesh
                geometry={torsoGeo}
                scale={[1, 1, 0.6]}
                material={M.silver}
              />
              {/* pec plates */}
              {/* angular chest armour plates */}
              {[-1, 1].map((sd) => (
                <group key={sd}>
                  <RoundedBox
                    args={[0.19, 0.13, 0.016]}
                    radius={0.01}
                    smoothness={3}
                    position={[sd * 0.1, 0.32, 0.148]}
                    rotation={[-0.2, sd * 0.45, sd * -0.12]}
                    material={M.face}
                  />
                  <mesh
                    position={[sd * 0.1, 0.255, 0.168]}
                    rotation={[-0.2, sd * 0.45, sd * -0.12]}
                    material={M.seam}
                  >
                    <boxGeometry args={[0.15, 0.003, 0.003]} />
                  </mesh>
                </group>
              ))}
              {/* sternum core + energy seams */}
              <mesh
                position={[0, 0.2, 0.16]}
                rotation={[-0.15, 0, 0]}
                material={M.socket}
              >
                <circleGeometry args={[0.03, 6]} />
              </mesh>
              <mesh
                position={[0, 0.2, 0.162]}
                rotation={[-0.15, 0, 0]}
                material={coreMat}
              >
                <circleGeometry args={[0.018, 6]} />
              </mesh>
              {[-1, 1].map((sd) => (
                <mesh
                  key={sd}
                  position={[sd * 0.06, 0.13, 0.155]}
                  rotation={[-0.2, 0, sd * 0.75]}
                  material={M.seam}
                >
                  <boxGeometry args={[0.11, 0.003, 0.003]} />
                </mesh>
              ))}
              <mesh
                position={[0, 0.06, 0.142]}
                rotation={[-0.35, 0, 0]}
                material={M.seam}
              >
                <boxGeometry args={[0.003, 0.08, 0.003]} />
              </mesh>
              {/* side vents + back spine light */}
              {[-1, 1].map((sd) =>
                [0, 1, 2].map((i) => (
                  <mesh
                    key={`${sd}${i}`}
                    position={[sd * 0.17, 0.1 + i * 0.03, 0.115]}
                    rotation={[0, sd * 0.62, 0]}
                    material={M.graphite}
                  >
                    <boxGeometry args={[0.06, 0.008, 0.006]} />
                  </mesh>
                )),
              )}
              <mesh position={[0, 0.26, -0.152]} material={M.glow}>
                <boxGeometry args={[0.006, 0.22, 0.004]} />
              </mesh>
              {/* collar */}
              <mesh
                position={[0, 0.48, 0]}
                scale={[1, 1, 0.8]}
                material={M.graphite}
              >
                <cylinderGeometry args={[0.085, 0.12, 0.05, 28]} />
              </mesh>
            </group>

            {/* neck: graphite core + chrome cables */}
            <mesh position={[0, 1.18, 0]} material={M.joint}>
              <cylinderGeometry args={[0.038, 0.048, 0.12, 16]} />
            </mesh>
            {[-1, 1].map((sd) => (
              <mesh
                key={sd}
                position={[sd * 0.034, 1.18, 0.02]}
                rotation={[0.12, 0, sd * -0.12]}
                material={M.chrome}
              >
                <cylinderGeometry args={[0.007, 0.007, 0.13, 6]} />
              </mesh>
            ))}
            <mesh
              position={[0, 1.18, -0.037]}
              rotation={[-0.2, 0, 0]}
              material={M.chrome}
            >
              <cylinderGeometry args={[0.009, 0.009, 0.13, 6]} />
            </mesh>
            {/* exposed cable bundle around the neck */}
            {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => {
              const a = (i / 8) * Math.PI * 2;
              return (
                <mesh
                  key={i}
                  position={[Math.cos(a) * 0.047, 1.18, Math.sin(a) * 0.04]}
                  rotation={[Math.sin(a) * 0.18, 0, -Math.cos(a) * 0.18]}
                  material={i % 3 === 0 ? M.seam : i % 2 ? M.cable : M.chrome}
                >
                  <cylinderGeometry args={[0.0055, 0.0055, 0.14, 6]} />
                </mesh>
              );
            })}

            {/* head */}
            <group ref={head} position={[0, 1.22, 0.015]}>
              <mesh
                geometry={cranium}
                position={[0, 0.15, -0.035]}
                scale={[0.122, 0.148, 0.172]}
                material={M.silver}
              />
              {/* face mask with V jaw */}
              <mesh
                geometry={cranium}
                position={[0, 0.1, 0.07]}
                scale={[0.094, 0.118, 0.078]}
                material={M.face}
              />
              <mesh
                position={[0, 0.012, 0.098]}
                rotation={[Math.PI + 0.5, 0, 0]}
                scale={[1, 1, 0.7]}
                material={M.face}
              >
                <coneGeometry args={[0.046, 0.065, 4]} />
              </mesh>
              {/* cheek seams */}
              {[-1, 1].map((sd) => (
                <mesh
                  key={sd}
                  position={[sd * 0.075, 0.075, 0.11]}
                  rotation={[0, sd * 0.6, sd * 0.55]}
                  material={M.seam}
                >
                  <boxGeometry args={[0.002, 0.07, 0.002]} />
                </mesh>
              ))}
              {/* round glowing eyes */}
              <group ref={eyes} position={[0, 0.118, 0.142]}>
                {[-1, 1].map((sd) => (
                  <group
                    key={sd}
                    position={[sd * 0.04, 0, 0]}
                    rotation={[0, sd * 0.38, 0]}
                  >
                    <mesh material={M.socket}>
                      <circleGeometry args={[0.019, 24]} />
                    </mesh>
                    <mesh position={[0, 0, 0.002]} material={M.glowTeal}>
                      <ringGeometry args={[0.012, 0.016, 24]} />
                    </mesh>
                    <mesh position={[0, 0, 0.003]} material={eyeMat}>
                      <circleGeometry args={[0.009, 20]} />
                    </mesh>
                  </group>
                ))}
              </group>
              {/* skull seam running front to back */}
              <group
                position={[0, 0.15, -0.035]}
                rotation={[0, Math.PI / 2, 0]}
                scale={[1.16, 1, 1]}
              >
                <mesh rotation={[0, 0, 0.35]} material={M.seam}>
                  <torusGeometry
                    args={[0.149, 0.0018, 6, 48, Math.PI * 0.95]}
                  />
                </mesh>
              </group>
              {/* forehead seam */}
              <mesh
                position={[0, 0.2, 0.1]}
                rotation={[-0.75, 0, 0]}
                material={M.seam}
              >
                <torusGeometry args={[0.075, 0.0022, 6, 30, Math.PI]} />
              </mesh>
              {/* signature ear rings */}
              {[-1, 1].map((sd) => (
                <group
                  key={sd}
                  position={[sd * 0.12, 0.14, -0.035]}
                  rotation={[0, (sd * Math.PI) / 2, 0]}
                >
                  <mesh rotation={[Math.PI / 2, 0, 0]} material={M.graphite}>
                    <cylinderGeometry args={[0.058, 0.064, 0.03, 32]} />
                  </mesh>
                  <mesh position={[0, 0, 0.016]} material={M.socket}>
                    <circleGeometry args={[0.045, 32]} />
                  </mesh>
                  <group
                    ref={sd === 1 ? ring : undefined}
                    position={[0, 0, 0.018]}
                  >
                    <mesh material={M.glow}>
                      <torusGeometry
                        args={[0.04, 0.0035, 8, 48, Math.PI * 1.6]}
                      />
                    </mesh>
                    <mesh material={M.glowTeal}>
                      <torusGeometry
                        args={[0.024, 0.0025, 8, 32, Math.PI * 1.2]}
                      />
                    </mesh>
                  </group>
                  <mesh position={[0, 0, 0.019]} material={M.chrome}>
                    <circleGeometry args={[0.012, 20]} />
                  </mesh>
                </group>
              ))}
              {!lite && (
                <pointLight
                  position={[0, 0.12, 0.32]}
                  color="#4ade80"
                  intensity={0.35}
                  distance={0.7}
                  decay={2}
                />
              )}
            </group>

            <Arm side={1} st={s} />
            <Arm side={-1} st={s} />
          </group>
        </group>

        <Leg side={1} />
        <Leg side={-1} />
        <Chair />
      </group>
      <Desk st={s} />
      <HoloKeyboard st={s} />
    </group>
  );
}
