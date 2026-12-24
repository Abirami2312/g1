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
  drawStartOverlay,
  drawTimeUpOverlay,
  drawVictoryOverlay,
  renderBoard,
} from "./renderer.js";
import { calculateLevelScore, formatTimer } from "./scoring.js";
import { GAME_STATE, createStateMachine } from "./stateMachine.js";

const canvasEl = document.getElementById("game-canvas");
const hudLevelEl = document.getElementById("hud-level");
const hudScoreEl = document.getElementById("hud-score");
const hudTimerEl = document.getElementById("hud-timer");
const hudRestartEl = document.getElementById("hud-restart");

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
  totalMoves: 0,
  levelElapsed: 0,
  timeLimit: 60,
  timeRemaining: 60,
  completeTime: 0,
  totalScore: 0,
  lastScore: null,
};

let lastHudSecond = -1;
let lastHudScore = -1;
let lastHudLevel = -1;

const fsm = createStateMachine(GAME_STATE.START, () => {
  syncHud(true);
});

function syncHud(force = false) {
  const levelSpec = LEVEL_GRIDS[state.levelIndex];
  const displaySecond = Math.max(0, Math.ceil(state.timeRemaining));

  if (force || lastHudLevel !== levelSpec.level) {
    lastHudLevel = levelSpec.level;
    hudLevelEl.textContent = String(levelSpec.level);
  }

  if (force || lastHudScore !== state.totalScore) {
    lastHudScore = state.totalScore;
    hudScoreEl.textContent = String(state.totalScore);
  }

  if (force || lastHudSecond !== displaySecond) {
    lastHudSecond = displaySecond;
    hudTimerEl.textContent = formatTimer(state.timeRemaining);
    hudTimerEl.classList.toggle("is-danger", displaySecond <= 10);
    hudTimerEl.classList.toggle(
      "is-warning",
      displaySecond > 10 && displaySecond <= 20
    );
  }
}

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

  // Trigger LEVEL_COMPLETE or VICTORY as soon as BFS reaches all required drains
  if (fsm.is(GAME_STATE.PLAYING) && state.flow.allDrainsFilled) {
    const spec = LEVEL_GRIDS[state.levelIndex];
    state.completeTime = state.levelElapsed;
    state.lastScore = calculateLevelScore({
      remainingTime: state.timeRemaining,
      timeLimit: state.timeLimit,
      moves: state.moves,
      parMoves: spec.parMoves,
      fastBonusWindow: spec.fastBonusWindow,
    });
    state.totalScore += state.lastScore.total;

    const hasNextLevel = state.levelIndex < LEVEL_GRIDS.length - 1;
    fsm.transition(hasNextLevel ? GAME_STATE.LEVEL_COMPLETE : GAME_STATE.VICTORY);
  }
}

function loadLevel(index, { nextState = GAME_STATE.PLAYING } = {}) {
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
  state.completeTime = 0;
  state.lastScore = null;
  updateGridLayout();
  fsm.reset(nextState);
  updateFlow();
  syncHud(true);
}

function restartGame() {
  state.totalScore = 0;
  state.totalMoves = 0;
  loadLevel(0, { nextState: GAME_STATE.PLAYING });
}

