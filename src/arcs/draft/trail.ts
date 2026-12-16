import { follow, random } from '../fx';
import { clamp, INK } from './shared';

/** A graphite line that fades. A tap leaves a star of quick strokes. */
export function trail(layer: HTMLElement, signal: AbortSignal): void {
  follow(layer, signal, 0.7, (ctx, marks, taps) => {
    ctx.strokeStyle = INK;
    ctx.fillStyle = INK;
    ctx.lineCap = 'round';
    for (let pass = 0; pass < 3; pass++) {
      for (let i = 1; i < marks.length; i++) {
        const [a, b] = [marks[i - 1]!, marks[i]!];
        const r = random(b.seed * 7 + pass + Math.floor(b.age * 10));
        ctx.globalAlpha = (1 - b.age / 0.7) * (pass === 0 ? 0.75 : 0.35);
        ctx.lineWidth = pass === 0 ? r(1.2, 2.8) : 0.8;
        ctx.beginPath();
        ctx.moveTo(a.x + r(-1, 1) * pass * 2, a.y + r(-1, 1) * pass * 2);
        ctx.lineTo(b.x + r(-1, 1) * pass * 2, b.y + r(-1, 1) * pass * 2);
        ctx.stroke();
      }
    }
    for (const tap of taps) {
      const shown = random(tap.seed * 31 + Math.floor(tap.age * 12));
      const fixed = random(tap.seed);
      const out = clamp(tap.age / 0.12);
      ctx.globalAlpha = clamp(1.2 - tap.age * 1.7);
      for (let i = 0; i < 15; i++) {
        const a = (i / 15) * Math.PI * 2 + fixed(-0.14, 0.14);
        const from = 12 + fixed(0, 8);
        const to = from + fixed(16, 54) * out;
        ctx.lineWidth = fixed(1, 3.4);
        ctx.beginPath();
        ctx.moveTo(tap.x + Math.cos(a) * from + shown(-1, 1), tap.y + Math.sin(a) * from + shown(-1, 1));
        ctx.lineTo(tap.x + Math.cos(a) * to + shown(-2, 2), tap.y + Math.sin(a) * to + shown(-2, 2));
        ctx.stroke();
      }
      for (let i = 0; i < 14; i++) {
        const a = fixed(0, Math.PI * 2);
        const far = fixed(50, 170) * tap.age;
        ctx.fillRect(tap.x + Math.cos(a) * far, tap.y + Math.sin(a) * far + 190 * tap.age ** 2, fixed(2, 5), 2);
      }
    }
  });
}
