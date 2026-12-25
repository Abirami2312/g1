/**
 * Pipe type definitions using directional port bitmask flags
 * (Top, Right, Bottom, Left) and discrete rotation states (0, 90, 180, 270).
 */

export const DIR = Object.freeze({
  NONE: 0,
  TOP: 1 << 0, // 1
  RIGHT: 1 << 1, // 2
  BOTTOM: 1 << 2, // 4
  LEFT: 1 << 3, // 8
});

export const DIR_LIST = Object.freeze([
  DIR.TOP,
  DIR.RIGHT,
  DIR.BOTTOM,
  DIR.LEFT,
]);

export const OPPOSITE_DIR = Object.freeze({
  [DIR.TOP]: DIR.BOTTOM,
  [DIR.RIGHT]: DIR.LEFT,
  [DIR.BOTTOM]: DIR.TOP,
  [DIR.LEFT]: DIR.RIGHT,
});

export const DIR_OFFSET = Object.freeze({
  [DIR.TOP]: Object.freeze({ dx: 0, dy: -1 }),
  [DIR.RIGHT]: Object.freeze({ dx: 1, dy: 0 }),
  [DIR.BOTTOM]: Object.freeze({ dx: 0, dy: 1 }),
  [DIR.LEFT]: Object.freeze({ dx: -1, dy: 0 }),
});

export const ROTATIONS = Object.freeze([0, 90, 180, 270]);

export const PIPE_TYPE = Object.freeze({
  EMPTY: "empty",
  STRAIGHT: "straight",
  ELBOW: "elbow",
  TEE: "tee",
  CROSS: "cross",
  SOURCE: "source",
  DRAIN: "drain",
  VALVE: "valve",
  GATE: "gate",
});

/**
 * Unrotated (0°) port bitmasks for each pipe type.
 */
export const BASE_PORTS = Object.freeze({
  [PIPE_TYPE.EMPTY]: DIR.NONE,
  [PIPE_TYPE.STRAIGHT]: DIR.TOP | DIR.BOTTOM,
  [PIPE_TYPE.ELBOW]: DIR.TOP | DIR.RIGHT,
  [PIPE_TYPE.TEE]: DIR.TOP | DIR.RIGHT | DIR.LEFT,
  [PIPE_TYPE.CROSS]: DIR.TOP | DIR.RIGHT | DIR.BOTTOM | DIR.LEFT,
  [PIPE_TYPE.SOURCE]: DIR.RIGHT,
  [PIPE_TYPE.DRAIN]: DIR.LEFT,
  [PIPE_TYPE.VALVE]: DIR.LEFT,
  [PIPE_TYPE.GATE]: DIR.TOP | DIR.BOTTOM,
});

/**
 * Normalizes any angle in degrees to 0, 90, 180, or 270.
 */
export function normalizeRotation(degrees = 0) {
  const step = Math.round(degrees / 90);
  return (((step % 4) + 4) % 4) * 90;
}

/**
 * Rotates a directional port bitmask clockwise by 0, 90, 180, or 270 degrees.
 */
export function rotatePorts(ports, rotation = 0) {
  const steps = normalizeRotation(rotation) / 90;
  let result = ports & 0b1111;

  for (let i = 0; i < steps; i += 1) {
    // Shift bits left (TOP->RIGHT->BOTTOM->LEFT) and wrap LEFT back to TOP.
    result = ((result << 1) | (result >> 3)) & 0b1111;
  }

  return result;
}

/**
 * Creates a pipe cell object.
 */
export function createPipe(type = PIPE_TYPE.EMPTY, rotation = 0, options = {}) {
  if (!(type in BASE_PORTS)) {
    throw new RangeError(`Unknown pipe type: "${type}".`);
  }

  const normalized = normalizeRotation(rotation);
  const filled = Boolean(options.filled);

  return {
    type,
    rotation: normalized,
    visualAngle: normalized,
    targetAngle: normalized,
    locked: Boolean(options.locked),
    filled,
    fillProgress: filled ? 1 : 0,
    flowDelay: 0,
    flowDistance: filled ? 0 : Infinity,
    channel: options.channel ?? null,
    open: type === PIPE_TYPE.GATE ? Boolean(options.open) : true,
    leaks: [],
    shakeTimer: 0,
    shakeDuration: 0.24,
    popScale: 1,
  };
}

