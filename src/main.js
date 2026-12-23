import { createResponsiveCanvas } from "./canvas.js";
import { createGameLoop } from "./gameLoop.js";

const canvasEl = document.getElementById("game-canvas");

const viewport = createResponsiveCanvas(canvasEl, {
  mode: "fixed-aspect", // Switch to "fullscreen" for edge-to-edge fill
  width: 1280,
  height: 720,
  maxDpr: 2,
});

const state = {
  elapsed: 0,
  smoothedDt: 1 / 60,
  orbitAngle: 0,
  lastFrameDt: 0,
};

function update(dt) {
  state.elapsed += dt;
  state.lastFrameDt = dt;
  state.smoothedDt = state.smoothedDt * 0.9 + dt * 0.1;
  state.orbitAngle += dt * 1.4;
}

function render(_alpha, dt) {
  const { ctx } = viewport;
  const { width, height, dpr, mode } = viewport.getSize();

  // Clear background
  ctx.fillStyle = "#111722";
  ctx.fillRect(0, 0, width, height);

  // Draw subtle reference grid
  const gridSize = 64;
  ctx.strokeStyle = "rgba(148, 163, 184, 0.08)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = gridSize; x < width; x += gridSize) {
    ctx.moveTo(x, 0);
    ctx.lineTo(x, height);
  }
  for (let y = gridSize; y < height; y += gridSize) {
    ctx.moveTo(0, y);
    ctx.lineTo(width, y);
  }
  ctx.stroke();

  // Draw outer viewport border
  ctx.strokeStyle = "rgba(88, 166, 255, 0.35)";
  ctx.lineWidth = 2;
  ctx.strokeRect(1, 1, width - 2, height - 2);

  // Center indicator demonstrating smooth delta-time motion
  const cx = width * 0.5;
  const cy = height * 0.5;
  const orbitRadius = Math.min(width, height) * 0.18;

  ctx.strokeStyle = "rgba(88, 166, 255, 0.25)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(cx, cy, orbitRadius, 0, Math.PI * 2);
  ctx.stroke();

  const px = cx + Math.cos(state.orbitAngle) * orbitRadius;
  const py = cy + Math.sin(state.orbitAngle) * orbitRadius;
  ctx.fillStyle = "#58a6ff";
  ctx.beginPath();
  ctx.arc(px, py, 10, 0, Math.PI * 2);
  ctx.fill();

  // Minimal diagnostic HUD
  const fps = state.smoothedDt > 0 ? Math.round(1 / state.smoothedDt) : 0;
  const displayDt = (loop.isPaused() ? 0 : dt || state.lastFrameDt) * 1000;

  ctx.fillStyle = "#e6edf3";
  ctx.font = "600 18px system-ui, -apple-system, sans-serif";
  ctx.textBaseline = "top";
  ctx.fillText(loop.isPaused() ? "PAUSED" : "RUNNING", 24, 22);

  ctx.fillStyle = "rgba(230, 237, 243, 0.72)";
  ctx.font = "14px ui-monospace, SFMono-Regular, Menlo, monospace";
  ctx.fillText(`Mode: ${mode}`, 24, 52);
  ctx.fillText(`Logical: ${width} × ${height} (DPR ${dpr.toFixed(2)})`, 24, 72);
  ctx.fillText(`FPS: ${fps}  |  dt: ${displayDt.toFixed(2)} ms`, 24, 92);
  ctx.fillText(`Elapsed: ${state.elapsed.toFixed(2)} s`, 24, 112);

  ctx.fillStyle = "rgba(230, 237, 243, 0.5)";
  ctx.fillText("Space: Pause/Resume  |  M: Toggle Canvas Mode", 24, height - 38);
}

const loop = createGameLoop({
  update,
  render,
  maxDelta: 0.1,
  // fixedStep: 1 / 60, // Uncomment to enable fixed-timestep simulation
});

window.addEventListener("keydown", (event) => {
  if (event.repeat) {
    return;
  }
  if (event.code === "Space") {
    event.preventDefault();
    loop.togglePause();
  } else if (event.code === "KeyM") {
    const nextMode =
      viewport.getSize().mode === "fixed-aspect"
        ? "fullscreen"
        : "fixed-aspect";
    viewport.setMode(nextMode);
  }
});

canvasEl.focus();
loop.start();
