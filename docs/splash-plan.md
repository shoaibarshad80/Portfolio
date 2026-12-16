# Splash screen plan: mini robot says "Welcome"

Reference: abrarali-se.me (black screen → dot → line → logo tile → site, about 3 s).
Our version: the same calm build-up, plus a small 2D robot that greets the visitor.

## Choices (from the user)
- Character: a flat 2D SVG version of the hero robot (loads instantly).
- Plays on every page load.

## Timeline (about 3.2 s, skippable)
| Time | What happens |
|------|--------------|
| 0.0 s | Black screen, one green dot pulses in the center |
| 0.4 s | The dot stretches into a vertical light line (like a terminal caret) |
| 0.8 s | The line opens into a glass tile; the mini robot pops up from inside (spring) |
| 1.2 s | The robot's eyes blink on (green glow), ear rings spin, and it waves |
| 1.5 s | "Welcome" types out next to it with a caret; then "to Shoaib's portfolio" fades in below |
| 2.6 s | The robot gives a small nod; a thin progress line under the text fills up |
| 2.9 s | Curtain: the splash scales up and fades / clip-reveals into the hero |
| 3.2 s | `html.is-ready` is set → the hero entrance and the floating buttons play as they do today |

## Build
1. `src/components/Splash.jsx` replaces the current `Preloader.jsx` in `SiteLayout` (same `sa:ready` / `is-ready` contract, so the hero, the floating buttons and the 3D scene keep working).
2. The robot is inline SVG: head, visor eyes, ear rings, body and a waving arm group. All motion is CSS keyframes on transforms and opacity (no extra libraries, no image loading).
3. The 3D hero robot keeps loading in the background while the splash plays, so the hero is ready when the curtain lifts.
4. Skip: a click, tap or any key ends it right away; a "Skip" text button is in the corner.
5. Reduced motion: show a static robot plus "Welcome" for 0.6 s, then fade out.
6. The admin setting `showPreloader` still turns it off.
7. Both themes: dark black splash; light theme gets an off-white splash with a green robot.

## Check
- Desktop, tablet and phone sizes; dark and light themes.
- No layout shift; the hero is ready when the splash ends; no console errors.
- Lint and build pass.
