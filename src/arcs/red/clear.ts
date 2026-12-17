import type { Scene } from '../contract';
import { onFrame, paper, shards } from '../fx';
import { clamp, out, phase, under } from '../kit';
import { el, run } from '../run';
import { chips, cracks, drawChips, drawCracks } from './print';
import { plates, stamp } from './shared';

const HIT = 0.09;

/** One punch from inside: the panel cracks, its pieces fall, and the gain is printed on the red below. */
export const questClear: Scene = (stage, data, options) =>
  run(stage, options, 0.66, (tl) => {
    const root = el('red-clear');
    // An empty stage is hidden and has no size.
    stage.append(root);
    const { clientWidth: w, clientHeight: h } = stage;
    const poster = el('red-poster');
    const gain = plates('red-gain', `+${data.xp}`);
    poster.append(el('red-dots'), gain, el('red-unit', 'XP and coins'));
    root.append(poster);
    const pieces = shards(5, 50, 46, 6, 0).map((shard, i) => {
      const node = el('red-piece');
      node.style.clipPath = shard.clip;
      node.style.transformOrigin = `${shard.x}% ${shard.y}%`;
      node.append(under(stage));
      root.append(node);
      return { node, i, x: shard.x - 50, y: shard.y - 46 };
    });
    const sheet = paper(stage);
    const lines = cracks(12, w / 2, h * 0.46, Math.max(w, h) * 0.75, 9);
    const bits = chips(3, 26, 0.6);
    const clock = { time: 0 };
    tl.to(clock, { time: 0.7, duration: 0.7, ease: 'none' })
      .fromTo(root, { scale: 1 }, { scale: 1.09, duration: 0.05, ease: 'power4.out' }, 0)
      .to(root, { scale: 1, duration: 0.16, ease: 'back.out(3)' }, HIT)
      .fromTo(poster, { rotation: 0, yPercent: 0 }, { rotation: 13, yPercent: 125, duration: 0.17, ease: 'power3.in' }, 0.53);
    stamp(tl, gain, 0.12);
    const draw = (time: number) => {
      const p = Math.max(0, time - HIT);
      for (const { node, i, x, y } of pieces) {
        node.style.visibility = p > 0.36 ? 'hidden' : 'visible';
        node.style.transform = `translate3d(${x * p * 11}px,${y * p * 7 + 2600 * p * p}px,${out(p / 0.2) * 130}px) rotate3d(${y},${-x},${i % 2 ? 20 : -20},${p * 260}deg)`;
      }
      if (!sheet) return;
      sheet.ctx.clearRect(0, 0, w, h);
      if (time < HIT + 0.03) drawCracks(sheet.ctx, lines, out(phase(time, 0, 0.05)));
      drawChips(sheet.ctx, bits, w / 2, h * 0.46, time - 0.03, Math.max(w, h) * 0.7, 800, 0.6);
      sheet.canvas.style.opacity = String(clamp((0.7 - time) * 8));
    };
    onFrame(tl, draw);
    draw(0);
  });
