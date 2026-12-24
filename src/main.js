import { createResponsiveCanvas } from "./canvas.js";
import { computeWaterFlow } from "./flow.js";
import { createGameLoop } from "./gameLoop.js";
import {
  LEVEL_GRIDS,
  computeGridLayout,
  createTileGrid,
  pointerEventToGrid,
} from "./grid.js";
import {
  PIPE_TYPE,
  createPipe,
  rotatePipe,
  updatePipeRotation,
  updatePipeWater,
} from "./pipe.js";
import {
  drawLevelCompleteOverlay,
  drawTimeUpOverlay,
  renderBoard,
} from "./renderer.js";
import { calculateLevelScore, formatTimer } from "./scoring.js";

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
  flow: null,
  moves: 0,
  levelElapsed: 0,
  timeLimit: 60,
  timeRemaining: 60,
  levelComplete: false,
  levelFailed: false,
  completeTime: 0,
  totalScore: 0,
  lastScore: null,
};

function updateFlow() {
  if (!state.grid) {
    state.flow = null;
    return;
  }

  const wasFilled = new Set();
  state.grid.forEach((pipe, col, row) => {
    if (pipe && pipe.filled) {
      wasFilled.add(`${col},${row}`);
    }
  });

  state.flow = computeWaterFlow(state.grid);

  // Apply a short cascading delay only to newly filled tiles so water waves outward
  for (const item of state.flow.filledCells) {
    const key = `${item.col},${item.row}`;
    if (!wasFilled.has(key)) {
      const pipe = state.grid.get(item.col, item.row);
      if (pipe) {
        pipe.flowDelay = Math.min(0.45, item.distance * 0.055);
      }
    }
  }

  // Trigger level-complete state as soon as BFS reaches all required drains
  if (!state.levelComplete && !state.levelFailed && state.flow.allDrainsFilled) {
    const spec = LEVEL_GRIDS[state.levelIndex];
    state.levelComplete = true;
    state.completeTime = state.levelElapsed;
    state.lastScore = calculateLevelScore({
      remainingTime: state.timeRemaining,
      timeLimit: state.timeLimit,
      moves: state.moves,
      parMoves: spec.parMoves,
      fastBonusWindow: spec.fastBonusWindow,
    });
    state.totalScore += state.lastScore.total;
  }
}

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
  state.moves = 0;
  state.levelElapsed = 0;
  state.timeLimit = spec.timeLimit ?? 60;
  state.timeRemaining = state.timeLimit;
  state.levelComplete = false;
  state.levelFailed = false;
  state.completeTime = 0;
  state.lastScore = null;
  updateGridLayout();
  updateFlow();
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

  if (!state.levelComplete && !state.levelFailed) {
    state.levelElapsed += dt;
    state.timeRemaining = Math.max(0, state.timeRemaining - dt);
    if (state.timeRemaining <= 0) {
      state.levelFailed = true;
    }
  }

  if (state.grid) {
    state.grid.forEach((pipe) => {
      updatePipeRotation(pipe, dt);
      updatePipeWater(pipe, dt);
    });
  }
}

function render(_alpha, dt) {
  const { ctx } = viewport;
  const { width, height, dpr, mode } = viewport.getSize();
  const { layout, grid, hoveredCell, selectedCell, elapsed } = state;

  renderBoard(ctx, width, height, grid, layout, {
    hoveredCell,
    selectedCell,
    elapsed,
  });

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

  const filledCount = state.flow ? state.flow.filledCells.length : 0;
  const drainStatus = state.flow?.allDrainsFilled ? "CONNECTED" : "WAITING";

  ctx.fillStyle = "rgba(230, 237, 243, 0.72)";
  ctx.font = "14px ui-monospace, SFMono-Regular, Menlo, monospace";
  ctx.fillText(
    `Hover: ${hoverText}  |  Water: ${filledCount} tile${
      filledCount === 1 ? "" : "s"
    }  |  Drain: ${drainStatus}`,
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

  // Top-right live timer & score readout
  const timerColor =
    state.timeRemaining <= 10
      ? "#f87171"
      : state.timeRemaining <= 20
        ? "#fbbf24"
        : "#38bdf8";

  ctx.textAlign = "right";
  ctx.textBaseline = "top";
  ctx.fillStyle = timerColor;
  ctx.font = "700 22px ui-monospace, SFMono-Regular, Menlo, monospace";
  ctx.fillText(formatTimer(state.timeRemaining), width - 24, 20);

  ctx.fillStyle = "rgba(230, 237, 243, 0.78)";
  ctx.font = "14px ui-monospace, SFMono-Regular, Menlo, monospace";
  ctx.fillText(
    `Score: ${state.totalScore}  |  Moves: ${state.moves}/${levelSpec.parMoves}`,
    width - 24,
    50
  );

  ctx.textAlign = "left";
  ctx.fillStyle = "rgba(230, 237, 243, 0.5)";
  ctx.fillText(
    "Click/Tap: Rotate pipe  |  1/2: Switch level  |  R: Reset  |  Space: Pause  |  M: Mode",
    24,
    height - 38
  );

  if (state.levelComplete) {
    drawLevelCompleteOverlay(ctx, width, height, {
      level: levelSpec.level,
      moves: state.moves,
      timeSeconds: state.completeTime,
      hasNextLevel: state.levelIndex < LEVEL_GRIDS.length - 1,
      score: state.lastScore,
      totalScore: state.totalScore,
    });
  } else if (state.levelFailed) {
    drawTimeUpOverlay(ctx, width, height, {
      level: levelSpec.level,
      totalScore: state.totalScore,
    });
  }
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
  if (state.levelComplete) {
    loadLevel(state.levelIndex + 1);
    return;
  }
  if (state.levelFailed) {
    loadLevel(state.levelIndex);
    return;
  }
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
  if (pipe && !pipe.locked) {
    rotatePipe(pipe, 1);
    state.moves += 1;
    updateFlow();
  }
});

window.addEventListener("keydown", (event) => {
  if (event.repeat) {
    return;
  }
  if (state.levelComplete && (event.code === "Enter" || event.code === "Space")) {
    event.preventDefault();
    loadLevel(state.levelIndex + 1);
    return;
  }
  if (state.levelFailed && (event.code === "Enter" || event.code === "Space")) {
    event.preventDefault();
    loadLevel(state.levelIndex);
    return;
  }
  if (event.code === "KeyR") {
    loadLevel(state.levelIndex);
  } else if (event.code === "Space") {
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
