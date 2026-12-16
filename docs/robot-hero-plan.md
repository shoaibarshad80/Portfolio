# Plan: 3D Developer Robot in the Hero (v2, improved)

## 0. Decisions to make first
| Question | Recommendation |
|---|---|
| Model source | **Build the robot in code** (React Three Fiber primitives + physical materials). No asset licence risk, ~30 KB code instead of a 5–20 MB GLB, every part animatable. Option B: a licensed rigged GLB you download yourself (CC0/CC-BY, e.g. Poly Pizza, Quaternius, Sketchfab "downloadable") placed at `public/models/robot.glb`. The loader supports both. |
| Colors | Brief says navy + electric blue, but the site is now **green**. Keep green: white/silver robot, **green eyes + LEDs**, teal screen glow. Switching to blue is a token swap later. |
| Replace or combine | The robot **replaces** the particle cloud in the hero. ParticleMorph stays in the repo for another section or as the reduced-motion/low-power fallback. |
| Buttons | Brief wants "View Projects" + "Contact Me". Today: "View my work" + "Download CV". → **View projects · Contact me** + CV as a small link. |

## 1. Inspect (done)
- Vite + React 19, react-router, Tailwind (CSS-var tokens), framer-motion, lenis, three + R3F + drei already installed. **No new dependencies needed.**
- Hero: `src/components/Hero.jsx` (copy left, lazy 3D right), 3D in `src/components/three/`.
- Theme tokens: `src/index.css` (dark + `[data-theme="light"]`), `tailwind.config.js`.

## 2. File layout
```
src/components/three/robot/
  RobotScene.jsx      Canvas, lights, camera, env, fallback logic (lazy entry)
  Robot.jsx           body parts + animation state machine
  Desk.jsx            desk, monitor, keyboard, mouse, LED strip
  CodeScreen.js       CanvasTexture: scrolling, syntax-coloured code
  useRobotBrain.js    idle / typing / look / react states, blink timer
  materials.js        shared materials (white shell, silver, emissive)
  GLBRobot.jsx        optional: loads public/models/robot.glb if present
```
Hero only imports `RobotScene` (lazy). No 3D logic in Hero.

## 3. Robot design (code-built)
- **Head:** rounded capsule shell, dark glass visor, 2 eye pills (emissive green), small antenna with light.
- **Body:** rounded torso, chest light panel, neck joint, shoulder spheres.
- **Arms:** upper arm + forearm + 3-finger hand per side (pivot groups, so they can move).
- **Desk set:** desk with wood/metal top, curved monitor on stand, low keyboard with key grid, mouse, LED strip under desk.
- **Materials:** `MeshPhysicalMaterial` with clearcoat (white shell), metal 0.9 / roughness 0.25 (silver joints), emissive eyes/LEDs.
- **Lighting:** 1 key light (soft shadow), rim light (teal), screen as light source (glow on the robot face), `Environment` with 3 Lightformers. `ContactShadows` under the desk (no real-time shadow maps on mobile).

## 4. Animation system (state machine)
| State | When | Motion |
|---|---|---|
| `typing` (default) | idle | fingers tap in a random rhythm, head tilts toward the monitor, small shoulder sway |
| `breathing` | always, layered | torso scale ±1.5 %, 0.25 Hz |
| `blink` | every 2.5–6 s, random | eyes scale Y to 0.1 for 120 ms |
| `look` | cursor over hero | head + eyes follow the cursor (clamped ±35° yaw, ±15° pitch) |
| `react` | cursor near the robot | stops typing, turns head, eyes widen, small wave, then back |
| `return` | 1.5 s without the pointer | eases back to `typing` |
- All motion uses `THREE.MathUtils.damp`: never snaps, never faster than ~3 rad/s.
- One `useFrame` per part, values in refs: **zero React re-renders per frame**.

## 5. Hero layout
- Desktop (≥1024): grid 1fr / 1.1fr. Text left, robot right at ~620 px, slightly bigger than the column (overflow visible, never under text: pointer-events none on canvas edge).
- Floating tech chips (3–4 glass pills: React, Node, SQL, Java) orbit gently around the monitor. HTML, not 3D, for crisp text.
- Soft green radial glow + grid behind (already there).
- Tablet (768–1023): stacked, robot 420 px above the text.
- Mobile (<768): robot 300 px, no shadows, lower DPR, no chips, tap = wave.

## 6. Performance
- Lazy `import()` after the preloader; skeleton (glowing silhouette) while loading.
- `frameloop="demand"`-style pause when hero is off-screen (IntersectionObserver) or the tab is hidden.
- DPR cap 1.5 desktop / 1.25 mobile; `ContactShadows` baked once (`frames={1}`).
- Code-screen texture updates 8×/s, not every frame.
- Error boundary → static robot image (`public/robot-poster.webp`) or the CSS orb.
- `prefers-reduced-motion`: robot static pose, no follow, no blink loop.
- Budget: 3D chunk < 300 KB gzip (three is already loaded), 60 fps on a mid laptop, no layout shift.

## 7. Tests (definition of done)
1. `npm run build` + `eslint` clean.
2. Robot loads, skeleton then fade-in, no console errors.
3. Each state seen: typing, blink, look-at-cursor, react, return.
4. 375 / 768 / 1024 / 1440 widths: no horizontal scroll, text + buttons visible.
5. Light + dark theme.
6. Reduced motion and WebGL-off fallback.
7. All routes and the navbar still work.

## 8. Order of work
1. Robot + desk geometry, static pose, materials, lighting.
2. Animation brain (typing, breathing, blink).
3. Cursor follow + react state.
4. Code screen texture.
5. Hero integration + floating chips + responsive sizes.
6. Fallbacks, reduced motion, perf pass.
7. Test checklist, fix, screenshot review.
