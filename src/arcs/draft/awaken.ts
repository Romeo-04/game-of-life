import { STATS } from '../../game/types';
import type { Scene } from '../contract';
import { onFrame, paper, preload, random } from '../fx';
import { el, run } from '../run';
import { asset, clamp, crumbs, hatch, image, INK, phase, scene, stepped, stroke } from './shared';

const CROPS = ['splash', 'panel-int', 'hero', 'panel-str', 'splash', 'panel-cha', 'hero', 'panel-wis', 'panel-int', 'splash', 'panel-str', 'hero', 'splash'];
const FLIP_FROM = 3.5;

function thumb(stat: string): HTMLElement {
  const box = el('draft-thumb');
  box.append(image('', `panel-${stat.toLowerCase()}`), el('', stat, 'span'));
  return box;
}

/** One point draws a line, a frame and a sheet. The sheets become a flipbook, and the lead gets up out of it. */
export const awaken: Scene = (stage, data, options) =>
  run(stage, options, 0.92, (tl) => {
    preload(asset('lead'), ...CROPS.map(asset));
    const root = scene(stage);
    const book = el('draft-book');
    const first = el('draft-sheet draft-sheet-first');
    const grid = el('draft-sheet-grid');
    const thumbs = STATS.map(thumb);
    grid.append(...thumbs);
    first.append(grid);
    const r = random(8);
    const sheets = CROPS.map((file, i) => {
      const sheet = el('draft-sheet');
      const flip = image('draft-flip-art', file);
      flip.style.objectPosition = `${r(20, 80)}% ${r(0, 40)}%`;
      flip.style.scale = String(r(1, 1.5));
      sheet.append(flip, el('draft-sheet-mark', `Draft ${String(i + 2).padStart(3, '0')}`));
      return sheet;
    });
    const last = el('draft-sheet draft-sheet-last');
    const hole = image('draft-hole', 'lead');
    last.append(hole);
    book.append(last, ...sheets.toReversed(), first);
    const figure = el('draft-figure');
    const lead = image('draft-lead', 'lead');
    figure.append(lead);
    const row = el('draft-panel-row');
    row.append(...STATS.map(thumb));
    const copy = el('draft-copy draft-arc-copy');
    const title = el('draft-title');
    title.append(el('', 'First', 'span'), el('', 'Draft.', 'span'));
    const total = el('draft-total', 'Total level ');
    total.append(el('', String(data.totalLevel), 'strong'));
    const note = el('draft-note', 'Every master was a mess first.');
    const kicker = el('draft-kicker', 'Arc 1');
    copy.append(kicker, title, note, total);
    root.append(book, el('draft-grain'), figure, row, copy);
    const surface = paper(root, 'draft-canvas');

    // The camera is smooth. Everything drawn on the paper snaps.
    tl.set(book, { opacity: 0 }, 0)
      .set(book, { opacity: 1 }, 1.75)
      .fromTo(book, { scale: 1, rotationX: 0, rotationZ: 0 }, { scale: 0.82, rotationX: 30, rotationZ: -7, duration: 1.1, ease: 'power3.inOut' }, 2.75)
      .to(book, { rotationZ: 5, rotationX: 22, scale: 0.94, duration: 1.7, ease: 'power1.inOut' }, 3.85);
    [first, ...sheets].forEach((sheet, i) => {
      const at = FLIP_FROM + 1.75 * (1 - (1 - i / (sheets.length + 1)) ** 1.9);
      const length = 0.62 - i * 0.026;
      tl.fromTo(sheet, { rotationX: 0, z: 0, yPercent: 0 }, { rotationX: 128, z: 560, yPercent: -34, rotationZ: r(-16, 16), duration: length, ease: 'power2.in' }, at)
        .set(sheet, { opacity: 0 }, at + length);
    });
    const up = 5.35;
    const phone = window.innerWidth < 700;
    tl.to(book, { rotationX: 62, rotationZ: 0, scale: phone ? 1.05 : 0.95, xPercent: phone ? 0 : 27, yPercent: phone ? -10 : 24, duration: 0.75, ease: 'power3.inOut' }, up - 0.15)
      .set(hole, { opacity: 0 }, 0)
      .set(hole, { opacity: 1 }, up + 0.2)
      .set(figure, { opacity: 0 }, 0)
      .set(figure, { opacity: 1 }, up + 0.2)
      .fromTo(figure, { rotationX: 84, scale: 0.55, y: 60 }, { rotationX: 0, scale: 1, y: 0, duration: 0.95, ease: 'back.out(1.35)' }, up + 0.2)
      .fromTo(title.children, { opacity: 0, scale: 1.9, rotation: -9 }, { opacity: 1, scale: 1, rotation: (i: number) => (i ? 1 : -2), duration: 0.3, stagger: 0.17, ease: 'steps(4)' }, 6.1)
      .fromTo([kicker, note, total], { opacity: 0, x: -26 }, { opacity: 1, x: 0, duration: 0.3, stagger: 0.1, ease: 'steps(3)' }, 6.45)
      .fromTo(row.children, { opacity: 0, y: 40, rotation: (i: number) => (i % 2 ? 9 : -9) }, { opacity: 1, y: 0, rotation: (i: number) => (i % 2 ? 1.5 : -1.5), duration: 0.3, stagger: 0.07, ease: 'steps(4)' }, 6.6)
      .to(root, { duration: 0.01 }, 7.99);

    onFrame(tl, draw);
    function draw(time: number): void {
      const q = stepped(time);
      thumbs.forEach((box, i) => {
        const p = phase(q, 1.85 + i * 0.22, 0.4);
        box.style.clipPath = `polygon(0 0, ${p * 145}% 0, ${p * 145 - 45}% 100%, 0 100%)`;
      });
      if (!surface) return;
      const { ctx, width: w, height: h } = surface;
      ctx.clearRect(0, 0, w, h);
      ctx.strokeStyle = INK;
      ctx.lineCap = 'round';
      const jitter = random(Math.floor(time * 10) + 3);
      const wobble = () => jitter(-1.6, 1.6);
      const box = { l: w * (phone ? 0.06 : 0.15), r: w * (phone ? 0.94 : 0.85), t: h * (phone ? 0.16 : 0.1), b: h * (phone ? 0.76 : 0.84) };
      if (time < 2.8) {
        // One light, one line: the horizon, then the frame.
        const horizon: [number, number][] = Array.from({ length: 40 }, (_, i) => [box.l + ((box.r - box.l) * i) / 39, box.b + wobble()]);
        const frame: [number, number][] = [[box.r, box.b], [box.r + wobble(), box.t], [box.l, box.t + wobble()], [box.l + wobble(), box.b]];
        const a = phase(time, 0.35, 0.75) ** 0.6;
        const b = phase(time, 1.1, 0.6);
        for (let pass = 0; pass < 3; pass++) {
          ctx.globalAlpha = pass === 0 ? 1 : 0.35;
          ctx.lineWidth = pass === 0 ? 2.6 : 1;
          stroke(ctx, horizon.map(([x, y]) => [x, y + pass * wobble()]), a);
          stroke(ctx, frame.map(([x, y]) => [x + pass * wobble(), y + pass * wobble()]), b);
        }
        const along = b > 0 ? clamp(b) * 3 : 0;
        const k = Math.min(2, Math.floor(along));
        const [p, n] = [frame[k]!, frame[k + 1]!];
        const tip = b > 0 ? [p[0] + (n[0] - p[0]) * (along - k), p[1] + (n[1] - p[1]) * (along - k)] as const : [box.l + (box.r - box.l) * a, box.b] as const;
        const glow = clamp(time / 0.3) * (1 - phase(time, 1.7, 0.3));
        const size = 5 + jitter(0, 3);
        const halo = ctx.createRadialGradient(tip[0], tip[1], 0, tip[0], tip[1], 130);
        halo.addColorStop(0, '#ffffffcc');
        halo.addColorStop(0.08, '#ffffff66');
        halo.addColorStop(1, '#ffffff00');
        ctx.globalAlpha = glow;
        ctx.fillStyle = halo;
        ctx.fillRect(tip[0] - 130, tip[1] - 130, 260, 260);
        ctx.fillStyle = '#fff';
        ctx.beginPath();
        ctx.arc(tip[0], tip[1], size, 0, 7);
        ctx.fill();
        ctx.globalAlpha = 1;
        if (b > 0) crumbs(surface, time, 1.1, 18, 0.85, 0.7, -1, 26);
        // Scribble over the thumbnails while they appear.
        if (time > 1.8) hatch(surface, time, 0.5 * (1 - phase(time, 2.5, 0.3)), 55);
      }
      // Speed lines while the pages fly, then rays behind the lead.
      const fly = phase(time, FLIP_FROM + 0.2, 0.8) * (1 - phase(time, 5.2, 0.4));
      const rays = phase(time, 5.6, 0.3);
      if (fly > 0 || rays > 0) {
        const cx = w * (rays && !phone ? 0.7 : 0.5);
        const cy = h * (phone ? 0.3 : 0.42);
        for (let i = 0; i < 90; i++) {
          const angle = jitter(0, Math.PI * 2);
          const from = Math.max(w, h) * jitter(rays ? 0.3 : 0.36, 0.55);
          const to = from + jitter(60, 420);
          ctx.globalAlpha = jitter(0.12, 0.6) * Math.max(fly, rays * 0.42);
          ctx.lineWidth = jitter(0.8, 3.2);
          stroke(ctx, [[cx + Math.cos(angle) * from, cy + Math.sin(angle) * from], [cx + Math.cos(angle) * to, cy + Math.sin(angle) * to]]);
        }
        ctx.globalAlpha = 1;
      }
      crumbs(surface, time, up + 0.2, 404, phone ? 0.5 : 0.7, phone ? 0.5 : 0.84, 1, 60);
      crumbs(surface, time, up + 0.2, 405, phone ? 0.5 : 0.7, phone ? 0.5 : 0.84, -1, 60);
    }
    draw(0);
  });
