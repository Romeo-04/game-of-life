import type { SceneData } from './contract';
import { pageCopy } from './fx';

export const clamp = (value: number) => Math.max(0, Math.min(1, value));
/** How far `time` is in a part that begins at `start` and takes `length` seconds, 0 to 1. */
export const phase = (time: number, start: number, length: number) => clamp((time - start) / length);
export const mix = (from: number, to: number, amount: number) => from + (to - from) * amount;
export const out = (value: number) => 1 - (1 - clamp(value)) ** 4;
export const smooth = (value: number) => clamp(value) ** 2 * (3 - 2 * clamp(value));

/** Where a point of a picture is on a screen that the picture covers. All values are 0 to 1. */
export function spot(width: number, height: number, at: [number, number], focus: [number, number], size: [number, number] = [1536, 1024]): [number, number] {
  const scale = Math.max(width / size[0], height / size[1]);
  const span = [width / (size[0] * scale), height / (size[1] * scale)] as const;
  return [(at[0] - (1 - span[0]) * focus[0]) / span[0], (at[1] - (1 - span[1]) * focus[1]) / span[1]];
}

/** The numbers that a level scene must show: label and value. */
export function facts(data: SceneData): [string, string][] {
  const rows: [string, string][] = [
    [data.stat, data.fromLevel < data.toLevel ? `${data.fromLevel} → ${data.toLevel}` : `${data.toLevel}`],
    ['Total level', `${data.totalLevel}`],
  ];
  // A replay gives nothing.
  if (data.xp > 0) rows.push(['XP and coins', `+${data.xp}`]);
  return rows;
}

/** A copy of the page that shows, inside a small stage, the part that the stage covers. */
export function under(host: HTMLElement, className = ''): HTMLElement {
  const copy = pageCopy(className);
  const rect = host.getBoundingClientRect();
  Object.assign(copy.style, {
    inset: 'auto', left: `${-rect.left}px`, top: `${-rect.top}px`,
    width: `${document.documentElement.clientWidth}px`, height: `${window.innerHeight}px`,
  });
  return copy;
}
