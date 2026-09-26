/**
 * Auth rules shared by the client, the server actions and the setup CLI.
 * Single source of truth — do not re-declare these values elsewhere.
 */

export const PIN_LENGTH = 6;

export const PIN_REGEX = new RegExp(`^\\d{${PIN_LENGTH}}$`);

/**
 * Progressive lockout thresholds.
 * 3 wrong  -> 30s
 * 5 wrong  -> 5 min
 * 7 wrong  -> 15 min
 * 10 wrong -> 1 hr
 */
export function computeLockout(attempts: number): number | null {
  if (attempts >= 10) return Date.now() + 60 * 60 * 1000;
  if (attempts >= 7) return Date.now() + 15 * 60 * 1000;
  if (attempts >= 5) return Date.now() + 5 * 60 * 1000;
  if (attempts >= 3) return Date.now() + 30 * 1000;
  return null;
}
