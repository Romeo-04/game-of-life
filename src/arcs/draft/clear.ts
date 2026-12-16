import type { Scene } from '../contract';
import { onFrame, paper } from '../fx';
import { el, run } from '../run';
import { clamp, crumbs, hatch, INK, phase, scene, snapshot, stroke } from './shared';

export const questClear: Scene = (stage, data, options) =>
  run(stage, options, 0.6, (tl) => {
    const root = scene(stage);
    const page = snapshot(root);
    const copy = el('draft-clear-copy');
    copy.append(el('draft-clear-gain', `+${data.xp} XP`), el('draft-clear-coins', `+${data.coins} coins`));
    root.append(copy);
    const surface = paper(root, 'draft-canvas');
    const clock = { time: 0 };
    tl.to(clock, { time: 0.7, duration: 0.7, ease: 'none' });

    const draw = (t: number) => {
      const hit = phase(t, 0.03, 0.11);
      const clear = phase(t, 0.51, 0.19);
      root.style.opacity = String(1 - clear);
      page.style.opacity = String(1 - phase(t, 0.06, 0.14));
      copy.style.opacity = String(hit);
      copy.style.transform = `scale(${1 + 0.45 * (1 - hit) ** 4}) rotate(${-4 + hit * 2}deg)`;
      copy.style.clipPath = `inset(0 0 0 ${clear * 106}%)`;
      if (!surface) return;
      const { ctx, width: w, height: h } = surface;
      ctx.clearRect(0, 0, w, h);
      ctx.save();
      ctx.beginPath();
      ctx.rect(clear * w * 1.06, 0, w, h);
      ctx.clip();
      hatch(surface, t, clamp(t * 14) * 0.65, 171);
      const radius = Math.min(w * 0.36, h * 0.33);
      const circle: [number, number][] = Array.from({ length: 65 }, (_, i) => {
        const angle = (i / 64) * Math.PI * 2 - 0.5;
        const wobble = 1 + Math.sin(i * 2.7) * 0.026;
        return [w * 0.5 + Math.cos(angle) * radius * wobble, h * 0.48 + Math.sin(angle) * radius * 0.72 * wobble];
      });
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2;
      stroke(ctx, circle, phase(t, 0.12, 0.16));
      ctx.lineWidth = 5;
      stroke(ctx, [[w * 0.67, h * 0.57], [w * 0.73, h * 0.65], [w * 0.89, h * 0.34]], phase(t, 0.23, 0.09));
      ctx.restore();
      if (clear > 0 && clear < 1) {
        ctx.fillStyle = INK;
        ctx.globalAlpha = 0.7;
        ctx.fillRect(clear * w, 0, 9, h);
        ctx.globalAlpha = 1;
      }
      crumbs(surface, t, 0.49, 72, clear, 0.53, 1, 26);
    };
    onFrame(tl, draw);
    draw(0);
  });