/**
 * Returns the active (rotated) directional port bitmask for a pipe.
 */
export function getPipePorts(pipe) {
  if (!pipe) {
    return DIR.NONE;
  }
  const base = BASE_PORTS[pipe.type] ?? DIR.NONE;
  return rotatePorts(base, pipe.rotation);
}

/**
 * Checks whether a port bitmask includes a specific direction flag.
 */
export function hasPort(ports, dir) {
  return (ports & dir) === dir;
}

/**
 * Rotates a pipe clockwise by `steps * 90` degrees (unless locked).
 * Returns the new rotation in degrees.
 */
export function rotatePipe(pipe, steps = 1) {
  if (!pipe || pipe.locked) {
    return pipe ? pipe.rotation : 0;
  }
  pipe.rotation = normalizeRotation(pipe.rotation + steps * 90);
  pipe.targetAngle += steps * 90;
  return pipe.rotation;
}

/**
 * Smoothly interpolates a pipe's `visualAngle` toward its `targetAngle`.
 * Uses frame-rate-independent exponential smoothing for snappy rotations.
 */
export function updatePipeRotation(pipe, dt, speed = 18) {
  if (!pipe) {
    return;
  }
  const diff = pipe.targetAngle - pipe.visualAngle;
  if (Math.abs(diff) <= 0.15) {
    pipe.visualAngle = pipe.targetAngle;
    return;
  }
  const factor = 1 - Math.exp(-speed * dt);
  pipe.visualAngle += diff * factor;
}

/**
 * Smoothly animates a pipe's `fillProgress` (0..1) toward its logical
 * `filled` state, respecting any cascading `flowDelay` from the source.
 */
export function updatePipeWater(pipe, dt, fillSpeed = 7, drainSpeed = 9) {
  if (!pipe) {
    return;
  }

  if (pipe.filled) {
    if (pipe.flowDelay > 0) {
      pipe.flowDelay = Math.max(0, pipe.flowDelay - dt);
      return;
    }
    const target = 1;
    const diff = target - pipe.fillProgress;
    if (diff <= 0.005) {
      pipe.fillProgress = target;
      return;
    }
    pipe.fillProgress += diff * (1 - Math.exp(-fillSpeed * dt));
  } else {
    pipe.flowDelay = 0;
    if (pipe.fillProgress <= 0.005) {
      pipe.fillProgress = 0;
      return;
    }
    pipe.fillProgress *= Math.exp(-drainSpeed * dt);
  }
}

/**
 * Triggers a brief horizontal shake animation on a tile (e.g., when a locked
 * tile rejects a rotation attempt).
 */
export function triggerPipeShake(pipe, duration = 0.24) {
  if (!pipe) {
    return;
  }
  pipe.shakeDuration = duration;
  pipe.shakeTimer = duration;
}

/**
 * Advances a pipe's shake rejection timer.
 */
export function updatePipeShake(pipe, dt) {
  if (!pipe || pipe.shakeTimer <= 0) {
    return;
  }
  pipe.shakeTimer = Math.max(0, pipe.shakeTimer - dt);
}

/**
 * Triggers a subtle scale-pop bounce on click/rotation.
 */
export function triggerPipePop(pipe, peak = 1.1) {
  if (!pipe) {
    return;
  }
  pipe.popScale = peak;
}

/**
 * Smoothly eases `popScale` back to 1.
 */
export function updatePipePop(pipe, dt, speed = 18) {
  if (!pipe) {
    return;
  }
  const diff = 1 - pipe.popScale;
  if (Math.abs(diff) <= 0.002) {
    pipe.popScale = 1;
    return;
  }
  pipe.popScale += diff * (1 - Math.exp(-speed * dt));
}

/**
 * Checks if two adjacent pipes share an open connection along `dirFromA`.
 */
export function arePipesConnected(pipeA, dirFromA, pipeB) {
  if (!pipeA || !pipeB) {
    return false;
  }
  const portsA = getPipePorts(pipeA);
  const portsB = getPipePorts(pipeB);
  return (
    hasPort(portsA, dirFromA) &&
    hasPort(portsB, OPPOSITE_DIR[dirFromA])
  );
}
