/**
 * requestAnimationFrame delta-time game loop.
 *
 * - Clamps dt to `maxDelta` (default 0.1s) to prevent giant simulation jumps
 *   after tab switches or debugger pauses.
 * - Supports optional fixed-timestep updates via `fixedStep` (in seconds).
 * - Resets timing cleanly on document visibility changes.
 */
export function createGameLoop({
  update,
  render,
  maxDelta = 0.1,
  fixedStep = null,
} = {}) {
  if (typeof update !== "function") {
    throw new TypeError("createGameLoop requires an `update` function.");
  }
  if (typeof render !== "function") {
    throw new TypeError("createGameLoop requires a `render` function.");
  }

  let rafId = null;
  let running = false;
  let paused = false;
  let lastTime = 0;
  let accumulator = 0;

  function tick(timestamp) {
    if (!running) {
      return;
    }

    if (lastTime === 0) {
      lastTime = timestamp;
    }

    const rawDt = (timestamp - lastTime) / 1000;
    lastTime = timestamp;

    const dt = Math.min(Math.max(rawDt, 0), maxDelta);

    if (!paused) {
      if (fixedStep !== null && fixedStep > 0) {
        accumulator += dt;
        while (accumulator >= fixedStep) {
          update(fixedStep);
          accumulator -= fixedStep;
        }
        render(accumulator / fixedStep, dt);
      } else {
        update(dt);
        render(1, dt);
      }
    } else {
      render(0, 0);
    }

    rafId = window.requestAnimationFrame(tick);
  }

  function handleVisibilityChange() {
    if (!document.hidden) {
      // Discard elapsed background time so the next frame starts smoothly.
      lastTime = 0;
      accumulator = 0;
    }
  }

  function start() {
    if (running) {
      return;
    }
    running = true;
    paused = false;
    lastTime = 0;
    accumulator = 0;
    document.addEventListener("visibilitychange", handleVisibilityChange);
    rafId = window.requestAnimationFrame(tick);
  }

  function stop() {
    if (!running) {
      return;
    }
    running = false;
    if (rafId !== null) {
      window.cancelAnimationFrame(rafId);
      rafId = null;
    }
    document.removeEventListener("visibilitychange", handleVisibilityChange);
    lastTime = 0;
    accumulator = 0;
  }

  function setPaused(nextPaused) {
    paused = Boolean(nextPaused);
    if (!paused) {
      lastTime = 0;
      accumulator = 0;
    }
  }

  function togglePause() {
    setPaused(!paused);
    return paused;
  }

  return {
    start,
    stop,
    pause: () => setPaused(true),
    resume: () => setPaused(false),
    togglePause,
    isRunning: () => running,
    isPaused: () => paused,
  };
}
