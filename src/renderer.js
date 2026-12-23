import { getCellRect } from "./grid.js";
import { BASE_PORTS, DIR, PIPE_TYPE, hasPort } from "./pipe.js";

function traceRoundedRect(ctx, x, y, width, height, radius) {
  const r = Math.max(0, Math.min(radius, width * 0.5, height * 0.5));
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + width - r, y);
  ctx.quadraticCurveTo(x + width, y, x + width, y + r);
  ctx.lineTo(x + width, y + height - r);
  ctx.quadraticCurveTo(x + width, y + height, x + width - r, y + height);
  ctx.lineTo(x + r, y + height);
  ctx.quadraticCurveTo(x, y + height, x, y + height - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

/**
 * Draws the full background canvas and framed game board.
 */
export function drawBackgroundBoard(ctx, width, height, layout) {
  // Backdrop gradient
  const bg = ctx.createRadialGradient(
    width * 0.5,
    height * 0.45,
    Math.min(width, height) * 0.1,
    width * 0.5,
    height * 0.5,
    Math.max(width, height) * 0.72
  );
  bg.addColorStop(0, "#172030");
  bg.addColorStop(1, "#0b1018");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);

  if (!layout) {
    return;
  }

  const pad = Math.max(12, Math.floor(layout.cellSize * 0.18));
  const boardX = layout.originX - pad;
  const boardY = layout.originY - pad;
  const boardW = layout.boardWidth + pad * 2;
  const boardH = layout.boardHeight + pad * 2;
  const radius = Math.max(10, Math.floor(layout.cellSize * 0.16));

  // Soft board shadow
  ctx.save();
  ctx.shadowColor = "rgba(0, 0, 0, 0.45)";
  ctx.shadowBlur = 24;
  ctx.shadowOffsetY = 8;
  traceRoundedRect(ctx, boardX, boardY, boardW, boardH, radius);
  ctx.fillStyle = "#0f1724";
  ctx.fill();
  ctx.restore();

  // Board frame border
  traceRoundedRect(ctx, boardX, boardY, boardW, boardH, radius);
  ctx.strokeStyle = "rgba(148, 163, 184, 0.25)";
  ctx.lineWidth = 2;
  ctx.stroke();
}

/**
 * Draws an individual tile background and border.
 */
export function drawCell(ctx, rect, options = {}) {
  const { isHovered = false, isSelected = false, isLocked = false } = options;
  const radius = Math.max(6, Math.floor(rect.width * 0.1));

  traceRoundedRect(ctx, rect.x, rect.y, rect.width, rect.height, radius);
  ctx.fillStyle = isLocked ? "#192334" : "#1e293b";
  ctx.fill();

  // Subtle top highlight for tile depth
  ctx.save();
  ctx.clip();
  ctx.fillStyle = "rgba(255, 255, 255, 0.03)";
  ctx.fillRect(rect.x, rect.y, rect.width, rect.height * 0.35);
  ctx.restore();

  if (isHovered) {
    traceRoundedRect(ctx, rect.x, rect.y, rect.width, rect.height, radius);
    ctx.fillStyle = "rgba(56, 189, 248, 0.1)";
    ctx.fill();
  }

  traceRoundedRect(ctx, rect.x, rect.y, rect.width, rect.height, radius);
  ctx.strokeStyle = isSelected
    ? "#7dd3fc"
    : isHovered
      ? "rgba(125, 211, 252, 0.7)"
      : "rgba(148, 163, 184, 0.22)";
  ctx.lineWidth = isSelected ? 2.5 : isHovered ? 2 : 1.25;
  ctx.stroke();
}

/**
 * Draws a flanged collar where a pipe arm meets a cell edge.
 */
function drawFlange(ctx, cx, cy, half, dir, width, filled) {
  const flangeThickness = Math.max(4, width * 0.12);
  const flangeSpan = width * 0.36;
  const color = filled ? "#7dd3fc" : "#94a3b8";

  ctx.fillStyle = color;
  if (dir === DIR.TOP) {
    ctx.fillRect(
      cx - flangeSpan * 0.5,
      cy - half,
      flangeSpan,
      flangeThickness
    );
  } else if (dir === DIR.BOTTOM) {
    ctx.fillRect(
      cx - flangeSpan * 0.5,
      cy + half - flangeThickness,
      flangeSpan,
      flangeThickness
    );
  } else if (dir === DIR.LEFT) {
    ctx.fillRect(
      cx - half,
      cy - flangeSpan * 0.5,
      flangeThickness,
      flangeSpan
    );
  } else if (dir === DIR.RIGHT) {
    ctx.fillRect(
      cx + half - flangeThickness,
      cy - flangeSpan * 0.5,
      flangeThickness,
      flangeSpan
    );
  }
}

/**
 * Draws a pipe's procedural vector body using its rotated port bitmask.
 */