function restartCurrentLevel() {
  if (fsm.is(GAME_STATE.VICTORY)) {
    restartGame();
    return;
  }
  loadLevel(state.levelIndex, { nextState: GAME_STATE.PLAYING });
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

loadLevel(0, { nextState: GAME_STATE.START });

function update(dt) {
  state.elapsed += dt;
  state.lastFrameDt = dt;
  state.smoothedDt = state.smoothedDt * 0.9 + dt * 0.1;

  if (fsm.is(GAME_STATE.PLAYING)) {
    state.levelElapsed += dt;
    state.timeRemaining = Math.max(0, state.timeRemaining - dt);
    syncHud();
    if (state.timeRemaining <= 0) {
      fsm.transition(GAME_STATE.GAME_OVER);
    }
  }

  if (state.grid) {
    state.grid.forEach((pipe) => {
      updatePipeRotation(pipe, dt);
      updatePipeWater(pipe, dt);
    });
  }
}

function render() {
  const { ctx } = viewport;
  const { width, height } = viewport.getSize();
  const { layout, grid, hoveredCell, selectedCell, elapsed } = state;
  const levelSpec = LEVEL_GRIDS[state.levelIndex];
  const currentState = fsm.getState();

  renderBoard(ctx, width, height, grid, layout, {
    hoveredCell: currentState === GAME_STATE.PLAYING ? hoveredCell : null,
    selectedCell: currentState === GAME_STATE.PLAYING ? selectedCell : null,
    elapsed,
  });

  // Compact bottom hint bar
  const filledCount = state.flow ? state.flow.filledCells.length : 0;
  ctx.textAlign = "center";
  ctx.textBaseline = "bottom";
  ctx.fillStyle = "rgba(230, 237, 243, 0.52)";
  ctx.font = "13px ui-monospace, SFMono-Regular, Menlo, monospace";
  ctx.fillText(
    `Moves: ${state.moves}/${levelSpec.parMoves}  •  Water: ${filledCount} tile${
      filledCount === 1 ? "" : "s"
    }  •  Click/Tap: Rotate  •  R: Restart  •  M: Mode`,
    width * 0.5,
    height - 16
  );

  if (currentState === GAME_STATE.START) {
    drawStartOverlay(ctx, width, height, levelSpec);
  } else if (currentState === GAME_STATE.LEVEL_COMPLETE) {
    drawLevelCompleteOverlay(ctx, width, height, {
      level: levelSpec.level,
      moves: state.moves,
      timeSeconds: state.completeTime,
      hasNextLevel: state.levelIndex < LEVEL_GRIDS.length - 1,
      score: state.lastScore,
      totalScore: state.totalScore,
    });
  } else if (currentState === GAME_STATE.GAME_OVER) {
    drawTimeUpOverlay(ctx, width, height, {
      level: levelSpec.level,
      totalScore: state.totalScore,
    });
  } else if (currentState === GAME_STATE.VICTORY) {
    drawVictoryOverlay(ctx, width, height, {
      totalScore: state.totalScore,
      totalMoves: state.totalMoves,
      levelsCleared: LEVEL_GRIDS.length,
    });
  }
}

const loop = createGameLoop({
  update,
  render,
  maxDelta: 0.1,
});

function handlePrimaryAction() {
  const currentState = fsm.getState();
  if (currentState === GAME_STATE.START) {
    fsm.transition(GAME_STATE.PLAYING);
  } else if (currentState === GAME_STATE.LEVEL_COMPLETE) {
    loadLevel(state.levelIndex + 1, { nextState: GAME_STATE.PLAYING });
  } else if (currentState === GAME_STATE.GAME_OVER) {
    loadLevel(state.levelIndex, { nextState: GAME_STATE.PLAYING });
  } else if (currentState === GAME_STATE.VICTORY) {
    restartGame();
  }
}

hudRestartEl.addEventListener("click", () => {
  restartCurrentLevel();
  canvasEl.focus();
});

// Unified mouse/touch pointer-to-grid input
canvasEl.addEventListener("pointermove", (event) => {
  if (!state.layout || !fsm.is(GAME_STATE.PLAYING)) {
    state.hoveredCell = null;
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
  if (!fsm.is(GAME_STATE.PLAYING)) {
    handlePrimaryAction();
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
    state.totalMoves += 1;
    updateFlow();
  }
});

window.addEventListener("keydown", (event) => {
  if (event.repeat) {
    return;
  }
  if (
    !fsm.is(GAME_STATE.PLAYING) &&
    (event.code === "Enter" || event.code === "Space")
  ) {
    event.preventDefault();
    handlePrimaryAction();
    return;
  }
  if (event.code === "KeyR") {
    restartCurrentLevel();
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
    loadLevel(0, { nextState: GAME_STATE.PLAYING });
  } else if (event.code === "Digit2") {
    loadLevel(1, { nextState: GAME_STATE.PLAYING });
  }
});

canvasEl.focus();
loop.start();
