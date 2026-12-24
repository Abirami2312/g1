import { createTileGrid } from "./grid.js";
import { PIPE_TYPE, createPipe } from "./pipe.js";

const DEMO_TYPES = [
  PIPE_TYPE.STRAIGHT,
  PIPE_TYPE.ELBOW,
  PIPE_TYPE.TEE,
  PIPE_TYPE.CROSS,
];

/**
 * Hand-authored level definitions.
 *
 * Level 1 (5x5): Low-friction introduction using only straight and elbow
 * pipes along an obvious S-shaped path from source (0,1) to drain (4,3).
 * Starts 4 single-click rotations away from solved.
 */
export const LEVELS = Object.freeze([
  Object.freeze({
    level: 1,
    cols: 5,
    rows: 5,
    timeLimit: 60,
    parMoves: 8,
    fastBonusWindow: 25,
    build() {
      const grid = createTileGrid(5, 5, () => createPipe(PIPE_TYPE.EMPTY, 0));

      // Source (locked) -> right edge at (0, 1)
      grid.set(0, 1, createPipe(PIPE_TYPE.SOURCE, 0, { locked: true, filled: true }));

      // Straight (1, 1): solved at 90° (L-R), start at 0° (1 click)
      grid.set(1, 1, createPipe(PIPE_TYPE.STRAIGHT, 0));

      // Elbow (2, 1): solved at 180° (L-B), start at 90° (1 click)
      grid.set(2, 1, createPipe(PIPE_TYPE.ELBOW, 90));

      // Straight (2, 2): already aligned at 0° (T-B) for clear visual continuity
      grid.set(2, 2, createPipe(PIPE_TYPE.STRAIGHT, 0));

      // Elbow (2, 3): solved at 0° (T-R), start at 270° (1 click)
      grid.set(2, 3, createPipe(PIPE_TYPE.ELBOW, 270));

      // Straight (3, 3): solved at 90° (L-R), start at 0° (1 click)
      grid.set(3, 3, createPipe(PIPE_TYPE.STRAIGHT, 0));

      // Drain (locked) <- left edge at (4, 3)
      grid.set(4, 3, createPipe(PIPE_TYPE.DRAIN, 0, { locked: true }));

      return grid;
    },
  }),
  Object.freeze({
    level: 2,
    cols: 6,
    rows: 6,
    timeLimit: 90,
    parMoves: 16,
    fastBonusWindow: 40,
    build() {
      return createTileGrid(6, 6, (col, row) => {
        if (col === 0 && row === 0) {
          return createPipe(PIPE_TYPE.SOURCE, 0, { locked: true, filled: true });
        }
        if (col === 5 && row === 5) {
          return createPipe(PIPE_TYPE.DRAIN, 0, { locked: true });
        }
        const type = DEMO_TYPES[(col + row * 6) % DEMO_TYPES.length];
        const rotation = ((col + row) % 4) * 90;
        return createPipe(type, rotation);
      });
    },
  }),
]);
