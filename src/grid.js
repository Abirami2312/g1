/**
 * Logical tile grid definitions, responsive cell layout calculation,
 * and pointer-to-grid coordinate conversion for mouse and touch input.
 */

export const LEVEL_GRIDS = Object.freeze([
  Object.freeze({
    level: 1,
    cols: 5,
    rows: 5,
    timeLimit: 60,
    parMoves: 10,
    fastBonusWindow: 25,
  }),
  Object.freeze({
    level: 2,
    cols: 6,
    rows: 6,
    timeLimit: 90,
    parMoves: 16,
    fastBonusWindow: 40,
  }),
]);

/**
 * Computes a centered square-cell layout inside the logical viewport.
 */
export function computeGridLayout(
  viewportWidth,
  viewportHeight,
  cols,
  rows,
  options = {}
) {
  const paddingX = options.paddingX ?? 48;
  const paddingTop = options.paddingTop ?? 112;
  const paddingBottom = options.paddingBottom ?? 56;
  const gap = options.gap ?? 6;
  const maxCellSize = options.maxCellSize ?? 120;

  const availableWidth = Math.max(1, viewportWidth - paddingX * 2);
  const availableHeight = Math.max(1, viewportHeight - paddingTop - paddingBottom);

  const rawCellWidth = (availableWidth - gap * Math.max(0, cols - 1)) / cols;
  const rawCellHeight = (availableHeight - gap * Math.max(0, rows - 1)) / rows;
  const cellSize = Math.max(
    1,
    Math.floor(Math.min(rawCellWidth, rawCellHeight, maxCellSize))
  );

  const step = cellSize + gap;
  const boardWidth = cols * cellSize + Math.max(0, cols - 1) * gap;
  const boardHeight = rows * cellSize + Math.max(0, rows - 1) * gap;

  const originX = Math.floor((viewportWidth - boardWidth) * 0.5);
  const originY = Math.floor(paddingTop + (availableHeight - boardHeight) * 0.5);

  return {
    cols,
    rows,
    cellSize,
    gap,
    step,
    boardWidth,
    boardHeight,
    originX,
    originY,
  };
}

export function isValidCell(layout, col, row) {
  return col >= 0 && col < layout.cols && row >= 0 && row < layout.rows;
}

export function getCellRect(layout, col, row) {
  const x = layout.originX + col * layout.step;
  const y = layout.originY + row * layout.step;
  return {
    x,
    y,
    width: layout.cellSize,
    height: layout.cellSize,
    cx: x + layout.cellSize * 0.5,
    cy: y + layout.cellSize * 0.5,
  };
}

/**
 * Converts viewport client coordinates (mouse/touch/pointer) to logical
 * canvas coordinates.
 */
export function clientToLogical(
  canvas,
  logicalWidth,
  logicalHeight,
  clientX,
  clientY
) {
  const rect = canvas.getBoundingClientRect();
  if (rect.width <= 0 || rect.height <= 0) {
    return { x: -1, y: -1 };
  }

  return {
    x: ((clientX - rect.left) / rect.width) * logicalWidth,
    y: ((clientY - rect.top) / rect.height) * logicalHeight,
  };
}

/**
 * Converts logical canvas coordinates to `{ col, row }`, or `null` if the
 * point is outside the board or inside a gap between cells.
 */
export function logicalToGrid(layout, x, y) {
  const localX = x - layout.originX;
  const localY = y - layout.originY;

  if (
    localX < 0 ||
    localY < 0 ||
    localX >= layout.boardWidth ||
    localY >= layout.boardHeight
  ) {
    return null;
  }

  const col = Math.floor(localX / layout.step);
  const row = Math.floor(localY / layout.step);

  if (!isValidCell(layout, col, row)) {
    return null;
  }

  // Reject hits that land inside the inter-cell gap.
  const offsetX = localX - col * layout.step;
  const offsetY = localY - row * layout.step;
  if (offsetX >= layout.cellSize || offsetY >= layout.cellSize) {
    return null;
  }

  return { col, row };
}

/**
 * Converts a PointerEvent, MouseEvent, or Touch object directly into grid
 * coordinates using the current viewport size and grid layout.
 */
export function pointerEventToGrid(canvas, viewportSize, layout, event) {
  const { x, y } = clientToLogical(
    canvas,
    viewportSize.width,
    viewportSize.height,
    event.clientX,
    event.clientY
  );
  const cell = logicalToGrid(layout, x, y);
  return cell ? { ...cell, logicalX: x, logicalY: y } : null;
}

/**
 * Creates a logical row-major 2D tile grid.
 */
export function createTileGrid(cols, rows, createCell = () => ({})) {
  const cells = Array.from({ length: rows }, (_, row) =>
    Array.from({ length: cols }, (_, col) => createCell(col, row))
  );

  return {
    cols,
    rows,
    cells,
    get(col, row) {
      if (col < 0 || col >= cols || row < 0 || row >= rows) {
        return null;
      }
      return cells[row][col];
    },
    set(col, row, value) {
      if (col < 0 || col >= cols || row < 0 || row >= rows) {
        return false;
      }
      cells[row][col] = value;
      return true;
    },
    forEach(callback) {
      for (let row = 0; row < rows; row += 1) {
        for (let col = 0; col < cols; col += 1) {
          callback(cells[row][col], col, row);
        }
      }
    },
  };
}
