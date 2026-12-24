/**
 * Computes a level score breakdown factoring in remaining time,
 * rotation efficiency, and a fast-solve bonus.
 */
export function calculateLevelScore({
  remainingTime = 0,
  timeLimit = 60,
  moves = 0,
  parMoves = 10,
  fastBonusWindow = 30,
} = {}) {
  const safeRemaining = Math.max(0, remainingTime);
  const safeTimeLimit = Math.max(1, timeLimit);
  const safeMoves = Math.max(0, moves);
  const safePar = Math.max(1, parMoves);

  const basePoints = 500;
  const timeBonus = Math.round(safeRemaining * 15);

  // Full efficiency bonus up to par; scales down smoothly past par.
  const efficiencyBonus =
    safeMoves <= safePar
      ? Math.round(300 + (safePar - safeMoves) * 25)
      : Math.max(0, Math.round(300 - (safeMoves - safePar) * 30));

  const elapsed = safeTimeLimit - safeRemaining;
  const fastBonus = elapsed <= fastBonusWindow ? 250 : 0;

  return {
    basePoints,
    timeBonus,
    efficiencyBonus,
    fastBonus,
    total: basePoints + timeBonus + efficiencyBonus + fastBonus,
  };
}

/**
 * Formats seconds as MM:SS.
 */
export function formatTimer(seconds) {
  const clamped = Math.max(0, Math.ceil(seconds));
  const mins = Math.floor(clamped / 60);
  const secs = clamped % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}
