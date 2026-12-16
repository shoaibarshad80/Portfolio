# Robot v3: match the cyberpunk coder reference

## 1. Robot look (same as the image)
- Slim silver-blue android: smooth egg head, face mask, **big glowing round eyes**, **ring "ear" disc**.
- Exposed **cable neck**, sculpted chest plates with panel lines, **glowing rings on every joint** (shoulder, elbow, wrist, knee).
- Segmented fingers (3 joints each), forearm light strips, chrome + brushed metal materials.
- Seated in a **mesh gaming chair**, legs visible, 3/4 side view facing the screens.

## 2. Scene (cyberpunk desk)
- Dark desk, **glowing glass holo keyboard**, mouse on pad, circuit board + cables on desk.
- **5 floating code screens** (left arc), real code typing on them, scan lines, soft glow.
- Optional background: window with neon city, server rack, hanging cables, floor cables.
- Lighting: neon rim lights, light haze, bloom glow, reflections on the metal.

## 3. Animation
| State | What happens |
|---|---|
| **Typing (default)** | Both hands type nonstop, keys light up, code types on screens, head reads screens, breathing, blinks |
| **Cursor enters hero** | Head + eyes follow the cursor (spring, a slight overshoot) |
| **Cursor on robot** | Hands **leave the keyboard**, chair turns toward you, robot looks at you and **waves**, eyes + rings flare |
| **Cursor leaves** | Waves once more, turns back, hands return, resumes typing |
| **Click** | Eye flash, terminal shows `git push ✓ deployed` |

Ambient: neon flicker, light sweeps across the screens, floating dust particles, ring pulses with keystrokes.

## 4. Quality route (key decision)
- **A. Pro 3D model (GLB)**: closest to the image. Needs a model file (free CC-licensed or bought, about $20–60). I rig the animations on its bones.
- **B. Improved code-built**: no file needed, about 70% of the image's quality.

## 5. Performance
- Lazy load, pause off-screen, phone = lighter version (no city, no bloom), reduced-motion = still pose.
- Budget: ≤ 350 KB JS gzip, plus a model of ≤ 3 MB (Draco-compressed).

## 6. Build order
1. Model + materials → 2. desk scene + screens → 3. typing / wave / look state machine → 4. lights, bloom, particles → 5. background → 6. test (desktop, phone, both themes, fps).
