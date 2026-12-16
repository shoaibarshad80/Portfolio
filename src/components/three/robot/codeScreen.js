import * as THREE from "three";

/* Live "editor" on the holo panel: code types itself in, syntax-coloured.
   Redraws only when a new character lands (≈20×/s), never every frame. */

const CODE_A = [
  "import { useState } from 'react';",
  "",
  "export function Portfolio() {",
  "  const [projects] = useState(shipped);",
  "  return (",
  "    <Grid>",
  "      {projects.map((p) => (",
  "        <Card key={p.id} {...p} />",
  "      ))}",
  "    </Grid>",
  "  );",
  "}",
  "",
  "const api = express();",
  "api.get('/projects', async (req, res) => {",
  "  const rows = await db.query(SQL);",
  "  res.json(rows);",
  "});",
];
const CODE_B = [
  "import express from 'express';",
  "import { auth } from './middleware';",
  "",
  "const app = express();",
  "app.use(express.json());",
  "",
  "app.post('/api/contact', auth, async (req, res) => {",
  "  const { name, email } = req.body;",
  "  await mail.send({ to: OWNER, name, email });",
  "  res.status(201).json({ ok: true });",
  "});",
  "",
  "app.listen(8080, () => log('ready'));",
];
const FILES = [
  { code: CODE_A, tab: "Portfolio.jsx", other: "server.js", status: "React 19" },
  { code: CODE_B, tab: "server.js", other: "routes.js", status: "Node 22" },
];
const KEYWORDS = /^(import|from|export|function|const|return|async|await)$/;

const W = 768;
const H = 432;
const LINE_H = 25;
const TOP = 56;
const SCALE = 4 / 3;
const VISIBLE = Math.floor((H - TOP - 10) / LINE_H);

function colorFor(tok) {
  if (KEYWORDS.test(tok)) return "#4ade80";
  if (/^['"`]/.test(tok)) return "#5eead4";
  if (/^<\/?[A-Z]/.test(tok)) return "#bef264";
  if (/^[A-Z]/.test(tok)) return "#86efac";
  if (/^[{}()[\];,.=>]+$/.test(tok)) return "#7d8c84";
  return "#d6e2db";
}

export function createCodeScreen(variant = 0) {
  const { code: CODE, tab, other, status } = FILES[variant % FILES.length];
  const TOTAL = CODE.reduce((n, l) => n + l.length + 1, 0);
  const canvas = document.createElement("canvas");
  canvas.width = W * SCALE;
  canvas.height = H * SCALE;
  const ctx = canvas.getContext("2d");
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;

  let typed = 0;
  let acc = 0;
  let hold = 0;
  let drawnAt = -1;

  function draw() {
    ctx.setTransform(SCALE, 0, 0, SCALE, 0, 0);
    ctx.clearRect(0, 0, W, H);
    // window chrome (translucent — it floats as a hologram)
    ctx.fillStyle = "rgba(20, 48, 32, 0.55)";
    ctx.fillRect(0, 0, W, 40);
    ["#f87171", "#facc15", "#4ade80"].forEach((c, i) => {
      ctx.fillStyle = c;
      ctx.beginPath();
      ctx.arc(22 + i * 20, 20, 6, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.fillStyle = "rgba(74, 222, 128, 0.14)";
    ctx.fillRect(90, 8, 150, 32);
    ctx.font = '15px "JetBrains Mono", monospace';
    ctx.fillStyle = "#a7f3d0";
    ctx.fillText(tab, 104, 29);
    ctx.fillStyle = "#5b6b63";
    ctx.fillText(other, 262, 29);

    // which lines are typed so far
    let left = typed;
    const lines = [];
    for (const l of CODE) {
      if (left <= 0) break;
      lines.push(l.slice(0, Math.min(l.length, left)));
      left -= l.length + 1;
    }
    const start = Math.max(0, lines.length - VISIBLE);
    ctx.font = '17px "JetBrains Mono", monospace';
    lines.slice(start).forEach((line, i) => {
      const y = TOP + i * LINE_H + 14;
      ctx.fillStyle = "#4b6457";
      ctx.fillText(String(start + i + 1).padStart(2, " "), 16, y);
      let x = 58;
      for (const tok of line.split(/(\s+|[{}()[\];,.]|'[^']*'?)/).filter(Boolean)) {
        ctx.fillStyle = colorFor(tok);
        ctx.fillText(tok, x, y);
        x += ctx.measureText(tok).width;
      }
      if (start + i === lines.length - 1) {
        ctx.fillStyle = "#4ade80";
        ctx.fillRect(x + 2, y - 15, 9, 19);
      }
    });
    // status bar
    ctx.fillStyle = "rgba(34, 197, 94, 0.18)";
    ctx.fillRect(0, H - 22, W, 22);
    ctx.font = '13px "JetBrains Mono", monospace';
    ctx.fillStyle = "#86efac";
    ctx.fillText("● main   " + status + "   Ln " + Math.max(1, lines.length), 14, H - 7);
    texture.needsUpdate = true;
  }

  return {
    texture,
    /** speed 0..1 — the robot's typing intensity */
    update(dt, speed = 1) {
      if (typed >= TOTAL) {
        hold += dt;
        if (hold > 2.4) {
          typed = 0;
          hold = 0;
        }
      } else {
        acc += dt * speed;
        while (acc > 0.05) {
          acc -= 0.05;
          typed += 1;
        }
      }
      if (typed !== drawnAt) {
        drawnAt = typed;
        draw();
      }
    },
    dispose() {
      texture.dispose();
    },
  };
}
