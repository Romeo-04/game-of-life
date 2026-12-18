import { onFrame, picture, preload, random } from '../../arcs/fx';
import { el, run } from '../../arcs/run';
import type { BossScene } from '../contract';
import { bossArt } from './art';
import { attack } from './attack';
import { alpha, clamp, mix, out, progress, smooth } from './math';

const HIT = 1.15;
const SILENCE = 1.75;
const SEW = 2.95;
const DROP = 4.5;
const LAND = 5.75;

/** The last cage breaks. The threads sew the coat together, and it falls on the shoulders of the lead. */
export const fall: BossScene = (stage, data, options) =>
  run(stage, options, 0.95, (tl) => {
    const leadArt = bossArt('lead');
    preload(leadArt, bossArt('coat'));
    const scene = attack(stage, data, { open: 0.16, dive: 0.62, hit: HIT });
    const { root, rig, front, width, height, phone } = scene;
    const dim = el('wearer-dim');
    const nobody = el('wearer-whisper', 'Nobody wore it.');
    const final = el('wearer-final');
    const capeBack = picture('wearer-cape wearer-cape-back', bossArt('coat'));
    const lead = picture('wearer-final-lead', leadArt);
    const left = picture('wearer-cape wearer-cape-left', bossArt('coat'));
    const right = picture('wearer-cape wearer-cape-right', bossArt('coat'));
    final.append(capeBack, lead, left, right);
    const end = el('wearer-end');
    const fits = el('wearer-fits', 'Now it fits.');
    const title = el('wearer-end-title', data.title);
    const list = el('wearer-list');
    const cuts = data.parts.map((name) => {
      const item = el('', name);
      const cut = el('wearer-cut');
      item.append(cut);
      list.append(item);
      return cut;
    });
    const xp = el('wearer-xp', `+${data.xp} XP`);
    end.append(fits, title, list, xp);
    const flash = el('wearer-flash');
    if (front) root.insertBefore(dim, front.canvas);
    root.append(nobody, final, end, flash);
    if (front) root.append(front.canvas);

    const clock = { time: 0 };
    tl.to(clock, { time: 9, duration: 9, ease: 'none' })
      .fromTo(nobody, { opacity: 0, letterSpacing: '0.3em' }, { opacity: 1, letterSpacing: '0.02em', duration: 0.7, ease: 'power2.out' }, SILENCE + 0.25)
      .to(nobody, { opacity: 0, duration: 0.3 }, SEW + 0.25)
      .set([final, end], { opacity: 0 }, 0)
      .set([final, end], { opacity: 1 }, LAND)
      .fromTo(flash, { opacity: 0 }, { opacity: 1, duration: 0.05 }, LAND - 0.05)
      .to(flash, { opacity: 0, duration: 0.5, ease: 'power2.out' }, LAND + 0.04)
      .fromTo(final, { scale: 1.75, y: phone ? 60 : 160 }, { scale: 1, y: 0, duration: 1.1, ease: 'expo.out' }, LAND)
      .to(final, { scale: 1.03, duration: 2.1, ease: 'none' }, LAND + 1.1)
      // The coat swings round him and settles.
      .fromTo(left, { rotation: 34, x: -90, xPercent: -48 }, { rotation: 3, x: 0, duration: 1.25, ease: 'elastic.out(1, 0.55)' }, LAND)
      .fromTo(right, { rotation: -34, x: 90, xPercent: -48 }, { rotation: -3, x: 0, duration: 1.25, ease: 'elastic.out(1, 0.55)' }, LAND)
      .fromTo(capeBack, { scale: 1.5, xPercent: -48 }, { scale: 1.02, duration: 0.8, ease: 'power3.out' }, LAND)
      .fromTo(fits, { opacity: 0, x: -20 }, { opacity: 1, x: 0, duration: 0.4 }, LAND + 0.35)
      .fromTo(title, { opacity: 0, scale: 1.5, x: 60 }, { opacity: 1, scale: 1, x: 0, duration: 0.3, ease: 'power4.in' }, LAND + 0.55)
      .fromTo(list.children, { opacity: 0, y: 14 }, { opacity: 1, y: 0, duration: 0.2, stagger: 0.1 }, LAND + 0.85)
      .fromTo(cuts, { scaleX: 0 }, { scaleX: 1, duration: 0.1, stagger: 0.1, ease: 'power4.in' }, LAND + 1.0)
      .fromTo(xp, { opacity: 0, scale: 1.8 }, { opacity: 1, scale: 1, duration: 0.24, ease: 'power4.in' }, LAND + 1.5);

    const r = random(90);
    const dust = Array.from({ length: 130 }, () => ({ a: r(0, Math.PI * 2), far: r(0.4, 1.3), size: r(1.5, 7), lift: r(20, 260), spin: r(-5, 5), paper: r() > 0.6 }));
    const draw = (time: number) => {
      const quiet = smooth(progress(time, SILENCE - 0.1, 0.35)) * (1 - smooth(progress(time, SEW - 0.15, 0.3)));
      const sew = smooth(progress(time, SEW, DROP - SEW));
      const collapse = progress(time, DROP, LAND - DROP) ** 1.5;
      const settle = smooth(progress(time, LAND - 0.35, 0.35));
      const hero = rig.project({ x: 450, y: 1170 });
      const dive = smooth(progress(time, DROP, LAND - DROP));
      const look = smooth(progress(time, SEW, 1));
      const camera = time > SILENCE ? {
        zoom: mix(1.02, 1.16, look) + dive * (phone ? 1.6 : 1.9),
        focus: { x: mix(width * 0.6, hero.x, dive), y: mix(height * 0.4, hero.y, dive) },
        to: { x: mix(width * 0.6, width * 0.5, dive), y: mix(height * 0.4, height * 0.62, dive) },
      } : undefined;
      scene.draw(time, { quiet, sew, collapse, settle }, camera);
      alpha(rig.root, time < LAND ? 1 : 0.42);
      rig.root.classList.toggle('wearer-world-empty', time >= LAND);
      alpha(dim, quiet * 0.5);
      if (!front) return;
      const { ctx } = front;
      // One thread stays in the air while everything is silent.
      if (quiet > 0) {
        const sway = Math.sin(time * 1.4) * 9;
        ctx.globalAlpha = quiet;
        for (const [line, colour] of [[7, '#14a8ff44'], [2.4, '#70d6ff']] as const) {
          ctx.strokeStyle = colour;
          ctx.lineWidth = line;
          ctx.beginPath();
          ctx.moveTo(width * 0.5, -10);
          ctx.bezierCurveTo(width * 0.5 + sway, height * 0.14, width * 0.5 - sway * 2, height * 0.24, width * 0.5 + sway, height * 0.37);
          ctx.stroke();
        }
      }
      const ring = time - LAND;
      if (ring > 0 && ring < 1.9) {
        const [cx, cy] = [width * (phone ? 0.5 : 0.72), height * (phone ? 0.6 : 0.9)];
        const grow = out(ring / 1.5) * width * (phone ? 1.1 : 0.8);
        ctx.globalAlpha = clamp(1 - ring / 1.1) * 0.9;
        ctx.strokeStyle = '#bfe9ff';
        for (const [scale, line] of [[1, 10], [0.86, 4], [0.7, 2]] as const) {
          ctx.lineWidth = line * (1 - ring / 1.9);
          ctx.beginPath();
          ctx.ellipse(cx, cy, grow * scale, grow * scale * 0.22, 0, 0, 7);
          ctx.stroke();
        }
        for (const d of dust) {
          const far = grow * d.far;
          ctx.save();
          ctx.translate(cx + Math.cos(d.a) * far, cy + Math.sin(d.a) * far * 0.22 - d.lift * out(ring) + 60 * ring * ring);
          ctx.rotate(d.spin * ring);
          ctx.globalAlpha = clamp(1.2 - ring / 1.5) * 0.8;
          ctx.fillStyle = d.paper ? '#e8e8e2' : '#7d8890';
          ctx.fillRect(-d.size, -d.size * 0.6, d.size * (d.paper ? 3 : 1.4), d.size * 1.3);
          ctx.restore();
        }
      }
      ctx.globalAlpha = 1;
    };
    onFrame(tl, draw);
    draw(0);
    return scene.dispose;
  });
