import { useEffect, useRef, useState } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { ContactShadows, Environment, Lightformer } from "@react-three/drei";
import { Bloom, EffectComposer } from "@react-three/postprocessing";
import * as THREE from "three";
import Robot from "./Robot";
import Room from "./Room";
import { HoloPanel, Monitor } from "./Holo";
import { createCodeScreen } from "./codeScreen";
import { createMetricsScreen, createTerminalScreen } from "./holoScreens";

/* Lazy entry for the hero robot (v2 command centre). Owns the canvas, lights,
   holo screens, pointer tracking, off-screen pausing and bloom. */

const CAM = new THREE.Vector3(0.05, 1.22, 3.1);
const LOOK = new THREE.Vector3(-0.06, 1.0, 0.1);

/** Pointer in canvas NDC; "active" while it is anywhere over the hero. */
function usePointer(wrap) {
  const p = useRef({ x: 0, y: 0, active: false, tapAt: -99 });
  useEffect(() => {
    const area = () => wrap.current?.closest("section") || wrap.current;
    const onMove = (e) => {
      const el = wrap.current;
      if (!el) return;
      const r = el.getBoundingClientRect();
      const a = area().getBoundingClientRect();
      p.current.x = ((e.clientX - r.left) / r.width) * 2 - 1;
      p.current.y = -((e.clientY - r.top) / r.height) * 2 + 1;
      p.current.active =
        e.clientX >= a.left &&
        e.clientX <= a.right &&
        e.clientY >= a.top &&
        e.clientY <= a.bottom;
    };
    const onLeave = () => (p.current.active = false);
    const onDown = (e) => {
      const r = wrap.current?.getBoundingClientRect();
      if (
        r &&
        e.clientX > r.left &&
        e.clientX < r.right &&
        e.clientY > r.top &&
        e.clientY < r.bottom
      ) {
        onMove(e);
        p.current.tapAt = performance.now() / 1000;
      }
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("pointerdown", onDown, { passive: true });
    document.addEventListener("pointerleave", onLeave);
    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerdown", onDown);
      document.removeEventListener("pointerleave", onLeave);
    };
  }, [wrap]);
  return p;
}

/** Tracks the site's light/dark theme (html[data-theme]). */
function useLightTheme() {
  const [light, setLight] = useState(
    () => document.documentElement.dataset.theme === "light",
  );
  useEffect(() => {
    const el = document.documentElement;
    const mo = new MutationObserver(() =>
      setLight(el.dataset.theme === "light"),
    );
    mo.observe(el, { attributes: true, attributeFilter: ["data-theme"] });
    return () => mo.disconnect();
  }, []);
  return light;
}

function createBrain() {
  return {
    typing: 1,
    enters: 0,
    deploys: 0,
    setTyping(v) {
      this.typing = v;
    },
    pressEnter() {
      this.enters++;
    },
    deploy() {
      this.deploys++;
    },
  };
}

function createScreens() {
  return {
    code: createCodeScreen(0),
    code2: createCodeScreen(1),
    term: createTerminalScreen(),
    metrics: createMetricsScreen(),
  };
}

/** Drives the screens from the robot's work rhythm + fires onReady once. */
function Ticker({ screens, brain, onReady, still }) {
  const seen = useRef({ deploys: 0, fired: false });
  useFrame((_, delta) => {
    const dt = still ? 99 : Math.min(delta, 0.1);
    screens.code.update(dt, 0.15 + brain.typing * 0.95);
    screens.code2.update(dt, 0.1 + brain.typing * 0.6);
    screens.term.update(still ? 0.016 : dt, 0.4 + brain.typing * 0.6);
    screens.metrics.update(still ? 0.2 : dt);
    if (brain.deploys !== seen.current.deploys) {
      seen.current.deploys = brain.deploys;
      screens.term.deploy();
    }
    if (!seen.current.fired) {
      seen.current.fired = true;
      onReady?.();
    }
  });
  return null;
}

/** Camera micro-parallax toward the cursor. */
function CameraRig({ pointer, still }) {
  useFrame((state, delta) => {
    if (still) return;
    const p = pointer.current;
    const dt = Math.min(delta, 0.1);
    const cam = state.camera;
    const tx = CAM.x + (p.active ? p.x * 0.28 : 0);
    const ty = CAM.y + (p.active ? p.y * 0.12 : 0);
    cam.position.x = THREE.MathUtils.damp(cam.position.x, tx, 2, dt);
    cam.position.y = THREE.MathUtils.damp(cam.position.y, ty, 2, dt);
    cam.lookAt(LOOK);
  });
  return null;
}

