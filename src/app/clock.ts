import type { Clock } from '../game/actions';

/** The player's own date as YYYY-MM-DD. */
function localDate(time: Date): string {
  const two = (n: number) => String(n).padStart(2, '0');
  return `${time.getFullYear()}-${two(time.getMonth() + 1)}-${two(time.getDate())}`;
}

export function clock(): Clock {
  const time = new Date();
  return { now: time.toISOString(), today: localDate(time), newId: () => crypto.randomUUID() };
}

export function msToMidnight(): number {
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1).getTime() - now.getTime();
}
