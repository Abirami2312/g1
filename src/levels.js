import { createTileGrid } from "./grid.js";
import { PIPE_TYPE, createPipe } from "./pipe.js";

/**
 * Hand-authored level definitions.
 *
 * Level 1 (5x5): Low-friction introduction using only straight and elbow
 * pipes along an obvious S-shaped path from source (0,1) to drain (4,3).
 * Starts 4 single-click rotations away from solved.
 *
 * Level 2 (6x6): Introduces the Pressure Valve + Gate mechanic. Route water
 * from the source into the amber valve at (4,2) to open the blocked gate at
 * (3,3) so flow can continue to the drain at (5,4).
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
    parMoves: 10,
    moveLimit: 12,
    fastBonusWindow: 40,
    build() {
      const grid = createTileGrid(6, 6, () => createPipe(PIPE_TYPE.EMPTY, 0));

      // Source (locked) -> right edge at (0, 1)
      grid.set(0, 1, createPipe(PIPE_TYPE.SOURCE, 0, { locked: true, filled: true }));

      // Trunk: (1,1) straight -> (2,1) T-junction splitting Right (valve) & Down (gate/drain)
      grid.set(1, 1, createPipe(PIPE_TYPE.STRAIGHT, 0)); // 1 click to 90°
      grid.set(2, 1, createPipe(PIPE_TYPE.TEE, 90)); // 1 click to 180° (L-R-B)

      // Upper branch -> Pressure Valve at (4, 2)
      grid.set(3, 1, createPipe(PIPE_TYPE.STRAIGHT, 0)); // 1 click to 90°
      grid.set(4, 1, createPipe(PIPE_TYPE.ELBOW, 90)); // 1 click to 180° (L-B)
      grid.set(
        4,
        2,
        createPipe(PIPE_TYPE.VALVE, 90, { locked: true, channel: "amber" }) // port: TOP
      );

      // Lower branch -> Gate at (3, 3) -> Drain at (5, 4)
      grid.set(2, 2, createPipe(PIPE_TYPE.STRAIGHT, 0)); // aligned (T-B)
      grid.set(2, 3, createPipe(PIPE_TYPE.ELBOW, 270)); // 1 click to 0° (T-R)
      grid.set(
        3,
        3,
        createPipe(PIPE_TYPE.GATE, 90, {
          locked: true,
          channel: "amber",
          open: false,
        }) // L-R, blocked until valve (4,2) is connected
      );
      grid.set(4, 3, createPipe(PIPE_TYPE.ELBOW, 90)); // 1 click to 180° (L-B)
      grid.set(4, 4, createPipe(PIPE_TYPE.ELBOW, 270)); // 1 click to 0° (T-R)

      // Drain (locked) <- left edge at (5, 4)
      grid.set(5, 4, createPipe(PIPE_TYPE.DRAIN, 0, { locked: true }));

      return grid;
    },
  }),
]);
