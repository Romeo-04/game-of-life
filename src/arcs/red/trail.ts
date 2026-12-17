import { follow, random } from '../fx';
import { clamp, out } from '../kit';
import { BONE, chips, COAL, type Crack, cracks, drawChips, drawCracks, RED } from './print';

/** The pointer cracks the paper and chips fall off. A tap is a small punch. */
export function trail(layer: HTMLElement, signal: AbortSignal): void {
  const stars = new Map<number, Crack[]>();
  follow(layer, signal, 0.6, (ctx, marks, taps) => {
    for (let i = 1; i < marks.length; i++) {
      const [a, b] = [marks[i - 1]!, marks[i]!];
      const long = Math.hypot(b.dx, b.dy);
      if (long > 260) continue;
      const fade = clamp(1 - b.age / 0.6);
      const r = random(b.seed);
      const side = b.seed % 2 ? 0.25 : -0.25;
      const twig = [b.x + r(-26, 26), b.y + r(-26, 26)] as const;
      for (const [colour, width] of [[COAL, 6], [BONE, 2]] as const) {
        ctx.globalAlpha = fade;
        ctx.strokeStyle = colour;
        ctx.lineWidth = width * fade;
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo((a.x + b.x) / 2 - b.dy * side, (a.y + b.y) / 2 + b.dx * side);
        ctx.lineTo(b.x, b.y);
        if (b.seed % 3 === 0) ctx.lineTo(...twig);
        ctx.stroke();
      }
      if (long < 3 || b.seed % 2) continue;
      const size = r(3, 9);
      ctx.save();
      ctx.globalAlpha = fade;
      ctx.fillStyle = [BONE, RED, COAL][b.seed % 3]!;
      ctx.translate(b.x + r(-40, 40) * b.age * 2, b.y + r(-10, 10) + 300 * b.age * b.age);
      ctx.rotate(b.seed + b.age * r(-12, 12));
      ctx.beginPath();
      ctx.moveTo(-size, -size * 0.5);
      ctx.lineTo(size, -size * 0.2);
      ctx.lineTo(size * 0.2, size);
      ctx.fill();
      ctx.restore();
    }
    for (const tap of taps) {
      let star = stars.get(tap.seed);
      if (!star) {
        if (stars.size > 8) stars.clear();
        star = cracks(tap.seed, tap.x, tap.y, 92, 8);
        stars.set(tap.seed, star);
      }
      // A ring of halftone dots that gets bigger and thinner.
      const far = 18 + 78 * out(tap.age / 0.5);
      ctx.fillStyle = RED;
      ctx.globalAlpha = clamp(1.4 - tap.age * 2);
      ctx.beginPath();
      for (let gx = -11; gx <= 11; gx++) {
        for (let gy = -11; gy <= 11; gy++) {
          const [x, y] = [gx * 9 + (gy % 2 ? 4.5 : 0), gy * 8];
          const size = clamp(1 - Math.abs(Math.hypot(x, y) - far) / 24) * 4.6 * clamp(1.2 - tap.age * 1.6);
          if (size < 0.4) continue;
          ctx.moveTo(tap.x + x + size, tap.y + y);
          ctx.arc(tap.x + x, tap.y + y, size, 0, 7);
        }
      }
      ctx.fill();
      ctx.globalAlpha = clamp((0.6 - tap.age) * 5);
      drawCracks(ctx, star, out(tap.age / 0.12));
      drawChips(ctx, chips(tap.seed, 14, 0.5), tap.x, tap.y, tap.age, 110, 420, 0.9);
    }
  });
}
