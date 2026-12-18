import { follow } from '../fx';
import { bits, burst } from './petals';

// Cobalt, violet, rose, coral, gold and back.
const HUES = [[21, 77, 184], [126, 62, 178], [217, 46, 102], [240, 110, 70], [246, 178, 44], [217, 46, 102], [126, 62, 178]] as const;
const bloom = bits(44, 34, 0.4);

function hue(at: number, alpha: number): string {
  const i = Math.floor(at) % HUES.length;
  const [a, b, part] = [HUES[i]!, HUES[(i + 1) % HUES.length]!, at % 1];
  return `rgba(${a.map((v, c) => Math.round(v + (b[c]! - v) * part)).join(',')},${alpha})`;
}

/** A ribbon of wet colour that changes its hue and dries. A tap makes flowers open. */
export function trail(layer: HTMLElement, signal: AbortSignal): void {
  follow(layer, signal, 0.8, (ctx, marks, taps) => {
    ctx.lineCap = 'round';
    for (let i = 1; i < marks.length; i++) {
      const [from, to] = [marks[i - 1]!, marks[i]!];
      if (Math.hypot(to.x - from.x, to.y - from.y) > 260) continue;
      const wet = 1 - to.age / 0.8;
      const body = 5 + 15 * Math.sin(Math.min(1, i / 7) * 1.57) * wet;
      for (const [size, alpha] of [[1.9, 0.14], [1, 0.62], [0.3, 0.5]] as const) {
        ctx.strokeStyle = hue(to.seed * 0.11, alpha * wet);
        ctx.lineWidth = body * size;
        ctx.beginPath();
        ctx.moveTo(from.x, from.y + from.age * from.age * 26);
        ctx.lineTo(to.x, to.y + to.age * to.age * 26);
        ctx.stroke();
      }
    }
    for (const tap of taps) {
      const ring = Math.min(1, tap.age / 0.5);
      ctx.globalAlpha = (1 - ring) * 0.6;
      ctx.fillStyle = hue(tap.seed * 0.61, 1);
      ctx.beginPath();
      for (let i = 0; i <= 36; i++) {
        const a = (i / 36) * 6.283;
        const far = 56 * ring ** 0.4 * (1 + Math.sin(a * 5 + tap.seed) * 0.09 + Math.sin(a * 9 - tap.seed) * 0.06);
        ctx.lineTo(tap.x + Math.cos(a) * far, tap.y + Math.sin(a) * far);
      }
      ctx.fill();
      ctx.globalAlpha = 1;
      burst(ctx, bloom, tap.x, tap.y, 120, tap.age, 0.95, 0.5);
    }
  });
}