export default function RobotScene({ onReady, still = false }) {
  const wrap = useRef(null);
  const [visible, setVisible] = useState(true);
  const [screens] = useState(createScreens);
  const [brain] = useState(createBrain);
  const pointer = usePointer(wrap);
  const [lite] = useState(() => window.innerWidth < 768);
  const light = useLightTheme();
  const [bloom] = useState(
    () =>
      window.innerWidth >= 1024 && (navigator.hardwareConcurrency || 8) >= 4,
  );

  useEffect(
    () => () => {
      screens.code.dispose();
      screens.code2.dispose();
      screens.term.dispose();
      screens.metrics.dispose();
    },
    [screens],
  );

  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setVisible(e.isIntersecting), {
      threshold: 0,
    });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  return (
    <div
      ref={wrap}
      className="robot-canvas absolute inset-0 pointer-events-none"
    >
      <Canvas
        frameloop={still ? "demand" : visible ? "always" : "never"}
        dpr={[1, lite ? 1.25 : 1.6]}
        camera={{ position: CAM.toArray(), fov: 32 }}
        onCreated={({ camera }) => camera.lookAt(LOOK)}
        gl={{
          antialias: !bloom,
          alpha: true,
          powerPreference: "high-performance",
        }}
      >
        {/* studio key + cool fill + green/teal rims carve the silver */}
        <ambientLight intensity={0.25} />
        <directionalLight
          position={[-2, 3, 3]}
          intensity={2.2}
          color="#ffffff"
        />
        <directionalLight
          position={[2.5, 1, 2.5]}
          intensity={0.6}
          color="#dff3ea"
        />
        <directionalLight
          position={[3, 2.5, -2.5]}
          intensity={2.4}
          color="#2dd4bf"
        />
        <directionalLight
          position={[-3, 2, -2.5]}
          intensity={2.0}
          color="#4ade80"
        />
        <pointLight
          position={[0, 0.95, 0.65]}
          intensity={0.8}
          distance={1.4}
          decay={2}
          color="#4ade80"
        />

        <Room lite={lite} />
        <Robot pointer={pointer} brain={brain} still={still} lite={lite} />
        <ContactShadows
          position={[0, 0.002, 0.1]}
          opacity={light ? 0.45 : 0.6}
          scale={3.4}
          blur={2.6}
          far={1.1}
          resolution={lite ? 256 : 512}
          frames={1}
        />

        {/* wall of holo screens the android works on */}
        {/* real monitor on the desk, right in front of him */}
        <Monitor
          texture={screens.code.texture}
          position={[-0.4, 0.746, 0.42]}
          rotation={[0, 1.2, 0]}
          light={light}
        />
        <HoloPanel
          texture={screens.code2.texture}
          position={[-0.42, 1.6, 0.1]}
          rotation={[0, 0.5, 0.02]}
          size={[0.5, 0.3]}
          pointer={pointer}
          phase={0.7}
          lite={lite}
          light={light}
        />
        <HoloPanel
          texture={screens.term.texture}
          position={[-0.9, 1.38, 0.0]}
          rotation={[0, 0.75, 0]}
          size={[0.42, 0.3]}
          pointer={pointer}
          phase={1.3}
          lite={lite}
          light={light}
        />
        {!lite && (
          <HoloPanel
            texture={screens.metrics.texture}
            position={[-0.9, 0.98, 0.28]}
            rotation={[0, 0.8, 0]}
            size={[0.36, 0.23]}
            pointer={pointer}
            phase={2.6}
            lite={lite}
            light={light}
          />
        )}

        <Ticker
          screens={screens}
          brain={brain}
          onReady={onReady}
          still={still}
        />
        <CameraRig pointer={pointer} still={still} />

        <Environment resolution={lite ? 64 : 256} environmentIntensity={1.5}>
          <Lightformer
            form="rect"
            intensity={3}
            position={[0, 3, 3]}
            scale={[6, 2, 1]}
          />
          <Lightformer
            form="rect"
            intensity={2}
            position={[-3, 1.2, 2]}
            rotation={[0, Math.PI / 3, 0]}
            scale={[1.2, 3, 1]}
          />
          <Lightformer
            form="rect"
            intensity={1.4}
            position={[3, 1.2, 2]}
            rotation={[0, -Math.PI / 3, 0]}
            scale={[1, 3, 1]}
          />
          <Lightformer
            form="rect"
            intensity={1.4}
            position={[0, 0.5, 4]}
            scale={[3, 1, 1]}
          />
          <Lightformer
            form="rect"
            intensity={0.8}
            position={[0, -2, 1]}
            rotation={[Math.PI / 2, 0, 0]}
            scale={[6, 4, 1]}
          />
          <Lightformer
            form="rect"
            intensity={3}
            color="#4ade80"
            position={[-4, 1.5, -2]}
            rotation={[0, Math.PI / 2, 0]}
            scale={[3, 0.5, 1]}
          />
          <Lightformer
            form="rect"
            intensity={2.6}
            color="#2dd4bf"
            position={[4, 2, -2]}
            rotation={[0, -Math.PI / 2, 0]}
            scale={[3, 0.5, 1]}
          />
        </Environment>

        {bloom && !still && !localStorage.getItem("noBloom") && (
          <EffectComposer multisampling={4}>
            <Bloom
              mipmapBlur
              luminanceThreshold={1.15}
              luminanceSmoothing={0.1}
              intensity={0.7}
              radius={0.6}
            />
          </EffectComposer>
        )}
      </Canvas>
    </div>
  );
}
