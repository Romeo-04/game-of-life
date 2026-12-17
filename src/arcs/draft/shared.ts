import { art, type SceneData } from '../contract';
import { pageCopy, picture, random, type Paper } from '../fx';
import { el } from '../run';

export const INK = '#e5e1d8';
export const DARK = '#141414';
export const clamp = (value: number) => Math.max(0, Math.min(1, value));
export const phase = (time: number, start: number, length: number) => clamp((time - start) / length);
export const stepped = (time: number) => Math.floor(time * 10) / 10;
export const asset = (file: string) => art(`draft/${file}.webp`);
export const image = (className: string, file: string) => picture(className, asset(file));

export function scene(stage: HTMLElement): HTMLElement {
  const root = el('draft-scene');
  stage.append(root);
  return root;
}

export function score(data: SceneData): HTMLElement {
  const row = el('draft-score');
  const values: [string, string][] = [
    [data.stat, `${data.fromLevel} → ${data.toLevel}`],
    ['Total level', String(data.totalLevel)],
  ];
  if (data.xp > 0) values.push(['XP / coins', `+${data.xp} / +${data.coins}`]);
  for (const [label, value] of values) {
    const item = el('draft-score-item', label);
    item.append(el('draft-score-value', value, 'strong'));
    row.append(item);
  }
  return row;
}

// Quest scenes use a viewport copy offset behind the small panel's window.
export function snapshot(host: HTMLElement): HTMLElement {
  const frame = el('draft-page');
  const copy = pageCopy('draft-page-copy');
  const rect = host.getBoundingClientRect();
  Object.assign(copy.style, {
    left: `${-rect.left}px`, top: `${-rect.top}px`,
    width: `${document.documentElement.clientWidth}px`, height: `${window.innerHeight}px`,
  });
  frame.append(copy);
  host.append(frame);
  return frame;
}

export function rubbedPage(host: HTMLElement, rows = 8): (progress: number) => void {
  const frames = Array.from({ length: rows }, () => snapshot(host));
  return (progress) => {
    frames.forEach((frame, i) => {
      const p = clamp(progress * rows - i);
      const top = (i / rows) * 100;
      const bottom = ((i + 1) / rows) * 100 + 0.05;
      const edge = p * 114 - 7;
      frame.style.visibility = p >= 1 ? 'hidden' : 'visible';
      frame.style.clipPath = i % 2 === 0
        ? `polygon(${Math.max(0, edge - 6)}% ${top}%, 100% ${top}%, 100% ${bottom}%, ${Math.max(0, edge + 6)}% ${bottom}%)`
        : `polygon(0 ${top}%, ${Math.min(100, 100 - edge + 6)}% ${top}%, ${Math.min(100, 100 - edge - 6)}% ${bottom}%, 0 ${bottom}%)`;
    });
  };
}

export function stroke(ctx: CanvasRenderingContext2D, points: readonly (readonly [number, number])[], progress = 1): void {
  const first = points[0];
  if (!first || progress <= 0) return;
  const end = clamp(progress) * (points.length - 1);
  ctx.beginPath();
  ctx.moveTo(...first);
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1]!;
    const b = points[i]!;
    const part = clamp(end - i + 1);
    ctx.lineTo(a[0] + (b[0] - a[0]) * part, a[1] + (b[1] - a[1]) * part);
    if (part < 1) break;
  }
  ctx.stroke();
}

export function crumbs(surface: Paper, time: number, start: number, seed: number, x: number, y: number, direction = 1, count = 36): void {
  const { ctx, width, height } = surface;
  const r = random(seed);
  for (let i = 0; i < count; i++) {
    const delay = r(0, 0.18);
    const vx = r(45, 330) * direction;
    const vy = r(-210, 70);
    const size = r(1, 4);
    const age = stepped(time) - start - delay;
    if (age < 0 || age > 1.2) continue;
    ctx.globalAlpha = clamp(1 - age / 1.2) * 0.8;
    ctx.fillStyle = INK;
    ctx.save();
    ctx.translate(x * width + vx * age, y * height + vy * age + 220 * age * age);
    ctx.rotate(i * 1.9 + age * 4);
    ctx.fillRect(-size / 2, -size / 2, size, size * 0.55);
    ctx.restore();
  }
  ctx.globalAlpha = 1;
}

export function hatch(surface: Paper, time: number, amount: number, seed: number): void {
  const { ctx, width, height } = surface;
  const r = random(seed + Math.floor(time * 10));
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1;
  ctx.globalAlpha = 0.5;
  for (let i = 0; i < 70 * amount; i++) {
    const x = r(-0.1, 1.1) * width;
    const y = r(0, 1) * height;
    const length = r(20, 110);
    const direction = i % 3 === 0 ? -1 : 1;
    stroke(ctx, [[x, y], [x + length * direction, y - length * 0.6]]);
  }
  ctx.globalAlpha = 1;
}
