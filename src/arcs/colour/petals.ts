import { random } from '../fx';
import { clamp, out } from '../kit';

const PETALS = [['#f7a9c0', '#d95f86'], ['#fff6f2', '#eebfc9'], ['#ef7f9f', '#b93a63'], ['#fffdf6', '#e8d3a8']] as const;

/** One petal that turns in the air. `flip` is the angle of the turn. */
export function petal(ctx: CanvasRenderingContext2D, x: number, y: number, size: number, turn: number, flip: number, kind: number): void {
  const open = Math.cos(flip);
  const [light, shade] = PETALS[kind % PETALS.length]!;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(turn);
  ctx.scale(1, Math.abs(open) * 0.9 + 0.1);
  ctx.fillStyle = open > 0 ? light : shade;
  ctx.beginPath();
  ctx.moveTo(-size, 0);
  ctx.bezierCurveTo(-size * 0.5, -size * 0.85, size * 0.6, -size * 0.8, size, -size * 0.12);
  ctx.lineTo(size * 0.78, 0);
  ctx.lineTo(size, size * 0.14);
  ctx.bezierCurveTo(size * 0.5, size * 0.75, -size * 0.5, size * 0.7, -size, 0);
  ctx.fill();
  ctx.restore();
}

/** One flake of gold leaf. It flashes when it faces the light. */
export function flake(ctx: CanvasRenderingContext2D, x: number, y: number, size: number, turn: number, flip: number): void {
  const face = Math.abs(Math.cos(flip));
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(turn);
  ctx.scale(1, face * 0.9 + 0.1);
  ctx.fillStyle = face > 0.93 ? '#fffbe0' : face > 0.6 ? '#f0bd45' : face > 0.3 ? '#cf9420' : '#8f5f12';
  ctx.beginPath();
  ctx.moveTo(-size, -size * 0.3);
  ctx.lineTo(-size * 0.2, -size * 0.8);
  ctx.lineTo(size * 0.9, -size * 0.4);
  ctx.lineTo(size * 0.6, size * 0.5);
  ctx.lineTo(-size * 0.5, size * 0.7);
  ctx.fill();
  ctx.restore();
}

export interface Bit { a: number; speed: number; size: number; spin: number; flip: number; sway: number; gold: boolean; delay: number; kind: number }
export function bits(seed: number, count: number, gold = 0.45): Bit[] {
  const r = random(seed);
  return Array.from({ length: count }, (_, i) => ({
    a: r(0, 6.283), speed: r(0.12, 1.15), size: r(0, 1) ** 2.2 * 24 + 5, spin: r(-3, 3), flip: r(4, 11),
    sway: r(0, 6.283), gold: r() < gold, delay: r(0, 0.16), kind: i,
  }));
}

/** The bits leave one point in all directions, then the wind takes them. */
export function burst(ctx: CanvasRenderingContext2D, list: Bit[], x: number, y: number, reach: number, age: number, life: number, scale = 1): void {
  for (const bit of list) {
    const t = age - bit.delay;
    if (t <= 0 || t > life) continue;
    const far = out(t / (life * 0.7)) * bit.speed * reach;
    const px = x + Math.cos(bit.a) * far + Math.sin(bit.sway + t * 2.2) * 24 * t + 46 * t * t;
    const py = y + Math.sin(bit.a) * far + (bit.gold ? 34 : 20) * t * t * scale;
    ctx.globalAlpha = clamp((life - t) * 2.2);
    const size = bit.size * scale * (0.5 + 0.5 * out(t * 4));
    if (bit.gold) flake(ctx, px, py, size * 0.6, bit.sway + bit.spin * t, bit.sway + bit.flip * t);
    else petal(ctx, px, py, size, bit.sway + bit.spin * t, bit.sway + bit.flip * 0.6 * t, bit.kind);
  }
  ctx.globalAlpha = 1;
}
