import type { Scene } from '../contract';
import { onFrame, paper, preload, random, shader } from '../fx';
import { el, run } from '../run';
import { PENCIL } from './pencil';
import { asset, crumbs, image, INK, phase, rubbedPage, scene, score, stepped, stroke } from './shared';

export const levelUp: Scene = (stage, data, options) =>
  run(stage, options, 0.85, (tl) => {
    preload(asset('splash'));
    const root = scene(stage);
    const fallback = image('draft-image', 'splash');
    root.append(fallback);
    const pencil = shader(root, PENCIL, [asset('splash')], 'draft-canvas', window.innerWidth < 700 ? 0.8 : 1);
    root.append(el('draft-wash'), el('draft-grain'));
    const copy = el('draft-copy');
    const label = el('draft-kicker', `${data.stat} / Level up`);
    const number = el('draft-number');
    const old = el('draft-number-old', String(data.fromLevel));
    const strike = el('draft-strike');
    old.append(strike);
    const next = el('draft-number-new', String(data.toLevel));
    number.append(old, next);
    const rewrite = el('draft-rewrite', 'Better. Again.');
    const result = score(data);
    copy.append(label, number, rewrite, result);
    root.append(copy);
    const rub = rubbedPage(root);
    const surface = paper(root, 'draft-canvas');
    const clock = { time: 0 };
    tl.to(clock, { time: 3.5, duration: 3.5, ease: 'none' })
      .fromTo(pencil.canvas, { scale: 1.14, rotation: -1.2 }, { scale: 1, rotation: 0, duration: 2.42, ease: 'power3.out' }, 0)
      .fromTo(fallback, { scale: 1.14, rotation: -1.2 }, { scale: 1, rotation: 0, duration: 2.42, ease: 'power3.out' }, 0);

    const draw = (time: number) => {
      const t = Math.min(time, 2.45);
      const q = stepped(t);
      const erasing = phase(t, 0.025, 0.64);
      rub(erasing);
      pencil.draw(t, { u_tone: phase(t, 0.55, 1.55), u_phone: window.innerWidth < 700 ? 1 : 0 });
      label.style.opacity = String(phase(t, 0.61, 0.14));
      old.style.opacity = String(phase(t, 0.72, 0.08) * (1 - phase(t, 1.3, 0.18)));
      old.style.transform = `rotate(${-7 + Math.sin(q * 17) * 0.8}deg)`;
      old.style.clipPath = `inset(0 0 0 ${phase(t, 1.3, 0.18) * 105}%)`;
      strike.style.transform = `scaleX(${phase(t, 1.07, 0.1)})`;
      next.style.opacity = t >= 1.52 ? '1' : '0';
      const settle = phase(t, 1.58, 0.33);
      next.style.transform = `scale(${1 + 0.34 * (1 - settle) ** 4 - 0.05 * Math.sin(settle * Math.PI)}) rotate(${-3 * (1 - settle)}deg)`;
      rewrite.style.opacity = String(phase(t, 1.86, 0.18));
      rewrite.style.transform = `translateX(${-18 * (1 - phase(t, 1.86, 0.18))}px)`;
      result.style.opacity = String(phase(t, 2.06, 0.22));
      result.style.transform = `translateY(${12 * (1 - phase(t, 2.06, 0.22))}px)`;
      if (!surface) return;
      const { ctx, width: w, height: h } = surface;
      ctx.clearRect(0, 0, w, h);
      if (erasing > 0 && erasing < 1) {
        const row = Math.min(7, Math.floor(erasing * 8));
        const p = erasing * 8 - row;
        const x = (row % 2 === 0 ? p : 1 - p) * w;
        ctx.strokeStyle = INK;
        ctx.lineWidth = h / 8 + 3;
        ctx.globalAlpha = 0.32;
        stroke(ctx, [[x - (row % 2 === 0 ? 70 : -70), (row + 0.5) * h / 8], [x, (row + 0.5) * h / 8 - 8]]);
        ctx.globalAlpha = 1;
      }
      for (let row = 0; row < 8; row++) {
        crumbs(surface, t, 0.025 + row * 0.08, 520 + row, row % 2 === 0 ? 0.25 : 0.75, (row + 0.5) / 8, row % 2 === 0 ? 1 : -1, 13);
      }
      const phone = w < 700;
      crumbs(surface, t, 1.31, 607, phone ? 0.2 : 0.13, phone ? 0.55 : 0.38, 1, 32);
      if (t >= 1.52) {
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2;
        // A burst of strokes around the new number.
        const r = random(Math.floor(t * 12));
        const burst = 1 - phase(t, 1.52, 0.75);
        const [cx, cy] = phone ? [w * 0.19, h * 0.62] : [w * 0.12, h * 0.36];
        for (let i = 0; i < 54 * burst; i++) {
          const a = r(0, Math.PI * 2);
          const from = (phone ? 90 : 170) + (1 - burst) * 190 * r();
          ctx.lineWidth = r(1, 5);
          stroke(ctx, [[cx + Math.cos(a) * from, cy + Math.sin(a) * from], [cx + Math.cos(a) * (from + r(50, 230)), cy + Math.sin(a) * (from + r(50, 230))]]);
        }
        ctx.lineWidth = 2;
        const y = phone ? h * 0.775 : h * 0.68;
        stroke(ctx, [[w * 0.065, y], [w * (phone ? 0.9 : 0.4), y - 7]], phase(t, 1.95, 0.22));
      }
    };
    onFrame(tl, draw);
    draw(0);
    return () => pencil.dispose();
  });
