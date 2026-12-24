/**
 * Explicit finite state machine for game flow:
 * START -> PLAYING -> LEVEL_COMPLETE / GAME_OVER / VICTORY
 */

export const GAME_STATE = Object.freeze({
  START: "START",
  PLAYING: "PLAYING",
  LEVEL_COMPLETE: "LEVEL_COMPLETE",
  GAME_OVER: "GAME_OVER",
  VICTORY: "VICTORY",
});

const ALLOWED_TRANSITIONS = Object.freeze({
  [GAME_STATE.START]: Object.freeze([GAME_STATE.PLAYING]),
  [GAME_STATE.PLAYING]: Object.freeze([
    GAME_STATE.PLAYING,
    GAME_STATE.LEVEL_COMPLETE,
    GAME_STATE.GAME_OVER,
    GAME_STATE.VICTORY,
  ]),
  [GAME_STATE.LEVEL_COMPLETE]: Object.freeze([
    GAME_STATE.PLAYING,
    GAME_STATE.START,
  ]),
  [GAME_STATE.GAME_OVER]: Object.freeze([
    GAME_STATE.PLAYING,
    GAME_STATE.START,
  ]),
  [GAME_STATE.VICTORY]: Object.freeze([
    GAME_STATE.PLAYING,
    GAME_STATE.START,
  ]),
});

export function createStateMachine(initialState = GAME_STATE.START, onChange = null) {
  if (!(initialState in ALLOWED_TRANSITIONS)) {
    throw new RangeError(`Invalid initial state: "${initialState}".`);
  }

  let current = initialState;

  function canTransition(nextState) {
    const allowed = ALLOWED_TRANSITIONS[current];
    return Boolean(allowed && allowed.includes(nextState));
  }

  function transition(nextState) {
    if (!canTransition(nextState)) {
      return false;
    }
    const prev = current;
    current = nextState;
    if (typeof onChange === "function") {
      onChange(current, prev);
    }
    return true;
  }

  function reset(nextState = GAME_STATE.START) {
    if (!(nextState in ALLOWED_TRANSITIONS)) {
      throw new RangeError(`Invalid state: "${nextState}".`);
    }
    const prev = current;
    current = nextState;
    if (typeof onChange === "function") {
      onChange(current, prev);
    }
    return current;
  }

  return {
    getState: () => current,
    is: (state) => current === state,
    canTransition,
    transition,
    reset,
  };
}
