import * as THREE from "three";

/* Canvas textures for the terminal + metrics holo panels.
   Each redraws on a throttle (≤ 12×/s), never every frame. */

function makeCanvas(w, h, scale = 1.5) {
  const canvas = document.createElement("canvas");
  canvas.width = w * scale;
  canvas.height = h * scale;
  const ctx = canvas.getContext("2d");
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  const begin = () => {
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    ctx.clearRect(0, 0, w, h);
  };
  return { ctx, texture, begin };
}

const MONO = '"JetBrains Mono", monospace';

function header(ctx, w, title, right) {
  ctx.fillStyle = "rgba(20, 48, 32, 0.55)";
  ctx.fillRect(0, 0, w, 30);
  ctx.font = `600 13px ${MONO}`;
  ctx.fillStyle = "#86efac";
  ctx.fillText(title, 14, 20);
  if (right) {
    ctx.fillStyle = "#4ade80";
    ctx.beginPath();
    ctx.arc(w - 18, 15, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#5b7a69";
    ctx.textAlign = "right";
    ctx.fillText(right, w - 30, 20);
    ctx.textAlign = "left";
  }
}

/* ── Terminal ────────────────────────────────────────────────────────────── */
const SCRIPT = [
  { cmd: "npm run test", out: ["✓ auth.spec.js (12)", "✓ projects.spec.js (21)", "Tests  46 passed"] },
  { cmd: "npm run build", out: ["vite v7 building for production…", "✓ 412 modules transformed", "✓ built in 1.97s"] },
  { cmd: "git commit -m \"feat: realtime api\"", out: ["[main 8f3c2a1] 4 files changed"] },
  { cmd: "node server.js", out: ["▲ api listening on :8080", "● db connected (pg)"] },
];
const DEPLOY = { cmd: "git push origin main", out: ["→ deploying to production…", "✓ live · 0 errors · 2.1s"], hot: true };

export function createTerminalScreen() {
  const W = 520;
  const H = 330;
  const { ctx, texture, begin } = makeCanvas(W, H);
  const lines = [];
  let job = 0;
  let current = SCRIPT[0];
  let typed = 0;
  let outShown = 0;
  let wait = 0;
  let acc = 0;
  let since = 1;
  let dirty = true;
  const queue = [];

  function startNext() {
    current = queue.length ? queue.shift() : SCRIPT[++job % SCRIPT.length];
    typed = 0;
    outShown = 0;
    wait = 0;
  }

  function draw(blinkOn) {
    begin();
    header(ctx, W, "zsh — ~/portfolio", "prod");
    ctx.font = `14px ${MONO}`;
    const view = [...lines];
    view.push({ text: current.cmd.slice(0, typed), prompt: true, active: true });
    for (let i = 0; i < outShown; i++) view.push({ text: current.out[i], hot: current.hot });
    const visible = view.slice(-13);
    visible.forEach((l, i) => {
      const y = 54 + i * 21;
      let x = 14;
      if (l.prompt) {
        ctx.fillStyle = "#4ade80";
        ctx.fillText("❯", x, y);
        x += 18;
        ctx.fillStyle = "#e6f2ea";
      } else {
        ctx.fillStyle = l.text.startsWith("✓") ? (l.hot ? "#bef264" : "#4ade80") : l.text.startsWith("→") ? "#5eead4" : "#8fa69a";
      }
      ctx.fillText(l.text, x, y);
      if (l.active && blinkOn) {
        ctx.fillStyle = "#4ade80";
        ctx.fillRect(x + ctx.measureText(l.text).width + 3, y - 13, 8, 16);
      }
    });
    texture.needsUpdate = true;
  }

  return {
    texture,
    /** queue a deploy (click on the robot) */
    deploy() {
      if (!queue.length) queue.push(DEPLOY);
    },
    update(dt, speed = 1) {
      acc += dt;
      since += dt;
      if (typed < current.cmd.length) {
        typed = Math.min(current.cmd.length, typed + dt * 24 * speed);
        dirty = true;
      } else if (outShown < current.out.length) {
        wait += dt;
        if (wait > 0.28) {
          wait = 0;
          outShown++;
          dirty = true;
        }
      } else {
        wait += dt;
        if (wait > 1.1 || queue.length) {
          lines.push({ text: current.cmd, prompt: true });
          current.out.forEach((o) => lines.push({ text: o, hot: current.hot }));
          while (lines.length > 30) lines.shift();
          startNext();
        }
      }
      typed = Math.floor(typed * 10) / 10;
      if ((dirty || since > 0.5) && acc > 1 / 12) {
        acc = 0;
        if (since > 0.5) since = 0;
        dirty = false;
        draw(Math.floor(performance.now() / 500) % 2 === 0);
      }
    },
    dispose() {
      texture.dispose();
    },
  };
}

/* ── Metrics ─────────────────────────────────────────────────────────────── */
export function createMetricsScreen() {
  const W = 360;
  const H = 230;
  const { ctx, texture, begin } = makeCanvas(W, H);
  const spark = Array.from({ length: 36 }, (_, i) => 0.4 + 0.3 * Math.sin(i * 0.7) + 0.15 * Math.sin(i * 2.3));
  let acc = 1;
  let t = 0;
  let commits = 1284;

  function draw() {
    begin();
    header(ctx, W, "SYSTEM", "online");
    // CPU bars
    ctx.font = `11px ${MONO}`;
    ctx.fillStyle = "#5b7a69";
    ctx.fillText("CPU", 14, 50);
    for (let i = 0; i < 12; i++) {
      const v = 0.35 + 0.45 * Math.abs(Math.sin(t * (1.3 + i * 0.37) + i));
      const h = v * 44;
      ctx.fillStyle = v > 0.7 ? "#bef264" : "#22c55e";
      ctx.fillRect(14 + i * 14, 102 - h, 9, h);
    }
    // stats
    ctx.font = `600 22px ${MONO}`;
    ctx.fillStyle = "#e6f2ea";
    ctx.fillText(commits.toLocaleString("en-US"), 200, 70);
    ctx.font = `11px ${MONO}`;
    ctx.fillStyle = "#5b7a69";
    ctx.fillText("COMMITS", 200, 88);
    ctx.fillStyle = "#4ade80";
    ctx.fillText("● BUILD PASSING", 200, 106);
    // sparkline
    ctx.fillStyle = "#5b7a69";
    ctx.fillText("ACTIVITY", 14, 134);
    ctx.strokeStyle = "#4ade80";
    ctx.lineWidth = 2;
    ctx.beginPath();
    spark.forEach((v, i) => {
      const x = 14 + i * 9.4;
      const y = 214 - v * 64;
      if (i) ctx.lineTo(x, y);
      else ctx.moveTo(x, y);
    });
    ctx.stroke();
    const g = ctx.createLinearGradient(0, 150, 0, 214);
    g.addColorStop(0, "rgba(74, 222, 128, 0.28)");
    g.addColorStop(1, "rgba(74, 222, 128, 0)");
    ctx.lineTo(14 + 35 * 9.4, 214);
    ctx.lineTo(14, 214);
    ctx.fillStyle = g;
    ctx.fill();
    texture.needsUpdate = true;
  }

  return {
    texture,
    update(dt) {
      t += dt;
      acc += dt;
      if (acc < 1 / 8) return;
      acc = 0;
      if (Math.sin(t * 0.9) > 0.995) commits++;
      spark.shift();
      spark.push(Math.max(0.08, Math.min(0.95, spark[spark.length - 1] + (Math.sin(t * 3.1) + Math.sin(t * 7.3)) * 0.12)));
      draw();
    },
    dispose() {
      texture.dispose();
    },
  };
}
