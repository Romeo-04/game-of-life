import type { Turn } from '../contract';
import { pageTurn, paper, random } from '../fx';
import { clamp, crumbs, DARK, INK, phase, stroke } from './shared';

const ROWS = 9;

/** One zigzag of the pencil fills the screen. The eraser takes it away. */
export const turn: Turn = (stage, swap, options) =>
  pageTurn(stage, swap, options, 0.34, () => {
    const sheet = paper(stage, 'fx-canvas', 1);
    return {
      draw(time) {
        if (!sheet) return;
        const { ctx, width: w, height: h } = sheet;
        const r = random(71);
        const step = h / (ROWS - 1);
        const zigzag = Array.from({ length: ROWS * 2 }, (_, i): [number, number] => [i % 2 ? w * 1.08 : -w * 0.08, (i / 2) * step - step * 0.4 + r(-14, 14)]);
        ctx.globalCompositeOperation = 'source-over';
        ctx.clearRect(0, 0, w, h);
        ctx.lineJoin = 'round';
        ctx.lineCap = 'round';
        const filled = phase(time, 0, 0.3);
        ctx.strokeStyle = DARK;
        ctx.lineWidth = step * 1.5;
        stroke(ctx, zigzag, filled);
        ctx.strokeStyle = INK;
        for (let pass = 0; pass < 13; pass++) {
          const off = (pass - 6) * step * 0.105;
          ctx.globalAlpha = r(0.25, 0.8);
          ctx.lineWidth = r(1.5, 6);
          stroke(ctx, zigzag.map(([x, y]) => [x, y + off + r(-7, 7)]), clamp(filled - pass * 0.004));
        }
        ctx.globalAlpha = 1;
        const rubbed = phase(time, 0.38, 0.3);
        if (rubbed > 0) {
          ctx.globalCompositeOperation = 'destination-out';
          ctx.lineWidth = h * 0.36;
          ctx.strokeStyle = '#000';
          stroke(ctx, [[w * 1.1, -h * 0.02], [-w * 0.1, h * 0.24], [w * 1.1, h * 0.5], [-w * 0.1, h * 0.76], [w * 1.1, h * 1.02]], rubbed);
          ctx.globalCompositeOperation = 'source-over';
        }
        for (let i = 0; i < 4; i++) crumbs(sheet, time, 0.38 + i * 0.07, 90 + i, i % 2 ? 0.8 : 0.2, 0.15 + i * 0.25, i % 2 ? -1 : 1, 22);
      },
    };
  });
