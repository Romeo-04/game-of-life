import { pageCopy, paper, random, shards } from '../../arcs/fx';
import { el } from '../../arcs/run';
import type { BossData } from '../contract';
import { lead } from './art';
import { alpha, clamp, mix, out, pose, progress, smooth, type Point } from './math';
import { createRig, type RigState } from './rig';

/** When the threads tear the page, when the lead starts to dive and when the blade lands. In seconds. */
export interface Beats { open: number; dive: number; hit: number }
/** The picture stands still for three frames at the hit. */
export const FREEZE = 0.07;

/** The part that both boss scenes share: the page bursts, the boss looks, the lead dives, a cage breaks. */
export function attack(stage: HTMLElement, data: BossData, beats: Beats) {
  const root = el('wearer-scene');
  stage.append(root);
  const rig = createRig(root);
  const phone = root.clientWidth < 700;
  const r = random(713);
  const pieces = shards(57, phone ? 50 : 62, 40, 7, 1).map((piece) => {
    const page = pageCopy('wearer-page');
    page.style.clipPath = piece.clip;
    page.style.transformOrigin = `${piece.x}% ${piece.y}%`;
    root.append(page);
    const dx = piece.x - (phone ? 50 : 62);
    const dy = piece.y - 40;
    const far = Math.hypot(dx, dy) || 1;
    return { page, x: dx / far, y: dy / far, z: r(420, 1150), delay: piece.ring * 0.12 + r(0, 0.08), tilt: r(-70, 70), spin: r(-40, 40) };
  });
  const diver = el('wearer-dive');
  const art = lead('', 'strike');
  diver.append(art.image);
  const negative = el('wearer-negative');
  root.append(diver);
  const front = paper(root, 'wearer-canvas', 1.25);
  root.append(negative);
  const before = data.done.filter((part) => part !== data.part);
  const threads = Array.from({ length: 34 }, (_, i) => ({ angle: (i / 34) * Math.PI * 2 + r(-0.1, 0.1), far: r(0.5, 1.3), bend: r(-0.7, 0.7), width: r(1.5, 9), delay: r(0, 0.1) }));
  const iron = Array.from({ length: 46 }, (_, i) => ({
    angle: r(0, Math.PI * 2), speed: r(200, 900), depth: r(0.4, 3.4), size: r(10, 34), spin: r(-9, 9), bend: r(0.3, 1.2), thread: i % 4 === 0,
  }));
  const width = root.clientWidth || window.innerWidth;
  const height = root.clientHeight || window.innerHeight;
  const size = phone ? { w: 520, h: 349 } : { w: 900, h: 604 };
  const shakeNoise = random(5);
  const shakes = Array.from({ length: 60 }, () => [shakeNoise(-1, 1), shakeNoise(-1, 1), shakeNoise(-1, 1)] as const);

  function debris(age: number, origin: Point): void {
    if (!front || age <= 0 || age > 1.5) return;
    const { ctx } = front;
    for (const bit of iron) {
      const near = 1 / Math.max(0.12, 1 - age * bit.depth * 0.55);
      if (near > 8) continue;
      const x = origin.x + Math.cos(bit.angle) * bit.speed * out(age / 1.4) * near;
      const y = origin.y + (Math.sin(bit.angle) * bit.speed * out(age / 1.4) + 620 * age * age) * near;
      const s = bit.size * near * (phone ? 0.6 : 1);
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(bit.spin * age);
      ctx.globalAlpha = clamp((1.5 - age) * 2) * clamp(3.2 - near * 0.35);
      ctx.beginPath();
      ctx.arc(0, s, s, -Math.PI / 2 - bit.bend / 2, -Math.PI / 2 + bit.bend / 2);
      ctx.lineCap = 'butt';
      ctx.strokeStyle = bit.thread ? '#14a8ff' : '#aeb7bd';
      ctx.lineWidth = bit.thread ? 3 : s * 0.24 + 2;
      ctx.stroke();
      ctx.strokeStyle = bit.thread ? '#e3f7ff' : '#15181d';
      ctx.lineWidth = bit.thread ? 1 : s * 0.13;
      ctx.stroke();
      ctx.restore();
    }
    ctx.globalAlpha = 1;
  }

  /** `extra` changes the boss after the hit. `zoom` and `focus` move the camera. */
  function draw(time: number, extra: Partial<RigState> = {}, camera?: { zoom: number; focus: Point; to: Point }): void {
    const frozen = time > beats.hit && time < beats.hit + FREEZE;
    const age = Math.max(0, time - beats.hit - FREEZE);
    const landed = time >= beats.hit + FREEZE;
    const notice = smooth(progress(time, beats.open + 0.35, 0.45)) * (1 - smooth(progress(time, beats.hit + 0.5, 0.8)));
    rig.draw(frozen ? beats.hit + 4 : time + 4, {
      broken: landed ? data.done : before,
      hit: data.part,
      burst: landed ? age : 0,
      notice,
      pointer: { x: Math.sin(time * 0.6) * 0.2, y: 0.4 * notice },
      ...extra,
    });
    const target = rig.target(data.part);
    // The camera flies in, pulls back, follows the dive and is thrown by the hit.
    const arrive = out(progress(time, beats.open, 0.9));
    const chase = smooth(progress(time, beats.dive, beats.hit - beats.dive)) * (1 - out(progress(time, beats.hit + 0.25, 0.8)));
    const zoom = camera?.zoom ?? mix(1.9, 1.02, arrive) + chase * 0.42;
    const focus = camera?.focus ?? { x: mix(width * 0.6, target.x, chase), y: mix(height * 0.4, target.y, chase) };
    const to = camera?.to ?? { x: mix(focus.x, width * 0.56, chase * 0.5), y: mix(focus.y, height * 0.46, chase * 0.5) };
    const force = landed ? 30 * Math.exp(-age * 5.5) : 0;
    const shake = shakes[Math.floor(time * 34) % shakes.length]!;
    // The camera never looks past the walls of the hall.
    const at = { x: Math.min(0, Math.max(to.x - focus.x * zoom, width * (1 - zoom))), y: Math.min(0, Math.max(to.y - focus.y * zoom, height * (1 - zoom))) };
    pose(rig.root, at.x + shake[0] * force, at.y + shake[1] * force, shake[2] * force * 0.05, zoom);
    for (const piece of pieces) {
      const p = progress(time, beats.open + piece.delay, 0.62);
      piece.page.style.visibility = p >= 1 ? 'hidden' : 'visible';
      const go = p * p;
      piece.page.style.transform = `translate3d(${piece.x * go * width * 0.5}px,${piece.y * go * height * 0.6}px,${go * piece.z}px) rotateX(${piece.tilt * go}deg) rotateY(${-piece.tilt * go}deg) rotate(${piece.spin * go}deg)`;
    }
    // From behind the camera down to the cage, then out past it.
    const fly = progress(time, beats.dive, beats.hit - beats.dive);
    const leave = progress(time, beats.hit + FREEZE, 0.3);
    const on = { x: at.x + target.x * zoom, y: at.y + target.y * zoom };
    const inX = mix(-size.w * 0.9, on.x - size.w * 0.16, fly ** 1.7) + leave * width * 0.6;
    const inY = mix(height * 1.05, on.y + size.h * 0.12, fly ** 1.2) - Math.sin(fly * Math.PI) * height * 0.2 - leave * height * 0.35;
    pose(diver, inX - size.w / 2, inY - size.h / 2, mix(-24, 6, fly) + leave * 20, mix(2.7, 0.62, out(fly)) * (1 - leave * 0.6));
    alpha(diver, fly > 0 ? 1 - leave : 0);
    alpha(negative, frozen ? 1 : 0);
    if (!front) return;
    const { ctx } = front;
    ctx.clearRect(0, 0, width, height);
    ctx.lineCap = 'round';
    const tear = progress(time, 0, beats.open + 0.12);
    const cut = 1 - progress(time, beats.open + 0.15, 0.4);
    if (tear > 0 && cut > 0) {
      const [cx, cy] = [width * (phone ? 0.5 : 0.62), height * 0.4];
      for (const thread of threads) {
        const p = out((tear - thread.delay) / 0.9) * thread.far * Math.max(width, height);
        const end = { x: cx + Math.cos(thread.angle) * p, y: cy + Math.sin(thread.angle) * p };
        const mid = { x: cx + Math.cos(thread.angle + thread.bend) * p * 0.5, y: cy + Math.sin(thread.angle + thread.bend) * p * 0.5 };
        for (const [line, colour] of [[thread.width * 2.4, '#14a8ff40'], [thread.width, '#14a8ff'], [thread.width * 0.35, '#eafaff']] as const) {
          ctx.globalAlpha = cut;
          ctx.strokeStyle = colour;
          ctx.lineWidth = line;
          ctx.beginPath();
          ctx.moveTo(cx, cy);
          ctx.quadraticCurveTo(mid.x, mid.y, end.x, end.y);
          ctx.stroke();
        }
      }
    }
    // Speed lines toward the cage.
    if (fly > 0.05 && !landed) {
      const lines = random(Math.floor(time * 30));
      ctx.strokeStyle = '#dff5ff';
      for (let i = 0; i < 70; i++) {
        const a = lines(0, Math.PI * 2);
        const from = lines(0.22, 0.6) * Math.max(width, height);
        ctx.globalAlpha = lines(0.1, 0.7) * fly;
        ctx.lineWidth = lines(1, 5);
        ctx.beginPath();
        ctx.moveTo(on.x + Math.cos(a) * from, on.y + Math.sin(a) * from);
        ctx.lineTo(on.x + Math.cos(a) * (from + 420), on.y + Math.sin(a) * (from + 420));
        ctx.stroke();
      }
    }
    // The cut itself: one line of light through the whole picture.
    const line = progress(time, beats.hit - 0.02, 0.06);
    const cool = 1 - progress(time, beats.hit + 0.2, 0.5);
    if (line > 0 && cool > 0) {
      ctx.globalAlpha = cool;
      ctx.save();
      ctx.translate(on.x, on.y);
      ctx.rotate(-0.42);
      for (const [thick, colour] of [[34, '#14a8ff55'], [12, '#70d6ff'], [5, '#ffffff']] as const) {
        ctx.fillStyle = colour;
        ctx.beginPath();
        ctx.moveTo(-width * 1.3 * line, 0);
        ctx.lineTo(0, (-thick / 2) * cool);
        ctx.lineTo(width * 1.3 * line, 0);
        ctx.lineTo(0, (thick / 2) * cool);
        ctx.fill();
      }
      ctx.restore();
    }
    ctx.globalAlpha = 1;
    if (landed) debris(age, on);
  }

  return { root, rig, front, width, height, phone, draw, dispose() { art.dispose(); rig.dispose(); } };
}
