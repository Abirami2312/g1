import {
  DIR_LIST,
  DIR_OFFSET,
  OPPOSITE_DIR,
  PIPE_TYPE,
  arePipesConnected,
  getPipePorts,
  hasPort,
} from "./pipe.js";

/**
 * Runs a Breadth-First Search (BFS) starting from all source tiles on the grid
 * to mark every connected pipe actively receiving water based on matching
 * adjacent ports.
 *
 * Also supports environmental switch tiles:
 * - `VALVE`: When reached by water, activates its `channel`.
 * - `GATE`: Blocks water flow while closed; opens automatically once a
 *   matching `VALVE` on the same `channel` is pressurized.
 *
 * Re-runs BFS if a new valve channel opens during a pass so water immediately
 * propagates through newly opened gates.
 */
export function computeWaterFlow(grid) {
  const sources = [];
  const drains = [];
  const valves = [];
  const gates = [];
  const keyOf = (col, row) => `${col},${row}`;

  // Collect special tiles once
  grid.forEach((pipe, col, row) => {
    if (!pipe) {
      return;
    }
    if (pipe.type === PIPE_TYPE.SOURCE) {
      sources.push({ col, row });
    } else if (pipe.type === PIPE_TYPE.DRAIN) {
      drains.push({ col, row });
    } else if (pipe.type === PIPE_TYPE.VALVE) {
      valves.push({ col, row, channel: pipe.channel ?? "default" });
    } else if (pipe.type === PIPE_TYPE.GATE) {
      gates.push({ col, row, channel: pipe.channel ?? "default" });
    }
  });

  const openChannels = new Set();
  let visited = new Set();
  let distances = new Map();
  let filledCells = [];
  let reachedDrains = [];
  let activatedValves = [];

  const maxPasses = valves.length + 1;

  for (let pass = 0; pass < maxPasses; pass += 1) {
    const queue = [];
    visited = new Set();
    distances = new Map();
    filledCells = [];
    reachedDrains = [];
    activatedValves = [];

    // Reset fill state and apply currently open gate channels
    grid.forEach((pipe) => {
      if (!pipe) {
        return;
      }
      pipe.filled = false;
      pipe.flowDistance = Infinity;
      pipe.leaks = [];
      if (pipe.type === PIPE_TYPE.GATE) {
        pipe.open = openChannels.has(pipe.channel ?? "default");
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

    let channelOpened = false;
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

        // Closed gates block water traversal
        if (neighbor.type === PIPE_TYPE.GATE && !neighbor.open) {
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
          filledCells.push({
            col: nextCol,
            row: nextRow,
            distance: nextDistance,
          });

          if (neighbor.type === PIPE_TYPE.DRAIN) {
            reachedDrains.push({ col: nextCol, row: nextRow });
          }

          if (neighbor.type === PIPE_TYPE.VALVE) {
            const channel = neighbor.channel ?? "default";
            activatedValves.push({ col: nextCol, row: nextRow, channel });
            if (!openChannels.has(channel)) {
              openChannels.add(channel);
              channelOpened = true;
            }
          }

          queue.push({ col: nextCol, row: nextRow, distance: nextDistance });
        }
      }
    }

    if (!channelOpened) {
      break;
    }
  }

  // Detect open mismatched/unconnected ports on filled pipes for leak feedback
  let leakCount = 0;
  grid.forEach((pipe, col, row) => {
    if (!pipe || !pipe.filled || pipe.type === PIPE_TYPE.EMPTY) {
      return;
    }
    const ports = getPipePorts(pipe);
    const leaks = [];
    for (const dir of DIR_LIST) {
      if (!hasPort(ports, dir)) {
        continue;
      }
      const { dx, dy } = DIR_OFFSET[dir];
      const neighbor = grid.get(col + dx, row + dy);
      const isClosedGate =
        neighbor && neighbor.type === PIPE_TYPE.GATE && !neighbor.open;
      const connected =
        neighbor &&
        neighbor.type !== PIPE_TYPE.EMPTY &&
        !isClosedGate &&
        hasPort(getPipePorts(neighbor), OPPOSITE_DIR[dir]);

      if (!connected) {
        leaks.push(dir);
        leakCount += 1;
      }
    }
    pipe.leaks = leaks;
  });

  return {
    filledCells,
    sources,
    drains,
    valves,
    gates,
    openChannels,
    activatedValves,
    reachedDrains,
    leakCount,
    allDrainsFilled: drains.length > 0 && reachedDrains.length === drains.length,
    distances,
  };
}
