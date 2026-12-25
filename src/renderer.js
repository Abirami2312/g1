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
 * Draws a pressure valve switch tile that opens matching gate tiles when
 * connected to the water source.
 */
export function drawValveNode(ctx, cx, cy, cellSize, active = false, time = 0) {
  const baseR = cellSize * 0.27;
  const ringR = baseR * 0.72;

  ctx.save();
  ctx.translate(cx, cy);

  // Outer brass/amber collar
  ctx.fillStyle = active ? "#15803d" : "#92400e";
  ctx.beginPath();
  ctx.arc(0, 0, baseR, 0, Math.PI * 2);
  ctx.fill();

  // Rotating valve wheel spokes (gentle spin while pressurized)
  ctx.save();
  if (active) {
    ctx.rotate(time * 2.2);
  }
  ctx.strokeStyle = active ? "#86efac" : "#fbbf24";
  ctx.lineWidth = Math.max(2, cellSize * 0.04);
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.arc(0, 0, ringR, 0, Math.PI * 2);
  ctx.stroke();

  ctx.beginPath();
  for (let i = 0; i < 4; i += 1) {
    const a = (i * Math.PI) / 2;
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos(a) * ringR, Math.sin(a) * ringR);
  }
  ctx.stroke();
  ctx.restore();

  // Center cap
  ctx.fillStyle = active ? "#dcfce7" : "#fef3c7";
  ctx.beginPath();
  ctx.arc(0, 0, baseR * 0.24, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

/**
 * Draws a controlled gate latch across a pipe segment. Closed gates block
 * flow until their matching valve channel is activated.
 */
export function drawGateOverlay(ctx, cx, cy, cellSize, open = false) {
  const half = cellSize * 0.22;

  ctx.save();
  ctx.translate(cx, cy);

  // Gate housing frame
  traceRoundedRect(ctx, -half, -half, half * 2, half * 2, Math.max(4, cellSize * 0.06));
  ctx.fillStyle = open ? "rgba(21, 128, 61, 0.28)" : "#292014";
  ctx.fill();
  ctx.strokeStyle = open ? "#4ade80" : "#f59e0b";
  ctx.lineWidth = Math.max(2, cellSize * 0.032);
  ctx.stroke();

  if (!open) {
    // Closed barrier diagonal bars
    ctx.strokeStyle = "#fbbf24";
    ctx.lineWidth = Math.max(2, cellSize * 0.035);
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(-half * 0.55, -half * 0.55);
    ctx.lineTo(half * 0.55, half * 0.55);
    ctx.moveTo(half * 0.55, -half * 0.55);
    ctx.lineTo(-half * 0.55, half * 0.55);
    ctx.stroke();
  } else {
    // Open indicator dot
    ctx.fillStyle = "#86efac";
    ctx.beginPath();
    ctx.arc(0, 0, Math.max(3, cellSize * 0.055), 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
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
 * Draws a pressure valve switch tile that opens matching gate tiles when
 * connected to the water source.
 */
export function drawValveNode(ctx, cx, cy, cellSize, active = false, time = 0) {
  const baseR = cellSize * 0.27;
  const ringR = baseR * 0.72;

  ctx.save();
  ctx.translate(cx, cy);

  // Outer brass/amber collar
  ctx.fillStyle = active ? "#15803d" : "#92400e";
  ctx.beginPath();
  ctx.arc(0, 0, baseR, 0, Math.PI * 2);
  ctx.fill();

  // Rotating valve wheel spokes (gentle spin while pressurized)
  ctx.save();
  if (active) {
    ctx.rotate(time * 2.2);
  }
  ctx.strokeStyle = active ? "#86efac" : "#fbbf24";
  ctx.lineWidth = Math.max(2, cellSize * 0.04);
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.arc(0, 0, ringR, 0, Math.PI * 2);
  ctx.stroke();

  ctx.beginPath();
  for (let i = 0; i < 4; i += 1) {
    const a = (i * Math.PI) / 2;
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos(a) * ringR, Math.sin(a) * ringR);
  }
  ctx.stroke();
  ctx.restore();

  // Center cap
  ctx.fillStyle = active ? "#dcfce7" : "#fef3c7";
  ctx.beginPath();
  ctx.arc(0, 0, baseR * 0.24, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

/**
 * Draws a controlled gate latch across a pipe segment. Closed gates block
 * flow until their matching valve channel is activated.
 */
export function drawGateOverlay(ctx, cx, cy, cellSize, open = false) {
  const half = cellSize * 0.22;

  ctx.save();
  ctx.translate(cx, cy);

  // Gate housing frame
  traceRoundedRect(ctx, -half, -half, half * 2, half * 2, Math.max(4, cellSize * 0.06));
  ctx.fillStyle = open ? "rgba(21, 128, 61, 0.28)" : "#292014";
  ctx.fill();
  ctx.strokeStyle = open ? "#4ade80" : "#f59e0b";
  ctx.lineWidth = Math.max(2, cellSize * 0.032);
  ctx.stroke();

  if (!open) {
    // Closed barrier diagonal bars
    ctx.strokeStyle = "#fbbf24";
    ctx.lineWidth = Math.max(2, cellSize * 0.035);
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(-half * 0.55, -half * 0.55);
    ctx.lineTo(half * 0.55, half * 0.55);
    ctx.moveTo(half * 0.55, -half * 0.55);
    ctx.lineTo(-half * 0.55, half * 0.55);
    ctx.stroke();
  } else {
    // Open indicator dot
    ctx.fillStyle = "#86efac";
    ctx.beginPath();
    ctx.arc(0, 0, Math.max(3, cellSize * 0.055), 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function lerpColor(hexA, hexB, t) {
  const k = Math.max(0, Math.min(1, t));
  const a = parseInt(hexA.slice(1), 16);
  const b = parseInt(hexB.slice(1), 16);
  const r = Math.round(lerp((a >> 16) & 0xff, (b >> 16) & 0xff, k));
  const g = Math.round(lerp((a >> 8) & 0xff, (b >> 8) & 0xff, k));
  const bl = Math.round(lerp(a & 0xff, b & 0xff, k));
  return `rgb(${r}, ${g}, ${bl})`;
}

/**
 * Draws a flanged collar where a pipe arm meets a cell edge.
 */
function drawFlange(ctx, cx, cy, half, dir, width, fillProgress) {
  const flangeThickness = Math.max(4, width * 0.12);
  const flangeSpan = width * 0.36;
  const color = lerpColor("#94a3b8", "#7dd3fc", fillProgress);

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
  const fillProgress =
    typeof pipe.fillProgress === "number"
      ? pipe.fillProgress
      : pipe.filled
        ? 1
        : 0;
  const { cx, cy, width } = rect;
  const half = width * 0.5;
  const outerW = Math.max(10, width * 0.28);
  const sheenW = Math.max(6, width * 0.2);
  const innerW = Math.max(4, width * 0.12);

  const outerColor = lerpColor("#475569", "#0284c7", fillProgress);
  const sheenColor = lerpColor("#64748b", "#38bdf8", fillProgress);
  const innerColor = lerpColor("#1e293b", "#0ea5e9", fillProgress);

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

  // Base casing, metallic sheen, and inner channel with smooth color shift
  strokeArms(outerColor, outerW);
  strokeArms(sheenColor, sheenW);
  strokeArms(innerColor, innerW);

  // Center joint hub
  ctx.fillStyle = outerColor;
  ctx.beginPath();
  ctx.arc(cx, cy, outerW * 0.5, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = sheenColor;
  ctx.beginPath();
  ctx.arc(cx, cy, sheenW * 0.5, 0, Math.PI * 2);
  ctx.fill();

  // Inner channel cap at the hub
  ctx.fillStyle = innerColor;
  ctx.beginPath();
  ctx.arc(cx, cy, innerW * 0.5, 0, Math.PI * 2);
  ctx.fill();

  // Animated flowing water dashes & subtle bubble particles
  if (fillProgress > 0.05) {
    const dashLen = Math.max(5, width * 0.12);
    const gapLen = Math.max(6, width * 0.14);
    const flowSpeed = width * 0.55;

    ctx.save();
    ctx.globalAlpha = Math.min(1, fillProgress * 1.15);
    ctx.strokeStyle = "rgba(224, 242, 254, 0.72)";
    ctx.lineWidth = Math.max(2, innerW * 0.5);
    ctx.lineCap = "round";
    ctx.setLineDash([dashLen, gapLen]);
    ctx.lineDashOffset = -time * flowSpeed;
    ctx.beginPath();
    for (const [flag, dx, dy] of dirs) {
      if (hasPort(basePorts, flag)) {
        ctx.moveTo(cx, cy);
        ctx.lineTo(cx + dx, cy + dy);
      }
    }
    ctx.stroke();
    ctx.setLineDash([]);

    // Lightweight bubble particles traveling outward along each active arm
    const bubbleRadius = Math.max(1.5, innerW * 0.24);
    ctx.fillStyle = "rgba(240, 249, 255, 0.85)";
    for (let i = 0; i < dirs.length; i += 1) {
      const [flag, dx, dy] = dirs[i];
      if (!hasPort(basePorts, flag)) {
        continue;
      }
      for (let b = 0; b < 2; b += 1) {
        const phase = (time * 0.85 + b * 0.5 + i * 0.23) % 1;
        const bx = cx + dx * phase;
        const by = cy + dy * phase;
        ctx.beginPath();
        ctx.arc(bx, by, bubbleRadius * (0.7 + 0.3 * Math.sin(phase * Math.PI)), 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  // Port edge flanges
  for (const [flag] of dirs) {
    if (hasPort(basePorts, flag)) {
      drawFlange(ctx, cx, cy, half, flag, width, fillProgress);
    }
  }

  ctx.restore();

  // Special overlays for source, drain, valve, and gate (kept upright)
  if (pipe.type === PIPE_TYPE.SOURCE) {
    drawSourceNode(ctx, cx, cy, width, time);
  } else if (pipe.type === PIPE_TYPE.DRAIN) {
    drawDrainNode(ctx, cx, cy, width, fillProgress > 0.6);
  } else if (pipe.type === PIPE_TYPE.VALVE) {
    drawValveNode(ctx, cx, cy, width, pipe.filled, time);
  } else if (pipe.type === PIPE_TYPE.GATE) {
    drawGateOverlay(ctx, cx, cy, width, Boolean(pipe.open));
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
 * Draws a pressure valve switch tile that opens matching gate tiles when
 * connected to the water source.
 */
export function drawValveNode(ctx, cx, cy, cellSize, active = false, time = 0) {
  const baseR = cellSize * 0.27;
  const ringR = baseR * 0.72;

  ctx.save();
  ctx.translate(cx, cy);

  // Outer brass/amber collar
  ctx.fillStyle = active ? "#15803d" : "#92400e";
  ctx.beginPath();
  ctx.arc(0, 0, baseR, 0, Math.PI * 2);
  ctx.fill();

  // Rotating valve wheel spokes (gentle spin while pressurized)
  ctx.save();
  if (active) {
    ctx.rotate(time * 2.2);
  }
  ctx.strokeStyle = active ? "#86efac" : "#fbbf24";
  ctx.lineWidth = Math.max(2, cellSize * 0.04);
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.arc(0, 0, ringR, 0, Math.PI * 2);
  ctx.stroke();

  ctx.beginPath();
  for (let i = 0; i < 4; i += 1) {
    const a = (i * Math.PI) / 2;
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos(a) * ringR, Math.sin(a) * ringR);
  }
  ctx.stroke();
  ctx.restore();

  // Center cap
  ctx.fillStyle = active ? "#dcfce7" : "#fef3c7";
  ctx.beginPath();
  ctx.arc(0, 0, baseR * 0.24, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

/**
 * Draws a controlled gate latch across a pipe segment. Closed gates block
 * flow until their matching valve channel is activated.
 */
export function drawGateOverlay(ctx, cx, cy, cellSize, open = false) {
  const half = cellSize * 0.22;

  ctx.save();
  ctx.translate(cx, cy);

  // Gate housing frame
  traceRoundedRect(ctx, -half, -half, half * 2, half * 2, Math.max(4, cellSize * 0.06));
  ctx.fillStyle = open ? "rgba(21, 128, 61, 0.28)" : "#292014";
  ctx.fill();
  ctx.strokeStyle = open ? "#4ade80" : "#f59e0b";
  ctx.lineWidth = Math.max(2, cellSize * 0.032);
  ctx.stroke();

  if (!open) {
    // Closed barrier diagonal bars
    ctx.strokeStyle = "#fbbf24";
    ctx.lineWidth = Math.max(2, cellSize * 0.035);
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(-half * 0.55, -half * 0.55);
    ctx.lineTo(half * 0.55, half * 0.55);
    ctx.moveTo(half * 0.55, -half * 0.55);
    ctx.lineTo(-half * 0.55, half * 0.55);
    ctx.stroke();
  } else {
    // Open indicator dot
    ctx.fillStyle = "#86efac";
    ctx.beginPath();
    ctx.arc(0, 0, Math.max(3, cellSize * 0.055), 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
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

/**
 * Draws a centered completion overlay card over the solved board.
 */
export function drawLevelCompleteOverlay(
  ctx,
  width,
  height,
  { level, moves, timeSeconds, hasNextLevel, score = null, totalScore = 0 }
) {
  ctx.save();

  ctx.fillStyle = "rgba(11, 16, 24, 0.58)";
  ctx.fillRect(0, 0, width, height);

  const cardW = Math.min(440, width - 48);
  const cardH = score ? 290 : 210;
  const cardX = (width - cardW) * 0.5;
  const cardY = (height - cardH) * 0.5;

  traceRoundedRect(ctx, cardX, cardY, cardW, cardH, 16);
  ctx.fillStyle = "#111927";
  ctx.fill();
  ctx.strokeStyle = "#22c55e";
  ctx.lineWidth = 2.5;
  ctx.stroke();

  ctx.textAlign = "center";
  ctx.textBaseline = "middle";

  ctx.fillStyle = "#4ade80";
  ctx.font = "700 28px system-ui, -apple-system, sans-serif";
  ctx.fillText(`Level ${level} Complete!`, width * 0.5, cardY + 48);

  ctx.fillStyle = "#e6edf3";
  ctx.font = "500 15px ui-monospace, SFMono-Regular, Menlo, monospace";
  ctx.fillText(
    `Moves: ${moves}   •   Time: ${timeSeconds.toFixed(1)}s`,
    width * 0.5,
    cardY + 86
  );

  if (score) {
    const rows = [
      ["Base", `+${score.basePoints}`],
      ["Time Bonus", `+${score.timeBonus}`],
      ["Efficiency", `+${score.efficiencyBonus}`],
      ["Fast Solve", score.fastBonus > 0 ? `+${score.fastBonus}` : "+0"],
    ];

    ctx.font = "14px ui-monospace, SFMono-Regular, Menlo, monospace";
    rows.forEach(([label, value], i) => {
      const y = cardY + 122 + i * 22;
      ctx.textAlign = "left";
      ctx.fillStyle = "rgba(230, 237, 243, 0.72)";
      ctx.fillText(label, cardX + 56, y);
      ctx.textAlign = "right";
      ctx.fillStyle =
        label === "Fast Solve" && score.fastBonus > 0 ? "#fbbf24" : "#e6edf3";
      ctx.fillText(value, cardX + cardW - 56, y);
    });

    ctx.textAlign = "center";
    ctx.fillStyle = "#38bdf8";
    ctx.font = "700 18px ui-monospace, SFMono-Regular, Menlo, monospace";
    ctx.fillText(
      `+${score.total} pts  (Total: ${totalScore})`,
      width * 0.5,
      cardY + 220
    );
  }

  ctx.textAlign = "center";
  ctx.fillStyle = "rgba(230, 237, 243, 0.72)";
  ctx.font = "14px system-ui, -apple-system, sans-serif";
  const actionLabel = hasNextLevel
    ? "Click or press Enter for Next Level  •  R: Replay"
    : "Click or press Enter to Restart  •  R: Replay";
  ctx.fillText(actionLabel, width * 0.5, cardY + cardH - 30);

  ctx.restore();
}

/**
 * Draws a centered timeout overlay card when the countdown reaches zero.
 */
export function drawTimeUpOverlay(ctx, width, height, { level, totalScore = 0 }) {
  ctx.save();

  ctx.fillStyle = "rgba(11, 16, 24, 0.62)";
  ctx.fillRect(0, 0, width, height);

  const cardW = Math.min(420, width - 48);
  const cardH = 200;
  const cardX = (width - cardW) * 0.5;
  const cardY = (height - cardH) * 0.5;

  traceRoundedRect(ctx, cardX, cardY, cardW, cardH, 16);
  ctx.fillStyle = "#1a1319";
  ctx.fill();
  ctx.strokeStyle = "#ef4444";
  ctx.lineWidth = 2.5;
  ctx.stroke();

  ctx.textAlign = "center";
  ctx.textBaseline = "middle";

  ctx.fillStyle = "#f87171";
  ctx.font = "700 28px system-ui, -apple-system, sans-serif";
  ctx.fillText("Time's Up!", width * 0.5, cardY + 56);

  ctx.fillStyle = "#e6edf3";
  ctx.font = "500 15px ui-monospace, SFMono-Regular, Menlo, monospace";
  ctx.fillText(
    `Level ${level}  •  Total Score: ${totalScore}`,
    width * 0.5,
    cardY + 104
  );

  ctx.fillStyle = "rgba(230, 237, 243, 0.72)";
  ctx.font = "14px system-ui, -apple-system, sans-serif";
  ctx.fillText(
    "Click or press Enter / R to Retry",
    width * 0.5,
    cardY + 154
  );

  ctx.restore();
}

/**
 * Draws the START state overlay over the board.
 */
export function drawStartOverlay(ctx, width, height, { level, cols, rows }) {
  ctx.save();

  ctx.fillStyle = "rgba(11, 16, 24, 0.62)";
  ctx.fillRect(0, 0, width, height);

  const cardW = Math.min(440, width - 48);
  const cardH = 220;
  const cardX = (width - cardW) * 0.5;
  const cardY = (height - cardH) * 0.5;

  traceRoundedRect(ctx, cardX, cardY, cardW, cardH, 16);
  ctx.fillStyle = "#111927";
  ctx.fill();
  ctx.strokeStyle = "#38bdf8";
  ctx.lineWidth = 2.5;
  ctx.stroke();

  ctx.textAlign = "center";
  ctx.textBaseline = "middle";

  ctx.fillStyle = "#38bdf8";
  ctx.font = "700 32px system-ui, -apple-system, sans-serif";
  ctx.fillText("Pipe Flow", width * 0.5, cardY + 58);

  ctx.fillStyle = "rgba(230, 237, 243, 0.8)";
  ctx.font = "15px system-ui, -apple-system, sans-serif";
  ctx.fillText(
    `Connect the source to the drain • Level ${level} (${cols}×${rows})`,
    width * 0.5,
    cardY + 112
  );

  ctx.fillStyle = "#e6edf3";
  ctx.font = "600 15px system-ui, -apple-system, sans-serif";
  ctx.fillText("Click or press Enter to Start", width * 0.5, cardY + 168);

  ctx.restore();
}

/**
 * Draws the VICTORY overlay after completing the final level.
 */
export function drawVictoryOverlay(
  ctx,
  width,
  height,
  { totalScore = 0, totalMoves = 0, levelsCleared = 0 }
) {
  ctx.save();

  ctx.fillStyle = "rgba(11, 16, 24, 0.64)";
  ctx.fillRect(0, 0, width, height);

  const cardW = Math.min(440, width - 48);
  const cardH = 240;
  const cardX = (width - cardW) * 0.5;
  const cardY = (height - cardH) * 0.5;

  traceRoundedRect(ctx, cardX, cardY, cardW, cardH, 16);
  ctx.fillStyle = "#111927";
  ctx.fill();
  ctx.strokeStyle = "#fbbf24";
  ctx.lineWidth = 2.5;
  ctx.stroke();

  ctx.textAlign = "center";
  ctx.textBaseline = "middle";

  ctx.fillStyle = "#fbbf24";
  ctx.font = "700 32px system-ui, -apple-system, sans-serif";
  ctx.fillText("Victory!", width * 0.5, cardY + 58);

  ctx.fillStyle = "#e6edf3";
  ctx.font = "600 16px ui-monospace, SFMono-Regular, Menlo, monospace";
  ctx.fillText(
    `Final Score: ${totalScore}`,
    width * 0.5,
    cardY + 108
  );

  ctx.fillStyle = "rgba(230, 237, 243, 0.72)";
  ctx.font = "14px ui-monospace, SFMono-Regular, Menlo, monospace";
  ctx.fillText(
    `Levels: ${levelsCleared}  •  Total Moves: ${totalMoves}`,
    width * 0.5,
    cardY + 142
  );

  ctx.fillStyle = "rgba(230, 237, 243, 0.85)";
  ctx.font = "14px system-ui, -apple-system, sans-serif";
  ctx.fillText("Click or press Enter to Play Again", width * 0.5, cardY + 194);

  ctx.restore();
}

/**
 * Draws a small directional chevron arrow centered at (x, y) pointing right
 * rotated by `angleRad`.
 */
function drawChevron(ctx, x, y, size, angleRad, color) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angleRad);
  ctx.strokeStyle = color;
  ctx.lineWidth = Math.max(2, size * 0.28);
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.beginPath();
  ctx.moveTo(-size * 0.45, -size * 0.5);
  ctx.lineTo(size * 0.45, 0);
  ctx.lineTo(-size * 0.45, size * 0.5);
  ctx.stroke();
  ctx.restore();
}

/**
 * Draws subtle diegetic guidance for Level 1:
 * - Animated flow direction arrows leaving the source and entering the drain
 * - Pulsing highlight & short "Tap to Rotate" prompt on the first interactive
 *   pipe until the player makes their first move.
 */
export function drawLevelOneGuidance(
  ctx,
  layout,
  { elapsed = 0, moves = 0, sourceCell = { col: 0, row: 1 }, firstPipeCell = { col: 1, row: 1 }, drainCell = { col: 4, row: 3 } } = {}
) {
  if (!layout) {
    return;
  }

  const pulse = 0.5 + 0.5 * Math.sin(elapsed * 4.2);
  const drift = Math.sin(elapsed * 3.6) * Math.max(2, layout.cellSize * 0.03);
  const chevronSize = Math.max(7, layout.cellSize * 0.11);

  // Subtle outgoing arrow from source into the first pipe
  const srcRect = getCellRect(layout, sourceCell.col, sourceCell.row);
  drawChevron(
    ctx,
    srcRect.x + srcRect.width + layout.gap * 0.5 + drift,
    srcRect.cy,
    chevronSize,
    0,
    `rgba(125, 211, 252, ${0.48 + pulse * 0.4})`
  );

  // Subtle incoming arrow into drain from its left neighbor
  const drainRect = getCellRect(layout, drainCell.col, drainCell.row);
  drawChevron(
    ctx,
    drainRect.x - layout.gap * 0.5 + drift,
    drainRect.cy,
    chevronSize,
    0,
    `rgba(74, 222, 128, ${0.4 + pulse * 0.38})`
  );

  // Show pulsing highlight + "Tap to Rotate" prompt until the first rotation
  if (moves === 0) {
    const firstRect = getCellRect(layout, firstPipeCell.col, firstPipeCell.row);
    const radius = Math.max(6, Math.floor(firstRect.width * 0.1));
    const expand = 3 + pulse * 4;

    ctx.save();
    traceRoundedRect(
      ctx,
      firstRect.x - expand,
      firstRect.y - expand,
      firstRect.width + expand * 2,
      firstRect.height + expand * 2,
      radius + 3
    );
    ctx.strokeStyle = `rgba(125, 211, 252, ${0.45 + pulse * 0.5})`;
    ctx.lineWidth = 2.5;
    ctx.stroke();

    // Floating prompt pill above the first interactive pipe
    const label = "Tap to Rotate";
    ctx.font = "600 13px system-ui, -apple-system, sans-serif";
    const textW = ctx.measureText(label).width;
    const pillW = textW + 20;
    const pillH = 26;
    const pillX = firstRect.cx - pillW * 0.5;
    const pillY = firstRect.y - pillH - 12 - pulse * 2;

    traceRoundedRect(ctx, pillX, pillY, pillW, pillH, 13);
    ctx.fillStyle = "rgba(15, 23, 36, 0.92)";
    ctx.fill();
    ctx.strokeStyle = "rgba(125, 211, 252, 0.75)";
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.fillStyle = "#e0f2fe";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(label, firstRect.cx, pillY + pillH * 0.5);
    ctx.restore();
  }
}
