# Robot v2 — "dangerous + professional" upgrade plan

## 1. Look: from cute to elite android
| Now | v2 |
|---|---|
| Round white toy head | **Angular armored head**: chamfered/faceted shell, narrow **slit visor** with one sweeping eye-bar |
| Glossy white body | **Gunmetal + carbon-black armor**, white only as accent panels, sharp edges |
| Even proportions | **Broad shoulders, tapered waist**, shoulder armor plates, forward-leaning focused posture |
| Plain joints | Segmented neck with **cables**, forearm **hydraulic pistons**, 5 thin 2-joint fingers |
| Few lights | **Glowing seams** (panel lines), chest **power core** pulsing with keystrokes |
- Materials: anisotropic brushed metal, procedural carbon-fiber texture, clearcoat edges.
- Lighting: hard rim light (teal), low key light, light haze/fog behind → cinematic silhouette.
- Eye color: acid green (theme). Option: **red danger mode** (one token).

## 2. Always busy coding
- Typing **never stops**: cursor only steals head + eyes, hands keep typing.
- Real rhythm: bursts, short pauses, **Enter**, scroll, reach for the mouse, then back.
- **Keys light up** when pressed (instanced key colors), chest core + screen flicker in sync.
- Remove the wave (too cute). Click reaction = quick eye flash + "git push ✓" on screen, keeps typing.

## 3. Screens: replace the side monitor with a holographic setup
Problem now: monitor sits beside the robot, half facing away, small text.
- **Curved arc of 3 floating holo panels** between the robot and the viewer, glass-like and see-through, text faces the camera:
  - Left, big: **code editor** typing live.
  - Right: **terminal** (`npm run build` → ✓ built, tests passing).
  - Top: **metrics** (commits graph, CPU bars).
- Robot sits behind/inside the arc, face visible in the gap — reads like a command center.
- Holo **keyboard projected** on the desk (glowing grid) + a slim physical keyboard.
- Panels: scanline shader, soft edge glow, slight flicker, gentle float.

## 4. Modern cursor interaction
- **Predator tracking**: head follows with a small delay + overshoot, visor eye-bar slides to the cursor.
- **Lock-on HUD** (HTML/CSS, desktop): thin corner brackets + coordinates follow the cursor in the hero; tighten into a lock when over the robot.
- Holo panels **tilt toward the cursor** (parallax) and **glitch/ripple** when the cursor passes them.
- Camera micro-parallax; on scroll the camera dollies back and the scene dims.
- Optional premium glow: **bloom** post-processing (`@react-three/postprocessing`, ~45 KB gzip), desktop only.

## 5. Performance guard
- Same lazy loading, off-screen pause, reduced-motion still pose, error fallback.
- Holo panel textures update ≤ 12×/s; no bloom / fog / shadows on mobile.
- Budget: 3D chunk ≤ 320 KB gzip (with bloom), 60 fps on a mid laptop.

## 6. Order of work
1. New armored robot model + materials + posture.
2. Holo panel arc (code, terminal, metrics) + holo keyboard; remove side monitor.
3. Nonstop typing brain + key lights + click reaction.
4. Cursor: predator tracking, lock-on HUD, panel tilt/glitch.
5. Lighting/haze + optional bloom.
6. Test: states, 375/768/1024/1440, both themes, console, fps.

## Decisions (defaults if no answer)
- Eye color: **green** (alt: red danger mode).
- Bloom dependency: **yes, desktop only**.
- Physical monitor: **removed** (holo panels instead).