export function drawPipe(ctx, rect, pipe, time = 0) {
  if (!pipe || pipe.type === PIPE_TYPE.EMPTY) {
    return;
  }

  const basePorts = BASE_PORTS[pipe.type] ?? DIR.NONE;
  const angleDeg =
    typeof pipe.visualAngle === "number" ? pipe.visualAngle : pipe.rotation;
  const angleRad = (angleDeg * Math.PI) / 180;
  const { cx, cy, width } = rect;
  const half = width * 0.5;
  const outerW = Math.max(10, width * 0.28);
  const sheenW = Math.max(6, width * 0.2);
  const innerW = Math.max(4, width * 0.12);

  const dirs = [
    [DIR.TOP, 0, -half],
    [DIR.RIGHT, half, 0],
    [DIR.BOTTOM, 0, half],
    [DIR.LEFT, -half, 0],
  ];

  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(angleRad);
  ctx.translate(-cx, -cy);

  const strokeArms = (color, lineWidth) => {
    ctx.strokeStyle = color;
    ctx.lineWidth = lineWidth;
    ctx.lineCap = "butt";
    ctx.beginPath();
    for (const [flag, dx, dy] of dirs) {
      if (hasPort(basePorts, flag)) {
        ctx.moveTo(cx, cy);
        ctx.lineTo(cx + dx, cy + dy);
      }
    }
    ctx.stroke();
  };

  // Base casing, metallic sheen, and inner channel
  strokeArms(pipe.filled ? "#0284c7" : "#475569", outerW);
  strokeArms(pipe.filled ? "#38bdf8" : "#64748b", sheenW);
  strokeArms(pipe.filled ? "#0ea5e9" : "#1e293b", innerW);

  // Center joint hub
  ctx.fillStyle = pipe.filled ? "#0284c7" : "#475569";
  ctx.beginPath();
  ctx.arc(cx, cy, outerW * 0.5, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = pipe.filled ? "#38bdf8" : "#64748b";
  ctx.beginPath();
  ctx.arc(cx, cy, sheenW * 0.5, 0, Math.PI * 2);
  ctx.fill();

  // Inner channel cap at the hub
  ctx.fillStyle = pipe.filled ? "#0ea5e9" : "#1e293b";
  ctx.beginPath();
  ctx.arc(cx, cy, innerW * 0.5, 0, Math.PI * 2);
  ctx.fill();

  // Port edge flanges
  for (const [flag] of dirs) {
    if (hasPort(basePorts, flag)) {
      drawFlange(ctx, cx, cy, half, flag, width, pipe.filled);
    }
  }

  ctx.restore();

  // Special overlays for source and drain (kept upright)
  if (pipe.type === PIPE_TYPE.SOURCE) {
    drawSourceNode(ctx, cx, cy, width, time);
  } else if (pipe.type === PIPE_TYPE.DRAIN) {
    drawDrainNode(ctx, cx, cy, width, pipe.filled);
  }
}

/**
 * Draws the water source tank/valve marker.
 */
export function drawSourceNode(ctx, cx, cy, cellSize, time = 0) {
  const baseR = cellSize * 0.28;
  const pulse = 0.5 + 0.5 * Math.sin(time * 3.2);

  // Outer collar
  ctx.fillStyle = "#0369a1";
  ctx.beginPath();
  ctx.arc(cx, cy, baseR, 0, Math.PI * 2);
  ctx.fill();

  // Pressurized core
  ctx.fillStyle = "#38bdf8";
  ctx.beginPath();
  ctx.arc(cx, cy, baseR * 0.72, 0, Math.PI * 2);
  ctx.fill();

  // Subtle animated ripple ring
  ctx.strokeStyle = `rgba(224, 242, 254, ${0.35 + pulse * 0.4})`;
  ctx.lineWidth = Math.max(1.5, cellSize * 0.025);
  ctx.beginPath();
  ctx.arc(cx, cy, baseR * (0.4 + pulse * 0.22), 0, Math.PI * 2);
  ctx.stroke();

  // Center valve dot
  ctx.fillStyle = "#e0f2fe";
  ctx.beginPath();
  ctx.arc(cx, cy, baseR * 0.2, 0, Math.PI * 2);
  ctx.fill();
}

/**
 * Draws the drain basin/grate marker.
 */
export function drawDrainNode(ctx, cx, cy, cellSize, filled = false) {
  const baseR = cellSize * 0.28;

  // Outer basin rim
  ctx.fillStyle = filled ? "#15803d" : "#334155";
  ctx.beginPath();
  ctx.arc(cx, cy, baseR, 0, Math.PI * 2);
  ctx.fill();

  // Inner basin
  ctx.fillStyle = filled ? "#22c55e" : "#0f172a";
  ctx.beginPath();
  ctx.arc(cx, cy, baseR * 0.74, 0, Math.PI * 2);
  ctx.fill();

  // Grate bars
  ctx.strokeStyle = filled ? "#dcfce7" : "#64748b";
  ctx.lineWidth = Math.max(1.5, cellSize * 0.028);
  ctx.lineCap = "round";
  const barHalf = baseR * 0.42;
  const barOffset = baseR * 0.24;

  ctx.beginPath();
  ctx.moveTo(cx - barHalf, cy - barOffset);
  ctx.lineTo(cx + barHalf, cy - barOffset);
  ctx.moveTo(cx - barHalf, cy);
  ctx.lineTo(cx + barHalf, cy);
  ctx.moveTo(cx - barHalf, cy + barOffset);
  ctx.lineTo(cx + barHalf, cy + barOffset);
  ctx.stroke();
}

/**
 * Renders the board background, all cell borders, and all pipes.
 */
export function renderBoard(ctx, width, height, grid, layout, state = {}) {
  drawBackgroundBoard(ctx, width, height, layout);

  if (!grid || !layout) {
    return;
  }

  const { hoveredCell = null, selectedCell = null, elapsed = 0 } = state;

  grid.forEach((pipe, col, row) => {
    const rect = getCellRect(layout, col, row);
    const isHovered =
      hoveredCell && hoveredCell.col === col && hoveredCell.row === row;
    const isSelected =
      selectedCell && selectedCell.col === col && selectedCell.row === row;

    drawCell(ctx, rect, {
      isHovered,
      isSelected,
      isLocked: Boolean(pipe && pipe.locked),
    });

    drawPipe(ctx, rect, pipe, elapsed);
  });
}
