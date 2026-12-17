import type { Turn } from '../contract';
import { pageCopy, pageTurn, paper } from '../fx';
import { out, phase } from '../kit';
import { el } from '../run';
import { flames, gleam, slice, sparks, type Cut } from './cuts';
import { heading } from './trail';

/** One cut in the direction of the hand. The old page slides off in two halves. */
export const turn: Turn = (stage, swap, options) =>
  pageTurn(stage, swap, options, 0, () => {
    const root = el('edge-turn');
    // An empty stage is hidden and has no size.
    stage.append(root);
    const { clientWidth: w, clientHeight: h } = root;
    const cut: Cut = { x: w / 2, y: h / 2, a: heading.angle };
    const long = Math.hypot(w, h) * 1.1;
    const halves = slice(w, h, [cut]).map((piece) => {
      const node = pageCopy('edge-piece');
      node.style.clipPath = piece.clip;
      node.append(el('edge-piece-shade'));
      root.append(node);
      return { node, side: piece.sides[0]! };
    });
    const sheet = paper(root, 'edge-fill', 1);
    return {
      draw(time) {
        const go = phase(time, 0.16, 0.48) ** 2.4;
        for (const { node, side } of halves) {
          const along = side * (5 * out(phase(time, 0.06, 0.05)) + go * long * 0.4);
          const apart = side * go * h * 0.75;
          node.style.transform = `translate3d(${Math.cos(cut.a) * along - Math.sin(cut.a) * apart}px,${Math.sin(cut.a) * along + Math.cos(cut.a) * apart}px,0) rotate(${side * go * 7}deg)`;
          (node.lastElementChild as HTMLElement).style.opacity = String(0.3 * phase(time, 0, 0.1) + go * 0.3);
        }
        if (!sheet) return;
        sheet.ctx.clearRect(0, 0, w, h);
        gleam(sheet.ctx, cut, long, phase(time, 0.3, 0.3), phase(time, 0, 0.07), 5 + phase(time, 0.12, 0.15) * 7, 1 - phase(time, 0.36, 0.3));
        flames(sheet.ctx, cut, long, h * 0.22 * phase(time, 0.12, 0.12) * (1 - phase(time, 0.36, 0.28)), time, 8);
        sparks(sheet.ctx, cut, long * 0.8, time - 0.05, 9, 40);
      },
    };
  });
