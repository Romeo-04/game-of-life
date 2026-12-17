import { follow, random } from '../fx';
import { clamp, out } from '../kit';

/** One soft puff, drawn once and used many times. */
function puff(colour: string): HTMLCanvasElement {
  const sprite = document.createElement('canvas');
  sprite.width = sprite.height = 64;
  const ctx = sprite.getContext('2d');
  if (!ctx) return sprite;
  const fill = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  fill.addColorStop(0, colour);
  fill.addColorStop(1, `${colour.slice(0, 7)}00`);
  ctx.fillStyle = fill;
  ctx.fillRect(0, 0, 64, 64);
  return sprite;
}

/** Ink smoke that curls behind the pointer. A tap burns a ring. */
export function trail(layer: HTMLElement, signal: AbortSignal): void {
  const dark = puff('#0a0412cc');
  const light = puff('#8f4dff88');
  follow(layer, signal, 0.9, (ctx, marks, taps) => {
    for (const mark of marks) {
      const r = random(mark.seed);
      const age = mark.age / 0.9;
      const curl = mark.seed * 0.7 + mark.age * 5;
      const x = mark.x + Math.cos(curl) * 26 * age + r(-5, 5);
      const y = mark.y + Math.sin(curl) * 18 * age - 46 * age;
      const size = 14 + 54 * age;
      ctx.globalAlpha = (1 - age) * 0.8;
      ctx.drawImage(light, x - size * 0.72, y - size * 0.72, size * 1.44, size * 1.44);
      ctx.drawImage(dark, x - size / 2 + 3, y - size / 2 + 3, size, size);
    }
    for (const tap of taps) {
      const r = random(tap.seed);
      const far = 10 + 64 * out(tap.age / 0.6);
      const fade = clamp(1 - tap.age / 0.75);
      for (const [line, colour] of [[11, '#8f4dff55'], [4, '#b184ff'], [1.4, '#ffffff']] as const) {
        ctx.globalAlpha = fade;
        ctx.strokeStyle = colour;
        ctx.lineWidth = line * fade;
        ctx.beginPath();
        for (let i = 0; i <= 40; i++) {
          const a = (i / 40) * Math.PI * 2;
          const rough = far * (1 + Math.sin(a * 5 + tap.seed) * 0.06 + Math.sin(a * 11 + tap.seed * 2) * 0.05);
          ctx.lineTo(tap.x + Math.cos(a) * rough, tap.y + Math.sin(a) * rough);
        }
        ctx.stroke();
      }
      for (let i = 0; i < 22; i++) {
        const a = r(0, Math.PI * 2);
        const speed = r(30, 130);
        ctx.globalAlpha = clamp(1 - tap.age * r(1, 1.7));
        ctx.fillStyle = i % 4 ? '#b184ff' : '#ffffff';
        ctx.beginPath();
        ctx.arc(tap.x + Math.cos(a) * speed * out(tap.age), tap.y + Math.sin(a) * speed * out(tap.age) - 70 * tap.age * tap.age, r(1, 3.2), 0, 7);
        ctx.fill();
      }
    }
  });
}
