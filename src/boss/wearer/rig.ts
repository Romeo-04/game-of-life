import { paper, picture, random } from '../../arcs/fx';
import { el } from '../../arcs/run';
import { bossArt, lead } from './art';
import { alpha, clamp, curve, mix, out, point, pose, type Point } from './math';

const PLACES: Point[] = [
  { x: 126, y: 176 }, { x: 792, y: 189 }, { x: 441, y: 513 },
  { x: 90, y: 756 }, { x: 810, y: 756 },
];
const ANCHORS: Point[] = [
  { x: 270, y: 240 }, { x: 630, y: 240 }, { x: 455, y: 360 },
  { x: 260, y: 690 }, { x: 640, y: 690 },
];
const COAT = { x: 90, y: 24, width: 720, height: 1110 };
const STRIPS = 7;

export interface RigState {
  broken: readonly number[];
  pointer?: Point;
  notice?: number;
  hit?: number;
  burst?: number;
  sew?: number;
  collapse?: number;
  settle?: number;
  quiet?: number;
  dust?: number;
}

export function createRig(host: HTMLElement, arena = false) {
  const root = el(`wearer-world${arena ? ' wearer-world-arena' : ''}`);
  const hall = picture('wearer-hall', bossArt('hall'));
  const beam = el('wearer-beam');
  const frame = el('wearer-frame');
  const coat = el('wearer-coat');
  const ribs = picture('wearer-ribs', bossArt('coat'));
  const strips = Array.from({ length: STRIPS }, (_, index) => {
    const strip = el('wearer-cloth');
    strip.style.top = `${index * 100 / STRIPS}%`;
    strip.style.height = `${100 / STRIPS + 0.12}%`;
    const wings = ['left', 'right'].map((side) => {
      const wing = picture(`wearer-wing wearer-wing-${side}`, bossArt('coat'));
      wing.style.top = `${-index * COAT.height / STRIPS}px`;
      strip.append(wing);
      return wing;
    });
    return { strip, wings };
  });
  const eyes = el('wearer-eyes');
  eyes.append(el('wearer-eye'), el('wearer-eye'));
  coat.append(ribs, ...strips.map(({ strip }) => strip), eyes);
  const spools = PLACES.map((position) => {
    const node = el('wearer-spool');
    const glow = el('wearer-spool-glow');
    const whole = picture('wearer-spool-art', bossArt('spool'));
    const broken = picture('wearer-spool-art', bossArt('spool-broken'));
    node.append(glow, whole, broken);
    return { node, whole, broken, glow, position: { ...position } };
  });
  const hero = el('wearer-small-lead');
  const back = lead('wearer-back-art', 'back');
  const mantle = el('wearer-mantle');
  const mantleLeft = picture('wearer-mantle-wing wearer-mantle-left', bossArt('coat'));
  const mantleRight = picture('wearer-mantle-wing wearer-mantle-right', bossArt('coat'));
  mantle.append(mantleLeft, mantleRight);
  hero.append(back.image, mantle);
  frame.append(coat, ...spools.map(({ node }) => node), hero);
  root.append(hall, beam, frame);
  host.append(root);
  const surface = paper(root, 'wearer-canvas', 1.25);
  const randomValue = random(6139);
  const motes = Array.from({ length: 44 }, () => ({
    x: randomValue(), y: randomValue(), size: randomValue(0.6, 2.1), speed: randomValue(0.01, 0.035),
  }));
  const debris = Array.from({ length: 36 }, (_, index) => ({
    angle: randomValue(-Math.PI, Math.PI), speed: randomValue(180, 830),
    size: randomValue(3, 13), spin: randomValue(-7, 7), depth: randomValue(0.6, 2), thread: index % 3 === 0,
  }));
  let width = 1;
  let height = 1;
  let scale = 1;
  let left = 0;
  let top = 0;
  let phone = false;

  function resize(): void {
    width = host.clientWidth || window.innerWidth;
    height = host.clientHeight || window.innerHeight;
    phone = width < 700;
    const frameHeight = arena ? (phone ? Math.min(height * 0.62, width * 1.53) : height * 1.03) : (phone ? Math.min(height * 0.63, width * 1.57) : height * 1.05);
    scale = Math.min(frameHeight / 1350, width * (phone ? 0.97 : 0.61) / 900);
    left = width * (phone ? 0.5 : 0.68) - 450 * scale;
    top = arena ? height * 0.015 : height * 0.015;
    pose(frame, left, top, 0, scale);
    for (const spool of spools) {
      spool.position.x = phone ? 450 + (spool.position.x - 450) * 0.84 : PLACES[spools.indexOf(spool)]!.x;
    }
    if (surface) {
      const ratio = Math.min(window.devicePixelRatio || 1, 1.25);
      surface.width = width;
      surface.height = height;
      surface.canvas.width = Math.round(width * ratio);
      surface.canvas.height = Math.round(height * ratio);
      surface.ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    }
  }

  const project = (p: Point): Point => ({ x: left + p.x * scale, y: top + p.y * scale });
  const target = (part: number): Point => project(spools[part]?.position ?? PLACES[2]!);

  function draw(time: number, state: RigState): void {
    const { broken, pointer = { x: 0, y: 0 }, notice = 0, hit = -1, burst = 0, sew = 0, collapse = 0, settle = 0, quiet = 0, dust = 1 } = state;
    const motion = 1 - quiet;
    const clothTime = time * motion;
    const side = broken.reduce((sum, index) => sum + ((PLACES[index]?.x ?? 450) < 450 ? -1 : 1), 0);
    const hang = broken.length * 17;
    const lean = Math.sin(clothTime * 0.7) * 1.2 + pointer.x * 2 + side * 1.5;
    const breath = Math.sin(clothTime * 1.1) * 0.008 * motion;
    const spread = 1 + notice * 0.16;
    const fold = out(collapse);
    const coatScale = mix(1, 0.14, fold);
    const cx = mix(450 + pointer.x * 7, 450, fold);
    const cy = mix(24 + hang + Math.sin(clothTime) * 5 * motion, 1060, fold);
    coat.style.transformOrigin = '360px 0';
    pose(coat, cx - 360, cy, lean * (1 - fold) + Math.sin(collapse * Math.PI) * 112, coatScale * spread, coatScale * (1 + breath));
    alpha(coat, 1 - out(clamp((collapse - 0.84) / 0.16)));
    pose(ribs, 0, 80 * sew, sew * 70, 1 - sew, 1 - sew * 0.65);
    alpha(ribs, 1 - sew);
    strips.forEach(({ strip, wings }, index) => {
      const ripple = Math.sin(clothTime * 1.6 - index * 0.72) * (2 + index * 0.9) * motion;
      pose(strip, ripple, 0, 0, 1 + Math.sin(clothTime - index) * 0.004 * motion, 1);
      wings.forEach((wing, wingIndex) => pose(wing, (wingIndex === 0 ? 1 : -1) * sew * (42 + index * 11), 0));
    });
    const blink = Math.sin(clothTime * 0.6) > 0.996 ? 0.12 : 1;
    pose(eyes, pointer.x * 12, pointer.y * 8, 0, 1, blink);
    alpha(eyes, (0.28 + notice * 0.7) * (1 - sew));
    const next = PLACES.findIndex((_, index) => !broken.includes(index));
    const ends: { a: Point; b: Point; cut: boolean; index: number }[] = [];
    spools.forEach((spool, index) => {
      const cut = broken.includes(index);
      const age = index === hit ? burst : cut ? 2 : 0;
      const drop = cut ? 80 * out(age / 0.5) : 0;
      const swing = Math.sin(clothTime * 1.1 + index * 1.7) * (cut ? 4 : 2.8) * motion;
      const x = spool.position.x + Math.sin(swing * Math.PI / 180) * 100;
      const y = spool.position.y + drop;
      pose(spool.node, x - 84, y - 20, swing + (cut ? (index % 2 ? 14 : -14) : 0));
      alpha(spool.whole, cut ? 0 : 1);
      alpha(spool.broken, cut ? 0.55 : 0);
      alpha(spool.glow, cut ? 0 : index === next ? 0.45 + Math.sin(clothTime * 3.4) * 0.2 : 0.16);
      alpha(spool.node, 1 - clamp(collapse * 2));
      const anchor = ANCHORS[index]!;
      ends.push({
        a: project({ x, y: y + 75 }),
        b: project({ x: 450 + (anchor.x - 450) * spread, y: anchor.y + hang }),
        cut, index,
      });
    });
    pose(hall, -pointer.x * 5, -pointer.y * 3, 0, 1.045 + notice * 0.02);
    alpha(beam, 0.3 * (1 - notice * 0.8) + settle * 0.32);
    pose(hero, 450 - 67, 1080 - settle * 55, Math.sin(clothTime * 0.8) * 0.6 * (1 - settle), 1 + settle * 0.75);
    alpha(mantle, settle);
    pose(mantleLeft, Math.sin(clothTime) * 1.2, 0, -3);
    pose(mantleRight, Math.sin(clothTime + 1) * 1.2, 0, 3);
    if (!surface) return;
    const { ctx } = surface;
    ctx.clearRect(0, 0, width, height);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (const mote of motes) {
      const x = ((mote.x + clothTime * mote.speed * 0.3) % 1) * width;
      const y = ((mote.y + clothTime * mote.speed) % 1) * height;
      ctx.globalAlpha = (0.08 + mote.size * 0.09) * dust;
      ctx.fillStyle = '#dfebef';
      ctx.fillRect(x, y, mote.size, mote.size * 0.6);
    }
    ctx.globalAlpha = 1;
    for (const { a, b, cut, index } of ends) {
      if (collapse >= 0.7) continue;
      const control = { x: mix(a.x, b.x, 0.5) + Math.sin(clothTime * 1.3 + index) * 9 * motion, y: Math.max(a.y, b.y) + 38 * scale };
      const age = index === hit ? burst : 2;
      const whip = out(age / 0.32);
      const loose = point(b, a, 0.35 * (1 - whip) + 0.1);
      loose.y += (22 + Math.sin(clothTime * 1.7 + index) * 16 * motion) * scale;
      const end = cut ? loose : a;
      const pathControl = cut ? { x: b.x + Math.sin(age * 14) * 170 * scale * (1 - whip), y: b.y + 55 * scale } : control;
      ctx.globalAlpha = (cut ? 0.38 : 0.85) * (1 - collapse);
      ctx.strokeStyle = cut ? '#40647a' : '#14a8ff';
      ctx.lineWidth = cut ? 1 : 2;
      ctx.beginPath();
      ctx.moveTo(b.x, b.y);
      ctx.quadraticCurveTo(pathControl.x, pathControl.y, end.x, end.y);
      ctx.stroke();
      if (!cut) {
        const spark = curve(b, control, a, (clothTime * 0.55 + index * 0.17) % 1);
        ctx.fillStyle = '#c3efff';
        ctx.fillRect(spark.x - 2, spark.y - 2, 4, 4);
      }
      if (sew > 0) {
        const needle = point(a, project({ x: 450, y: 180 + sew * 820 }), out(sew));
        ctx.globalAlpha = (1 - collapse) * 0.65;
        ctx.strokeStyle = '#70d6ff';
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.quadraticCurveTo(width * 0.5, needle.y - height * 0.2, needle.x, needle.y);
        ctx.stroke();
      }
    }
    if (sew > 0 && collapse < 1) {
      ctx.globalAlpha = 1 - collapse;
      ctx.strokeStyle = '#70d6ff';
      ctx.lineWidth = 1.5;
      for (let seam = 0; seam < 5; seam++) {
        const seamX = 260 + seam * 95;
        const count = Math.floor(sew * 32);
        ctx.beginPath();
        for (let stitch = 0; stitch < count; stitch++) {
          const y = 260 + stitch * 24;
          const x = seamX + Math.sin(stitch * 0.7 + seam) * 20;
          const a = project({ x: x - 9, y: y - 6 });
          const b = project({ x: x + 9, y: y + 6 });
          ctx.moveTo(a.x, a.y);
          ctx.lineTo(b.x, b.y);
        }
        ctx.stroke();
        const needle = project({ x: seamX + Math.sin(count * 0.7 + seam) * 20, y: 260 + count * 24 });
        ctx.fillStyle = '#e6f8ff';
        ctx.fillRect(needle.x - 2, needle.y - 9, 4, 18);
      }
    }
    if (hit >= 0 && burst > 0 && burst < 1.2) {
      const origin = target(hit);
      for (const bit of debris) {
        const age = burst;
        const z = 1 + age * bit.depth * 2;
        const x = origin.x + Math.cos(bit.angle) * bit.speed * age * z * scale;
        const y = origin.y + (Math.sin(bit.angle) * bit.speed * age + 420 * age * age) * scale;
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(bit.spin * age);
        ctx.globalAlpha = clamp(1 - age / 1.2);
        ctx.fillStyle = bit.thread ? '#70d6ff' : '#bbc2c7';
        if (bit.thread) {
          ctx.strokeStyle = '#14a8ff';
          ctx.lineWidth = 1.5 * z;
          ctx.beginPath();
          ctx.moveTo(-bit.size * z, 0);
          ctx.quadraticCurveTo(0, -22 * z, bit.size * z * 3, 7 * z);
          ctx.stroke();
        } else ctx.fillRect(-bit.size * z, -2 * z, bit.size * z * 2, 4 * z);
        ctx.restore();
      }
    }
    ctx.globalAlpha = 1;
  }

  resize();
  return { root, draw, resize, target, project, dispose() { back.dispose(); root.remove(); } };
}

export type WearerRig = ReturnType<typeof createRig>;
