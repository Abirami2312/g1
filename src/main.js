import { createSoundEffects } from "./audio.js";
import { createResponsiveCanvas } from "./canvas.js";
import { computeWaterFlow } from "./flow.js";
import { createGameLoop } from "./gameLoop.js";
import {
  computeGridLayout,
  pointerEventToGrid,
} from "./grid.js";
import { LEVELS } from "./levels.js";
import {
  rotatePipe,
  triggerPipePop,
  triggerPipeShake,
  updatePipePop,
  updatePipeRotation,
  updatePipeShake,
  updatePipeWater,
} from "./pipe.js";
import {
  drawLevelCompleteOverlay,
  drawLevelOneGuidance,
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
const hudMovesWrapEl = document.getElementById("hud-moves-wrap");
const hudMovesEl = document.getElementById("hud-moves");
const hudTimerEl = document.getElementById("hud-timer");
const hudRestartEl = document.getElementById("hud-restart");
const sfx = createSoundEffects();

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
  moveLimit: null,
  movesRemaining: null,
  gameOverReason: null,
  levelElapsed: 0,
  timeLimit: 60,
  timeRemaining: 60,
  completeTime: 0,
  totalScore: 0,
  lastScore: null,
  levelScores: [],
};

let lastHudSecond = -1;
let lastHudScore = -1;
let lastHudLevel = -1;
let lastHudMoves = null;

const fsm = createStateMachine(GAME_STATE.START, () => {
  syncHud(true);
});

function syncHud(force = false) {
  const levelSpec = LEVELS[state.levelIndex];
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

  const hasMoveLimit = state.moveLimit !== null;
  if (force || lastHudMoves !== state.movesRemaining) {
    lastHudMoves = state.movesRemaining;
    hudMovesWrapEl.hidden = !hasMoveLimit;
    if (hasMoveLimit) {
      hudMovesEl.textContent = String(state.movesRemaining);
      hudMovesEl.classList.toggle("is-danger", state.movesRemaining <= 2);
      hudMovesEl.classList.toggle(
        "is-warning",
        state.movesRemaining > 2 && state.movesRemaining <= 4
      );
    }
  }
}

function updateFlow({ silent = false } = {}) {
  if (!state.grid) {
    state.flow = null;
    return;
  }

  const wasFilled = new Set();
  const prevChannels = state.flow ? state.flow.openChannels : new Set();
  state.grid.forEach((pipe, col, row) => {
    if (pipe && pipe.filled) {
      wasFilled.add(`${col},${row}`);
    }
  });

  state.flow = computeWaterFlow(state.grid);

  // Trigger valve hiss if any switch channel just opened
  if (!silent && state.flow.openChannels) {
    for (const channel of state.flow.openChannels) {
      if (!prevChannels.has(channel)) {
        sfx.playValveHiss();
        break;
      }
    }
  }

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
    const spec = LEVELS[state.levelIndex];
    state.completeTime = state.levelElapsed;
    state.lastScore = calculateLevelScore({
      remainingTime: state.timeRemaining,
      timeLimit: state.timeLimit,
      moves: state.moves,
      parMoves: spec.parMoves,
      fastBonusWindow: spec.fastBonusWindow,
    });
    state.levelScores[state.levelIndex] = {
      level: spec.level,
      moves: state.moves,
      timeSeconds: state.completeTime,
      ...state.lastScore,
    };
    state.totalScore = state.levelScores.reduce(
      (sum, entry) => sum + (entry ? entry.total : 0),
      0
    );

    if (!silent) {
      sfx.playWin();
    }

    const hasNextLevel = state.levelIndex < LEVELS.length - 1;
    fsm.transition(hasNextLevel ? GAME_STATE.LEVEL_COMPLETE : GAME_STATE.VICTORY);
  }
}

