import { DIR_LIST, DIR_OFFSET, PIPE_TYPE, arePipesConnected } from "./pipe.js";

/**
 * Runs a Breadth-First Search (BFS) starting from all source tiles on the grid
 * to mark every connected pipe actively receiving water based on matching
 * adjacent ports.
 *
 * Updates `pipe.filled` in place and returns flow summary metadata.
 */
export function computeWaterFlow(grid) {
  const queue = [];
  const visited = new Set();
  const distances = new Map();
  const filledCells = [];
  const sources = [];
  const drains = [];
  const reachedDrains = [];

  const keyOf = (col, row) => `${col},${row}`;

  // Reset all pipes and collect source / drain coordinates
  grid.forEach((pipe, col, row) => {
    if (!pipe) {
      return;
    }
    pipe.filled = false;
    pipe.flowDistance = Infinity;
    if (pipe.type === PIPE_TYPE.SOURCE) {
      sources.push({ col, row });
    } else if (pipe.type === PIPE_TYPE.DRAIN) {
      drains.push({ col, row });
    }
  });

  // Seed BFS queue with every source tile
  for (const source of sources) {
    const startPipe = grid.get(source.col, source.row);
    if (!startPipe) {
      continue;
    }
    const key = keyOf(source.col, source.row);
    if (visited.has(key)) {
      continue;
    }
    visited.add(key);
    startPipe.filled = true;
    startPipe.flowDistance = 0;
    distances.set(key, 0);
    filledCells.push({ col: source.col, row: source.row, distance: 0 });
    queue.push({ col: source.col, row: source.row, distance: 0 });
  }

  // Standard FIFO BFS traversal
  let head = 0;
  while (head < queue.length) {
    const current = queue[head];
    head += 1;

    const currentPipe = grid.get(current.col, current.row);
    if (!currentPipe) {
      continue;
    }

    for (const dir of DIR_LIST) {
      const { dx, dy } = DIR_OFFSET[dir];
      const nextCol = current.col + dx;
      const nextRow = current.row + dy;
      const neighbor = grid.get(nextCol, nextRow);

      if (!neighbor || neighbor.type === PIPE_TYPE.EMPTY) {
        continue;
      }

      const nextKey = keyOf(nextCol, nextRow);
      if (visited.has(nextKey)) {
        continue;
      }

      if (arePipesConnected(currentPipe, dir, neighbor)) {
        const nextDistance = current.distance + 1;
        visited.add(nextKey);
        neighbor.filled = true;
        neighbor.flowDistance = nextDistance;
        distances.set(nextKey, nextDistance);
        filledCells.push({ col: nextCol, row: nextRow, distance: nextDistance });

        if (neighbor.type === PIPE_TYPE.DRAIN) {
          reachedDrains.push({ col: nextCol, row: nextRow });
        }

        queue.push({ col: nextCol, row: nextRow, distance: nextDistance });
      }
    }
  }

  return {
    filledCells,
    sources,
    drains,
    reachedDrains,
    allDrainsFilled: drains.length > 0 && reachedDrains.length === drains.length,
    distances,
  };
}
