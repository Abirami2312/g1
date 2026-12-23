import { createResponsiveCanvas } from "./canvas.js";
import { createGameLoop } from "./gameLoop.js";
import {
  LEVEL_GRIDS,
  computeGridLayout,
  createTileGrid,
  getCellRect,
  pointerEventToGrid,
} from "./grid.js";

const canvasEl = document.getElementById("game-canvas");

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
  state.grid = createTileGrid(spec.cols, spec.rows, () => ({
    toggled: false,
  }));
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

  // Draw tile grid
  if (layout && grid) {
    grid.forEach((cell, col, row) => {
      const rect = getCellRect(layout, col, row);
      const isHovered =
        hoveredCell && hoveredCell.col === col && hoveredCell.row === row;
      const isSelected =
        selectedCell && selectedCell.col === col && selectedCell.row === row;

      ctx.fillStyle = cell.toggled
        ? "rgba(88, 166, 255, 0.28)"
        : "rgba(30, 41, 59, 0.85)";
      ctx.fillRect(rect.x, rect.y, rect.width, rect.height);

      if (isHovered) {
        ctx.fillStyle = "rgba(88, 166, 255, 0.14)";
        ctx.fillRect(rect.x, rect.y, rect.width, rect.height);
      }

      ctx.strokeStyle = isSelected
        ? "#79c0ff"
        : isHovered
          ? "rgba(121, 192, 255, 0.8)"
          : "rgba(148, 163, 184, 0.28)";
      ctx.lineWidth = isSelected || isHovered ? 2.5 : 1.5;
      ctx.strokeRect(rect.x, rect.y, rect.width, rect.height);

      // Subtle logical coordinate label inside each cell
      ctx.fillStyle = "rgba(230, 237, 243, 0.4)";
      ctx.font = "12px ui-monospace, SFMono-Regular, Menlo, monospace";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(`${col},${row}`, rect.cx, rect.cy);
    });
  }

  // Minimal diagnostic HUD
  const fps = state.smoothedDt > 0 ? Math.round(1 / state.smoothedDt) : 0;
  const displayDt = (loop.isPaused() ? 0 : dt || state.lastFrameDt) * 1000;
  const levelSpec = LEVEL_GRIDS[state.levelIndex];
  const hoverText = hoveredCell
    ? `(${hoveredCell.col}, ${hoveredCell.row})`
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
  ctx.fillText(
    `Cell: ${layout ? `${layout.cellSize}px` : "-"} (gap ${
      layout ? `${layout.gap}px` : "-"
    })  |  Hover: ${hoverText}`,
    24,
    52
  );
  ctx.fillText(
    `Mode: ${mode}  |  ${width}×${height} (DPR ${dpr.toFixed(
      2
    )})  |  FPS: ${fps}  |  dt: ${displayDt.toFixed(2)} ms`,
    24,
    72
  );

  ctx.fillStyle = "rgba(230, 237, 243, 0.5)";
  ctx.fillText(
    "Click/Tap: Toggle tile  |  1/2: Switch level  |  Space: Pause  |  M: Canvas Mode",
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
  const tile = state.grid.get(hit.col, hit.row);
  if (tile) {
    tile.toggled = !tile.toggled;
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
