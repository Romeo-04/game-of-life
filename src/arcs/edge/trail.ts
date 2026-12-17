import { follow, random } from '../fx';
import { clamp, out } from '../kit';
import { gleam, sparks } from './cuts';

/** The way the hand moved last. The page turn cuts in this direction. */
export const heading = { angle: -0.42 };
const LIFE = 0.24;

/** The pointer is a blade: a thin arc of light that cools from white to blue. A tap is a cross cut. */
export function trail(layer: HTMLElement, signal: AbortSignal): void {
  follow(layer, signal, LIFE, (ctx, marks, taps) => {
    const last = marks.at(-1);
    // A cut that is too steep leaves no halves that can slide.
    if (last && Math.hypot(last.dx, last.dy) > 6) heading.angle = Math.max(-0.75, Math.min(0.75, Math.atan(last.dy / (last.dx || 0.01))));
    ctx.globalCompositeOperation = 'lighter';
    for (const [size, colour] of [[9, '#0b5fd040'], [4.5, '#14a8ff99'], [1.7, '#ffffff']] as const) {
      ctx.fillStyle = colour;
      const [over, below]: [number, number][][] = [[], []];
      marks.forEach((mark, i) => {
        const ahead = marks[Math.min(i + 1, marks.length - 1)]!;
        const behind = marks[Math.max(i - 1, 0)]!;
        const [dx, dy] = [ahead.x - behind.x, ahead.y - behind.y];
        const far = Math.hypot(dx, dy) || 1;
        const wide = size * (1 - mark.age / LIFE) * Math.sin(Math.PI * Math.min(0.96, (i + 0.3) / marks.length)) * clamp(far / 14);
        over!.push([mark.x - (dy / far) * wide, mark.y + (dx / far) * wide]);
        below!.unshift([mark.x + (dy / far) * wide * 0.25, mark.y - (dx / far) * wide * 0.25]);
      });
      ctx.beginPath();
      for (const [x, y] of [...over!, ...below!]) ctx.lineTo(x, y);
      ctx.fill();
    }
    for (const tap of taps) {
      const turn = random(tap.seed)(-0.25, 0.25);
      for (const [a, wait] of [[-0.7, 0], [0.75, 0.05]] as const) {
        const age = tap.age - wait;
        const cut = { x: tap.x, y: tap.y, a: a + turn };
        gleam(ctx, cut, 150, out(age / 0.3) * 0.8, clamp(age / 0.05), 1.7, clamp(1 - age / 0.28));
        sparks(ctx, cut, 60, age, tap.seed + a, 9, 0.42);
      }
    }
  });
}
