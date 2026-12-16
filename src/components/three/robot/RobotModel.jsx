import { Component, useEffect, useRef, useState } from "react";
import { useFrame } from "@react-three/fiber";
import { useGLTF } from "@react-three/drei";
import { clone } from "three/examples/jsm/utils/SkeletonUtils.js";
import * as THREE from "three";
import { M, eyeMat, coreMat } from "./materials";

/* Rigged GLB android (TRELLIS mesh, skeleton added by assets-src/rig-robot.py).
   Replaces the code-built upper body once loaded; the code body stays as the
   fallback while loading or if the file fails. Bones are posed procedurally
   from the shared robot state (typing rhythm, wave, head look). */

const URL = "/models/robot.glb";
const DRACO = "/draco/";
const SCALE = 1.1;
const OFFSET = [0, 0.92, 0];
const { damp, lerp } = THREE.MathUtils;

// poses: Euler deltas (x, y, z) in the model's own frame (+Z = forward)
const TYPE_UP = -0.62; // upper arm swings forward
const TYPE_FORE = -0.52; // forearm lifts to horizontal
const TYPE_HAND = 0.42; // wrist tips down onto the keys
// waves with the robot's right hand: once the chair turns, that hand sits in
// the middle of the frame instead of behind the canvas edge fade
const WAVE_SIDE = -1;
const BONES = ["neck", "head", "chest", "spine"];
["L", "R"].forEach((s) =>
  BONES.push(`upperArm${s}`, `forearm${s}`, `hand${s}`),
);

function build(scene) {
  const root = clone(scene);
  root.traverse((o) => {
    if (o.isMesh) {
      o.frustumCulled = false;
      const m = o.material.clone();
      m.metalness = 0.82;
      m.roughness = 0.24;
      m.envMapIntensity = 1.7;
      o.material = m;
    }
  });
  root.updateMatrixWorld(true);
  const rootQ = root.getWorldQuaternion(new THREE.Quaternion()).invert();
  const attach = (boneName, obj, p, yaw = 0) => {
    const bone = root.getObjectByName(boneName);
    if (!bone) return;
    const v = root.localToWorld(new THREE.Vector3(...p));
    bone.worldToLocal(v);
    obj.position.copy(v);
    const bq = bone.getWorldQuaternion(new THREE.Quaternion());
    obj.quaternion
      .copy(bq.invert().multiply(rootQ.clone().invert()))
      .multiply(
        new THREE.Quaternion().setFromAxisAngle(
          new THREE.Vector3(0, 1, 0),
          yaw,
        ),
      );
    bone.add(obj);
  };
  const disc = (r, mat) => new THREE.Mesh(new THREE.CircleGeometry(r, 28), mat);
  const eyes = new THREE.Group();
  eyes.name = "eyes";
  [-1, 1].forEach((s) => {
    const e = disc(0.019, eyeMat);
    e.position.x = s * 0.055;
    e.rotation.y = s * 0.3;
    eyes.add(e);
  });
  attach("head", eyes, [0, 0.335, 0.158]);
  [-1, 1].forEach((s) => {
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(0.034, 0.003, 8, 40, Math.PI * 1.6),
      M.glow,
    );
    ring.name = `ear${s}`;
    attach("head", ring, [s * 0.137, 0.346, -0.038], s * (Math.PI / 2));
  });
  attach("chest", disc(0.022, coreMat), [0, 0.03, 0.165]);

  // "shh" index finger: the scan has no finger bones, so a slim chrome
  // capsule rises out of the right hand while the gesture plays
  const hand = root.getObjectByName(`hand${WAVE_SIDE === 1 ? "L" : "R"}`);
  if (hand) {
    let skin = null;
    root.traverse((o) => !skin && o.isMesh && (skin = o.material));
    const finger = new THREE.Mesh(new THREE.CapsuleGeometry(0.0085, 0.05, 4, 10), skin);
    finger.name = "shhFinger";
    finger.visible = false;
    hand.add(finger);
  }

  // rest orientation of each bone in the root frame (for frame-aligned deltas)
  const rest = {};
  BONES.forEach((n) => {
    const b = root.getObjectByName(n);
    if (!b) return;
    const R = b.getWorldQuaternion(new THREE.Quaternion()).premultiply(rootQ);
    rest[n] = {
      q: b.quaternion.clone(),
      R,
      Ri: R.clone().invert(),
      e: new THREE.Vector3(),
    };
  });
  return { root, rest };
}

