import { createResponsiveCanvas } from "./canvas.js";
import { createGameLoop } from "./gameLoop.js";
import {
  LEVEL_GRIDS,
  computeGridLayout,
  createTileGrid,
  getCellRect,
  pointerEventToGrid,
} from "./grid.js";
import {
  DIR,
  PIPE_TYPE,
  createPipe,
  getPipePorts,
  hasPort,
  rotatePipe,
} from "./pipe.js";

const canvasEl = document.getElementById("game-canvas");

const DEMO_TYPES = [
  PIPE_TYPE.STRAIGHT,
  PIPE_TYPE.ELBOW,
  PIPE_TYPE.TEE,
  PIPE_TYPE.CROSS,
];

const state = {
  elapsed: 0,
  smoothedDt: 1 / 60,
  lastFrameDt: 0,
  levelIndex: 0,
  grid: null,
  layout: null,
  hoveredCell: null,
  selectedCell: null,
};

function loadLevel(index) {
  state.levelIndex =
    ((index % LEVEL_GRIDS.length) + LEVEL_GRIDS.length) % LEVEL_GRIDS.length;
  const spec = LEVEL_GRIDS[state.levelIndex];
  state.grid = createTileGrid(spec.cols, spec.rows, (col, row) => {
    if (col === 0 && row === 0) {
      return createPipe(PIPE_TYPE.SOURCE, 0, { locked: true, filled: true });
    }
    if (col === spec.cols - 1 && row === spec.rows - 1) {
      return createPipe(PIPE_TYPE.DRAIN, 0, { locked: true });
    }
    const type = DEMO_TYPES[(col + row * spec.cols) % DEMO_TYPES.length];
    const rotation = ((col + row) % 4) * 90;
    return createPipe(type, rotation);
  });
  state.hoveredCell = null;
  state.selectedCell = null;
  updateGridLayout();
}

function updateGridLayout() {
  if (!state.grid) {
    return;
  }
  const { width, height } = viewport.getSize();
  state.layout = computeGridLayout(width, height, state.grid.cols, state.grid.rows);
}

function drawPipe(ctx, rect, pipe) {
  if (!pipe || pipe.type === PIPE_TYPE.EMPTY) {
    return;
  }

  const ports = getPipePorts(pipe);
  const { cx, cy, width } = rect;
  const half = width * 0.5;
  const outerWidth = Math.max(8, width * 0.28);
  const innerWidth = Math.max(4, width * 0.14);

  const drawArms = (strokeStyle, lineWidth) => {
    ctx.strokeStyle = strokeStyle;
    ctx.lineWidth = lineWidth;
    ctx.lineCap = "butt";
    ctx.beginPath();
    if (hasPort(ports, DIR.TOP)) {
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx, cy - half);
    }
    if (hasPort(ports, DIR.RIGHT)) {
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + half, cy);
    }
    if (hasPort(ports, DIR.BOTTOM)) {
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx, cy + half);
    }
    if (hasPort(ports, DIR.LEFT)) {
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx - half, cy);
    }
    ctx.stroke();
  };

  // Outer pipe casing + inner channel
  drawArms(pipe.filled ? "#38bdf8" : "#64748b", outerWidth);
  drawArms(pipe.filled ? "#0ea5e9" : "#1e293b", innerWidth);

  // Center hub
  ctx.fillStyle = pipe.filled ? "#38bdf8" : "#64748b";
  ctx.beginPath();
  ctx.arc(cx, cy, outerWidth * 0.5, 0, Math.PI * 2);
  ctx.fill();

  // Source / Drain node markers
  if (pipe.type === PIPE_TYPE.SOURCE || pipe.type === PIPE_TYPE.DRAIN) {
    ctx.fillStyle = pipe.type === PIPE_TYPE.SOURCE ? "#38bdf8" : "#22c55e";
    ctx.beginPath();
    ctx.arc(cx, cy, width * 0.22, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.fillStyle = pipe.filled ? "#0ea5e9" : "#1e293b";
    ctx.beginPath();
    ctx.arc(cx, cy, innerWidth * 0.5, 0, Math.PI * 2);
    ctx.fill();
  }
}

const viewport = createResponsiveCanvas(canvasEl, {
  mode: "fixed-aspect", // Switch to "fullscreen" for edge-to-edge fill
  width: 1280,
  height: 720,
  maxDpr: 2,
  onResize: updateGridLayout,
});

loadLevel(0);

function update(dt) {
  state.elapsed += dt;
  state.lastFrameDt = dt;
  state.smoothedDt = state.smoothedDt * 0.9 + dt * 0.1;
}

