import type { Scene } from '../contract';
import { onFrame, paper } from '../fx';
import { mix, out, phase, under } from '../kit';
import { el, run } from '../run';
import { gleam, slice, sparks, type Cut } from './cuts';

const FIRST = 0.04;
const SECOND = 0.12;
const SHUT = 0.56;

/** Two cuts in an X. The light comes out of them, then the four parts click together. */
export const questClear: Scene = (stage, data, options) =>
  run(stage, options, 0.6, (tl) => {
    const root = el('edge-clear');
    // An empty stage is hidden and has no size.
    stage.append(root);
    const { clientWidth: w, clientHeight: h } = root;
    const cuts: Cut[] = [{ x: w / 2, y: h * 0.44, a: -0.62 }, { x: w / 2, y: h * 0.44, a: 0.72 }];
    const long = Math.hypot(w, h) * 1.1;
    const light = el('edge-clear-light');
    const gain = el('edge-gain', `+${data.xp}`);
    root.append(light);
    const pieces = slice(w, h, cuts).map((piece) => {
      const node = el('edge-piece');
      node.style.clipPath = piece.clip;
      node.append(under(stage));
      root.append(node);
      return { node, x: piece.x - w / 2, y: piece.y - h * 0.44 };
    });
    root.append(gain);
    const sheet = paper(stage);
    const clock = { time: 0 };
    tl.to(clock, { time: 0.7, duration: 0.7, ease: 'none' })
      .fromTo(gain, { scale: 0, rotation: -22 }, { scale: 1, rotation: -7, duration: 0.16, ease: 'back.out(3)' }, 0.17)
      .to(gain, { scaleY: 0, duration: 0.06, ease: 'power3.in' }, SHUT - 0.04);
    const draw = (time: number) => {
      const open = out(phase(time, 0.15, 0.14)) * (1 - phase(time, SHUT - 0.07, 0.07) ** 3);
      const gap = open * Math.min(w, h) * 0.2;
      for (const { node, x, y } of pieces) {
        const far = Math.hypot(x, y) || 1;
        node.style.transform = `translate3d(${(x / far) * gap}px,${(y / far) * gap}px,0)`;
      }
      light.style.opacity = String(open);
      if (!sheet) return;
      const { ctx } = sheet;
      ctx.clearRect(0, 0, w, h);
      cuts.forEach((cut, i) => {
        const at = i ? SECOND : FIRST;
        const p = phase(time, at, 0.06);
        gleam(ctx, cut, long, phase(time, at + 0.06, 0.1) * 0.5, p, 3 * mix(1, 0.4, phase(time, at + 0.06, 0.2)), p * (1 - phase(time, at + 0.14, 0.1)));
        sparks(ctx, cut, long * 0.8, time - at - 0.03, 4 + i, 18, 0.6);
        sparks(ctx, cut, long * 0.8, time - SHUT, 14 + i, 30, 0.7);
        gleam(ctx, cut, long, 0, 1, 2.4, time > SHUT ? 1 - phase(time, SHUT, 0.13) : 0);
      });
    };
    onFrame(tl, draw);
    draw(0);
  });