const _d = new THREE.Quaternion();
const _eu = new THREE.Euler();

// "shh" pose (robot's right arm): elbow tucked, forearm folded up so the
// hand rests at the lips.
// tuned by measuring finger-to-lips distance in the live scene (~4 cm)
const SHH = { upX: -0.7, upY: -0.8, upZ: 0.35, foX: -1.7, foY: 0, foZ: 0, haX: -0.2, haY: 0, haZ: 0, fx: 0, fy: 0.08, fz: 0, fq: 0 };
// friendly hello (splash): arm out in an arc, forearm up, palm waves
const WAVE = { upX: -0.45, upY: 0.15, upZ: 1.25, foX: -0.2, foY: 0, foZ: 1.45, haX: -0.12, haY: 1.15, haZ: 0, fx: 0, fy: 0.08, fz: 0, fq: 0 };
const _wq = new THREE.Quaternion();
const _fq = new THREE.Quaternion();
const _ax = new THREE.Vector3(1, 0, 0);

// damped base pose + undamped additive motion (crisp taps, clean wave swing)
function pose(bone, r, x, y, z, k, delta, ax = 0, ay = 0, az = 0) {
  r.e.x = damp(r.e.x, x, k, delta);
  r.e.y = damp(r.e.y, y, k, delta);
  r.e.z = damp(r.e.z, z, k, delta);
  _d.setFromEuler(_eu.set(r.e.x + ax, r.e.y + ay, r.e.z + az));
  bone.quaternion.copy(r.q).multiply(r.Ri).multiply(_d).multiply(r.R);
}

