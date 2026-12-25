import { lean, live, paper, random } from '../fx';
import { INK, phase, stroke } from './shared';

/** The drawing never stops: hatching boils, a construction circle comes and goes, eraser dust drifts. */
export function ambient(layer: HTMLElement, signal: AbortSignal): void {
  lean(layer, signal);
  const sheet = paper(layer);
  if (!sheet) return;
  const { ctx, width: w, height: h } = sheet;
  const phone = w < 700;
  // Around the lead, where .scene-lead in src/styles.css stands: at the left on a computer, at the right on a phone.
  const tall = Math.min(h * 0.94, 980);
  const focus = phone ? { x: w * 0.68, y: h * 0.28 } : { x: Math.max(w * 0.01, w / 2 - 720) + tall * 0.35, y: h * 1.03 - tall * 0.6 };
  const seeds = random(44);
  const dust = Array.from({ length: 46 }, () => ({ x: seeds(), y: seeds(), size: seeds(0.8, 3), speed: seeds(0.01, 0.05), turn: seeds(0, 6) }));
  const rough = (cx: number, cy: number, radius: number, r: () => number): [number, number][] =>
    Array.from({ length: 49 }, (_, i) => {
      const a = (i / 45) * Math.PI * 2 - 1.2;
      const far = radius * (1 + (r() - 0.5) * 0.03);
      return [cx + Math.cos(a) * far, cy + Math.sin(a) * far * 1.04];
    });
  live(layer, signal, (time) => {
    const r = random(Math.floor(time * 10) % 4 + 9);
    ctx.clearRect(0, 0, w, h);
    ctx.strokeStyle = INK;
    ctx.lineCap = 'round';
    // Hatching around the lead.
    for (let i = 0; i < 64; i++) {
      const a = r(0, Math.PI * 2);
      const far = h * r(0.42, 1.1);
      const x = focus.x + Math.cos(a) * far * 1.25;
      const y = focus.y + Math.sin(a) * far;
      const long = r(18, 92);
      ctx.globalAlpha = r(0.05, 0.3);
      ctx.lineWidth = r(0.6, 1.8);
      stroke(ctx, [[x, y], [x + long, y - long * 0.72 + r(-4, 4)]]);
    }
    // The circle and its axes, drawn and rubbed out again.
    const beat = time % 6.4;
    const radius = h * (phone ? 0.2 : 0.4);
    const drawn = phase(beat, 0.3, 1.1);
    const rubbed = phase(beat, 4.6, 0.8);
    ctx.save();
    ctx.beginPath();
    ctx.rect(focus.x - radius * 1.5 + rubbed * radius * 3, 0, w, h);
    ctx.clip();
    ctx.globalAlpha = 0.5;
    ctx.lineWidth = 1.4;
    stroke(ctx, rough(focus.x, focus.y, radius, r), drawn);
    ctx.globalAlpha = 0.28;
    stroke(ctx, rough(focus.x + 4, focus.y - 3, radius * 1.03, r), phase(beat, 0.8, 1));
    stroke(ctx, [[focus.x - radius * 1.35, focus.y + r(-2, 2)], [focus.x + radius * 1.35, focus.y + r(-2, 2)]], phase(beat, 1.4, 0.4));
    stroke(ctx, [[focus.x + r(-2, 2), focus.y - radius * 1.3], [focus.x + r(-2, 2), focus.y + radius * 1.3]], phase(beat, 1.7, 0.4));
    ctx.restore();
    ctx.fillStyle = INK;
    for (const d of dust) {
      const x = ((d.x + time * d.speed) % 1) * w;
      const y = ((d.y + time * d.speed * 0.6 + Math.sin(time + d.turn) * 0.01 + 1) % 1) * h;
      ctx.globalAlpha = 0.16 + d.size * 0.12;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(d.turn + time);
      ctx.fillRect(-d.size, -d.size / 3, d.size * 2, d.size * 0.7);
      ctx.restore();
    }
    ctx.globalAlpha = 1;
  }, 12);
}
