import { onFrame, picture, preload, random } from '../../arcs/fx';
import { el, run } from '../../arcs/run';
import type { BossScene } from '../contract';
import { bossArt } from './art';
import { attack } from './attack';
import { alpha, clamp, mix, out, progress, smooth } from './math';

const HIT = 1.15;
const SILENCE = 1.75;
const FOLD = 3.1;
const LAND = 5.75;

/** The last slab breaks. The legs fold, the carrier sinks into a heap, and the lead stands in front of it. */
export const fall: BossScene = (stage, data, options) =>
  run(stage, options, 0.95, (tl) => {
    const leadArt = bossArt('lead');
    preload(leadArt);
    const scene = attack(stage, data, { open: 0.16, dive: 0.62, hit: HIT });
    const { root, rig, front, width, height, phone } = scene;
    const dim = el('bastion-dim');
    const whisper = el('bastion-whisper', 'It only looked heavy.');
    const final = el('bastion-final');
    const lead = picture('bastion-final-lead', leadArt);
    final.append(lead);
    const end = el('bastion-end');
    const light = el('bastion-light', 'Nothing left to carry.');
    const title = el('bastion-end-title', data.title);
    const list = el('bastion-list');
    const cuts = data.parts.map((name) => {
      const item = el('', name);
      const cut = el('bastion-cut');
      item.append(cut);
      list.append(item);
      return cut;
    });
    const xp = el('bastion-xp', `+${data.xp} XP`);
    end.append(light, title, list, xp);
    const flash = el('bastion-flash');
    if (front) root.insertBefore(dim, front.canvas);
    root.append(whisper, final, end, flash);
    if (front) root.append(front.canvas);

    const clock = { time: 0 };
    tl.to(clock, { time: 9, duration: 9, ease: 'none' })
      .fromTo(whisper, { opacity: 0, letterSpacing: '0.3em' }, { opacity: 1, letterSpacing: '0.02em', duration: 0.7, ease: 'power2.out' }, SILENCE + 0.25)
      .to(whisper, { opacity: 0, duration: 0.3 }, FOLD + 0.1)
      .set([final, end], { opacity: 0 }, 0)
      .set([final, end], { opacity: 1 }, LAND)
      .fromTo(flash, { opacity: 0 }, { opacity: 1, duration: 0.05 }, LAND - 0.05)
      .to(flash, { opacity: 0, duration: 0.5, ease: 'power2.out' }, LAND + 0.04)
      .fromTo(final, { scale: 1.6, y: phone ? 50 : 140 }, { scale: 1, y: 0, duration: 1.1, ease: 'expo.out' }, LAND)
      .to(final, { scale: 1.03, duration: 2.1, ease: 'none' }, LAND + 1.1)
      .fromTo(light, { opacity: 0, x: -20 }, { opacity: 1, x: 0, duration: 0.4 }, LAND + 0.35)
      .fromTo(title, { opacity: 0, scale: 1.5, x: 60 }, { opacity: 1, scale: 1, x: 0, duration: 0.3, ease: 'power4.in' }, LAND + 0.55)
      .fromTo(list.children, { opacity: 0, y: 14 }, { opacity: 1, y: 0, duration: 0.2, stagger: 0.1 }, LAND + 0.85)
      .fromTo(cuts, { scaleX: 0 }, { scaleX: 1, duration: 0.1, stagger: 0.1, ease: 'power4.in' }, LAND + 1.0)
      .fromTo(xp, { opacity: 0, scale: 1.8 }, { opacity: 1, scale: 1, duration: 0.24, ease: 'power4.in' }, LAND + 1.5);

    const r = random(90);
    const dust = Array.from({ length: 130 }, () => ({ a: r(0, Math.PI * 2), far: r(0.4, 1.3), size: r(1.5, 7), lift: r(20, 260), spin: r(-5, 5), pale: r() > 0.5 }));
    const draw = (time: number) => {
      const quiet = smooth(progress(time, SILENCE - 0.1, 0.35)) * (1 - smooth(progress(time, FOLD - 0.15, 0.3)));
      const collapse = progress(time, FOLD, LAND - FOLD) ** 1.6;
      const settle = smooth(progress(time, LAND - 0.35, 0.35));
      const heap = rig.project({ x: 650, y: 1020 });
      const dive = smooth(progress(time, FOLD + 0.6, LAND - FOLD - 0.6));
      const look = smooth(progress(time, SILENCE, 1));
      const camera = time > SILENCE ? {
        zoom: mix(1.02, 1.14, look) + dive * (phone ? 0.9 : 1.1),
        focus: { x: mix(width * 0.6, heap.x, dive), y: mix(height * 0.4, heap.y, dive) },
        to: { x: mix(width * 0.6, width * 0.5, dive), y: mix(height * 0.4, height * 0.62, dive) },
      } : undefined;
      scene.draw(time, { quiet, collapse, settle }, camera);
      alpha(rig.root, time < LAND ? 1 : 0.42);
      alpha(dim, quiet * 0.5);
      if (!front) return;
      const { ctx } = front;
      // Grit runs from the empty necks while it holds still.
      if (quiet > 0) {
        const grit = random(Math.floor(time * 24));
        ctx.globalAlpha = quiet * 0.8;
        ctx.fillStyle = '#cfd3d1';
        const necks = rig.necks();
        for (let i = 0; i < 26; i++) {
          const neck = necks[i % necks.length]!;
          ctx.fillRect(neck.x + grit(-8, 8), neck.y + grit(0, 120) * rig.scale(), grit(1, 3), grit(2, 6));
        }
      }
      // The body lands: a ring of dust and stone along the floor.
      const ring = time - (FOLD + (LAND - FOLD) * 0.8);
      if (ring > 0 && ring < 2.2) {
        const [cx, cy] = [heap.x, heap.y];
        const grow = out(ring / 1.6) * width * (phone ? 1.1 : 0.8);
        ctx.globalAlpha = clamp(1 - ring / 1.3) * 0.85;
        ctx.strokeStyle = '#d9dcda';
        for (const [scale, line] of [[1, 10], [0.86, 4], [0.7, 2]] as const) {
          ctx.lineWidth = line * (1 - ring / 2.2);
          ctx.beginPath();
          ctx.ellipse(cx, cy, grow * scale, grow * scale * 0.2, 0, 0, 7);
          ctx.stroke();
        }
        for (const d of dust) {
          const far = grow * d.far;
          ctx.save();
          ctx.translate(cx + Math.cos(d.a) * far, cy + Math.sin(d.a) * far * 0.2 - d.lift * out(ring) + 60 * ring * ring);
          ctx.rotate(d.spin * ring);
          ctx.globalAlpha = clamp(1.2 - ring / 1.6) * 0.8;
          ctx.fillStyle = d.pale ? '#e3e5e1' : '#59616a';
          ctx.fillRect(-d.size, -d.size * 0.6, d.size * 1.6, d.size * 1.2);
          ctx.restore();
        }
      }
      ctx.globalAlpha = 1;
    };
    onFrame(tl, draw);
    draw(0);
    return scene.dispose;
  });
