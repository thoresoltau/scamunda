export interface Grave {
  /** Correct answers in a row, counted only when the card was due. */
  streak: number;
  due: number;
  misses: number;
}

export const DAY = 24 * 60 * 60 * 1000;
const BURY_AT = 2;

/** Returns the next state of a card, or null when it has left (or never entered) the graveyard. */
export function review(grave: Grave | undefined, right: boolean, now: number): Grave | null {
  if (!right) return { streak: 0, due: now, misses: (grave?.misses ?? 0) + 1 };
  if (!grave) return null;
  if (grave.due > now) return grave;
  const streak = grave.streak + 1;
  return streak >= BURY_AT ? null : { ...grave, streak, due: now + DAY };
}