function render(_alpha, dt) {
  const { ctx } = viewport;
  const { width, height, dpr, mode } = viewport.getSize();
  const { layout, grid, hoveredCell, selectedCell } = state;

  // Clear background
  ctx.fillStyle = "#111722";
  ctx.fillRect(0, 0, width, height);

  // Draw outer viewport border
  ctx.strokeStyle = "rgba(88, 166, 255, 0.35)";
  ctx.lineWidth = 2;
  ctx.strokeRect(1, 1, width - 2, height - 2);

  // Draw tile grid and pipes
  if (layout && grid) {
    grid.forEach((pipe, col, row) => {
      const rect = getCellRect(layout, col, row);
      const isHovered =
        hoveredCell && hoveredCell.col === col && hoveredCell.row === row;
      const isSelected =
        selectedCell && selectedCell.col === col && selectedCell.row === row;

      ctx.fillStyle = "rgba(30, 41, 59, 0.85)";
      ctx.fillRect(rect.x, rect.y, rect.width, rect.height);

      drawPipe(ctx, rect, pipe);

      if (isHovered) {
        ctx.fillStyle = "rgba(88, 166, 255, 0.12)";
        ctx.fillRect(rect.x, rect.y, rect.width, rect.height);
      }

      ctx.strokeStyle = isSelected
        ? "#79c0ff"
        : isHovered
          ? "rgba(121, 192, 255, 0.8)"
          : "rgba(148, 163, 184, 0.28)";
      ctx.lineWidth = isSelected || isHovered ? 2.5 : 1.5;
      ctx.strokeRect(rect.x, rect.y, rect.width, rect.height);
    });
  }

  // Minimal diagnostic HUD
  const fps = state.smoothedDt > 0 ? Math.round(1 / state.smoothedDt) : 0;
  const displayDt = (loop.isPaused() ? 0 : dt || state.lastFrameDt) * 1000;
  const levelSpec = LEVEL_GRIDS[state.levelIndex];
  const hoveredPipe =
    hoveredCell && grid ? grid.get(hoveredCell.col, hoveredCell.row) : null;
  const hoverText = hoveredPipe
    ? `(${hoveredCell.col},${hoveredCell.row}) ${hoveredPipe.type} ${hoveredPipe.rotation}°`
    : "none";

  ctx.textAlign = "left";
  ctx.textBaseline = "top";
  ctx.fillStyle = "#e6edf3";
  ctx.font = "600 18px system-ui, -apple-system, sans-serif";
  ctx.fillText(
    `Level ${levelSpec.level} (${levelSpec.cols}×${levelSpec.rows})  •  ${
      loop.isPaused() ? "PAUSED" : "RUNNING"
    }`,
    24,
    22
  );

  ctx.fillStyle = "rgba(230, 237, 243, 0.72)";
  ctx.font = "14px ui-monospace, SFMono-Regular, Menlo, monospace";
  ctx.fillText(`Hover: ${hoverText}`, 24, 52);
  ctx.fillText(
    `Mode: ${mode}  |  ${width}×${height} (DPR ${dpr.toFixed(
      2
    )})  |  FPS: ${fps}  |  dt: ${displayDt.toFixed(2)} ms`,
    24,
    72
  );

  ctx.fillStyle = "rgba(230, 237, 243, 0.5)";
  ctx.fillText(
    "Click/Tap: Rotate pipe  |  1/2: Switch level  |  Space: Pause  |  M: Canvas Mode",
    24,
    height - 38
  );
}

const loop = createGameLoop({
  update,
  render,
  maxDelta: 0.1,
  // fixedStep: 1 / 60, // Uncomment to enable fixed-timestep simulation
});

// Unified mouse/touch pointer-to-grid input
canvasEl.addEventListener("pointermove", (event) => {
  if (!state.layout) {
    return;
  }
  const hit = pointerEventToGrid(
    canvasEl,
    viewport.getSize(),
    state.layout,
    event
  );
  state.hoveredCell = hit ? { col: hit.col, row: hit.row } : null;
});

canvasEl.addEventListener("pointerleave", () => {
  state.hoveredCell = null;
});

canvasEl.addEventListener("pointerdown", (event) => {
  if (!state.layout || !state.grid) {
    return;
  }
  const hit = pointerEventToGrid(
    canvasEl,
    viewport.getSize(),
    state.layout,
    event
  );
  if (!hit) {
    state.selectedCell = null;
    return;
  }
  state.selectedCell = { col: hit.col, row: hit.row };
  const pipe = state.grid.get(hit.col, hit.row);
  if (pipe) {
    rotatePipe(pipe, 1);
  }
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
  } else if (event.code === "Digit1") {
    loadLevel(0);
  } else if (event.code === "Digit2") {
    loadLevel(1);
  }
});

canvasEl.focus();
loop.start();