export default function RobotModel({ st, onReady, gesture = "shh" }) {
  const { scene } = useGLTF(URL, DRACO);
  const [model] = useState(() => build(scene));
  const holder = useRef(null);
  const cache = useRef(null);

  useEffect(() => {
    onReady(true);
    return () => onReady(false);
  }, [onReady]);

  useFrame(() => {
    const g = holder.current;
    if (!g) return;
    if (!cache.current) {
      const c = {};
      BONES.forEach((n) => (c[n] = g.getObjectByName(n)));
      c.eyes = g.getObjectByName("eyes");
      c.ears = [g.getObjectByName("ear-1"), g.getObjectByName("ear1")];
      c.finger = g.getObjectByName("shhFinger");
      cache.current = c;
    }
    const c = cache.current;
    const R = model.rest;
    const { t, delta, phase, phaseStart, work, wave, yaw, pitch, flash } =
      st.current;
    const typing = phase === "type" || phase === "enter" ? 1 : 0;
    const enter =
      phase === "enter"
        ? Math.sin(Math.min(1, (t - phaseStart) / 0.26) * Math.PI)
        : 0;

    const ease = (v) => v * v * (3 - 2 * v); // smoothstep: soft lift + settle
    const we = ease(Math.min(1, wave));
    const live = typing * (1 - we) * work;
    const hello = gesture === "wave";
    const S = hello ? WAVE : SHH;

    [1, -1].forEach((side) => {
      const n = side === 1 ? "L" : "R";
      const ph = side === 1 ? 0 : 2.4;
      const w = side === WAVE_SIDE ? we : 0;
      const off = side === WAVE_SIDE ? 0 : we; // other hand settles on the desk edge
      const ent = side === -1 ? enter * (1 - we) : 0;
      const hover = typing ? 0 : 0.06;

      // typing: hands drift across the keys, sharp finger-like wrist taps
      const drift =
        Math.sin(t * 0.9 + ph) * 0.09 + Math.sin(t * 2.3 + ph * 2) * 0.03;
      const tapA = Math.max(0, Math.sin(t * 12.5 + ph)) ** 6;
      const tapB = Math.max(0, Math.sin(t * 17.3 + ph * 1.7)) ** 8;
      const tap = live * (tapA * 0.7 + tapB * 0.5);
      const bob = live * Math.sin(t * 6.2 + ph) * 0.025;

      // "shh": the elbow tucks in first, then the forearm folds up and the
      // hand settles at the lips; a soft forward pulse on each "shhh"
      const wu = ease(Math.min(1, w * 1.6)); // upper arm leads
      const wf = ease(Math.max(0, (w - 0.25) / 0.75)); // forearm follows
      const pulse = wf * Math.max(0, Math.sin(t * 3.2)) ** 3 * 0.05;
      const f = t * 10.5; // hello rhythm, ~1.7 Hz
      const amp = hello ? wf * (0.75 + 0.25 * Math.sin(t * 1.3)) : 0;
      const swing = Math.sin(f) * 0.3 * amp;
      const flick = Math.sin(f - 1.1) * 0.32 * amp;
      const lift = hello ? Math.abs(Math.sin(f)) * 0.03 * amp : pulse;

      const upX = lerp(lerp(TYPE_UP + hover, -0.42, off), S.upX, wu);
      const upY = lerp(
        side * -0.2 + drift * 0.6,
        side * (off ? 0.15 : S.upY),
        Math.max(wu, off),
      );
      const upZ = lerp(side * -0.05, side * S.upZ, wu);
      const foX = lerp(lerp(TYPE_FORE - ent * 0.22, -0.62, off), S.foX, wf);
      const foZ = side * lerp(0, S.foZ, wf);
      const haX = lerp(
        TYPE_HAND + ent * 0.32,
        lerp(0.15, S.haX, w),
        Math.max(w, off),
      );
      const k = 5.5;

      if (c[`upperArm${n}`])
        pose(
          c[`upperArm${n}`],
          R[`upperArm${n}`],
          upX,
          upY,
          upZ,
          k,
          delta,
          lift + bob * 0.4,
        );
      if (c[`forearm${n}`])
        pose(
          c[`forearm${n}`],
          R[`forearm${n}`],
          foX,
          side * S.foY * wf,
          foZ,
          6.5,
          delta,
          -tap * 0.06 + bob,
          0,
          swing,
        );
      if (c[`hand${n}`])
        pose(
          c[`hand${n}`],
          R[`hand${n}`],
          haX,
          side * S.haY * wf,
          side * S.haZ * wf,
          9,
          delta,
          tap * 0.42,
          0,
          flick,
        );
    });

    // human idle: eyes scan code lines (read → quick return), weight shifts,
    // leans in while typing hard, breathes through the shoulders
    // "hi": a small friendly nod as the wave starts
    if (we > 0.15 && !c.hi) {
      c.hi = true;
      c.hiAt = t;
    } else if (we < 0.05) c.hi = false;
    const hx = c.hi ? (t - c.hiAt) / 0.75 : 1;
    const nod = hx < 1 ? Math.sin(hx * Math.PI) * 0.17 : 0;
    const read = live * (1 - Math.max(0, wave));
    const fr = (t * 0.42) % 1;
    const scan = (fr < 0.86 ? fr / 0.86 : 1 - (fr - 0.86) / 0.14) * 0.16 - 0.08;
    const scanY = read * scan;
    const scanP = read * (Math.floor(t * 0.42) % 3) * 0.018;
    const sway = Math.sin(t * 0.35) * 0.022 + Math.sin(t * 0.13) * 0.012;
    const lean = live * 0.05;
    const breath = Math.sin(t * 1.4);
    if (c.spine) pose(c.spine, R.spine, lean, yaw * 0.12, sway, 3, delta);
    if (c.chest)
      pose(c.chest, R.chest, breath * 0.014, yaw * 0.15, -sway * 0.5, 4, delta);
    if (c.neck) pose(c.neck, R.neck, pitch * 0.35, yaw * 0.35, 0, 10, delta);
    if (c.head)
      pose(
        c.head,
        R.head,
        pitch * 0.75,
        yaw * 0.65,
        we * 0.1 - sway * 0.4,
        10,
        delta,
        scanP + nod,
        scanY,
      );
    if (c.finger) {
      const fv = ease(Math.max(0, (we - 0.55) / 0.45));
      c.finger.visible = !hello && fv > 0.02;
      c.finger.scale.set(1, Math.max(0.01, fv), 1);
      c.finger.position.set(S.fx, S.fy, S.fz);
      // finger points straight up in world space, tipped slightly toward the face
      c.finger.parent.getWorldQuaternion(_wq).invert();
      c.finger.quaternion.copy(_wq).multiply(_fq.setFromAxisAngle(_ax, S.fq));
    }
    if (c.eyes) c.eyes.scale.set(1 + flash * 0.35, (1 + flash * 0.35) * (1 - we * 0.45), 1);
    c.ears.forEach(
      (e) => e && (e.rotation.z += delta * (0.6 + work * 1.6 + wave * 3)),
    );
  });

  return (
    <primitive
      ref={holder}
      object={model.root}
      scale={SCALE}
      position={OFFSET}
    />
  );
}

useGLTF.preload(URL, DRACO);

/** Keeps the code-built body if the GLB fails to load or parse. */
export class ModelBoundary extends Component {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}