function loadLevel(index, { nextState = GAME_STATE.PLAYING } = {}) {
  state.levelIndex =
    ((index % LEVELS.length) + LEVELS.length) % LEVELS.length;
  const spec = LEVELS[state.levelIndex];
  state.grid = spec.build();
  state.hoveredCell = null;
  state.selectedCell = null;
  state.moves = 0;
  state.moveLimit = typeof spec.moveLimit === "number" ? spec.moveLimit : null;
  state.movesRemaining = state.moveLimit;
  state.gameOverReason = null;
  state.levelElapsed = 0;
  state.timeLimit = spec.timeLimit ?? 60;
  state.timeRemaining = state.timeLimit;
  state.completeTime = 0;
  state.lastScore = null;
  state.flow = null;
  updateGridLayout();
  fsm.reset(nextState);
  updateFlow({ silent: true });
  syncHud(true);
}

function restartGame() {
  state.totalScore = 0;
  state.totalMoves = 0;
  state.levelScores = [];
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
      state.gameOverReason = "timeout";
      sfx.playLose();
      fsm.transition(GAME_STATE.GAME_OVER);
    }
  }

  if (state.grid) {
    state.grid.forEach((pipe) => {
      updatePipeRotation(pipe, dt);
      updatePipeWater(pipe, dt);
      updatePipeShake(pipe, dt);
      updatePipePop(pipe, dt);
    });
  }
}

function render() {
  const { ctx } = viewport;
  const { width, height } = viewport.getSize();
  const { layout, grid, hoveredCell, selectedCell, elapsed } = state;
  const levelSpec = LEVELS[state.levelIndex];
  const currentState = fsm.getState();

  renderBoard(ctx, width, height, grid, layout, {
    hoveredCell: currentState === GAME_STATE.PLAYING ? hoveredCell : null,
    selectedCell: currentState === GAME_STATE.PLAYING ? selectedCell : null,
    elapsed,
  });

  if (currentState === GAME_STATE.PLAYING && levelSpec.level === 1) {
    drawLevelOneGuidance(ctx, layout, { elapsed, moves: state.moves });
  }

  // Compact bottom hint bar
  const filledCount = state.flow ? state.flow.filledCells.length : 0;
  ctx.textAlign = "center";
  ctx.textBaseline = "bottom";
  ctx.fillStyle = "rgba(230, 237, 243, 0.52)";
  ctx.font = "13px ui-monospace, SFMono-Regular, Menlo, monospace";
  const moveLabel =
    state.moveLimit !== null
      ? `Moves Left: ${state.movesRemaining}/${state.moveLimit}`
      : `Moves: ${state.moves}/${levelSpec.parMoves}`;
  ctx.fillText(
    `${moveLabel}  •  Water: ${filledCount} tile${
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
      hasNextLevel: state.levelIndex < LEVELS.length - 1,
      score: state.lastScore,
      totalScore: state.totalScore,
    });
  } else if (currentState === GAME_STATE.GAME_OVER) {
    drawTimeUpOverlay(ctx, width, height, {
      level: levelSpec.level,
      totalScore: state.totalScore,
      reason: state.gameOverReason ?? "timeout",
    });
  } else if (currentState === GAME_STATE.VICTORY) {
    drawVictoryOverlay(ctx, width, height, {
      totalScore: state.totalScore,
      totalMoves: state.totalMoves,
      levelsCleared: LEVELS.length,
      levelScores: state.levelScores.filter(Boolean),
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
  if (event.button !== undefined && event.button !== 0) {
    return;
  }
  event.preventDefault();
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
  if (pipe) {
    sfx.unlock();
    if (pipe.locked) {
      triggerPipeShake(pipe);
      sfx.playLocked();
      return;
    }
    rotatePipe(pipe, 1);
    triggerPipePop(pipe, 1.1);
    sfx.playRotate();
    state.moves += 1;
    state.totalMoves += 1;
    if (state.moveLimit !== null) {
      state.movesRemaining = Math.max(0, state.movesRemaining - 1);
    }
    updateFlow();
    syncHud();

    // Only trigger GAME_OVER if the final move did not complete the route
    if (
      fsm.is(GAME_STATE.PLAYING) &&
      state.moveLimit !== null &&
      state.movesRemaining <= 0
    ) {
      state.gameOverReason = "moves";
      sfx.playLose();
      fsm.transition(GAME_STATE.GAME_OVER);
    }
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
