import { paper, picture, random } from '../../arcs/fx';
import { el } from '../../arcs/run';
import { bossArt, lead } from './art';
import { alpha, clamp, out, pose, type Point } from './math';

/** The world is 1300 × 1250. The body art is 1200 × 682 and stands at y 1142. The lead stands in front, at y 1240. */
const WORLD = { width: 1300, height: 1250 };
const BODY = { x: 50, y: 460, width: 1200, height: 682 };
/** The tops of the five empty necks in the body art, from the viewer's left. */
const NECKS: Point[] = [
  { x: 276, y: 79 }, { x: 418, y: 23 }, { x: 593, y: 0 }, { x: 764, y: 31 }, { x: 904, y: 93 },
];
/** The size and lean of the slab on each neck: low and broad outside, tall and narrow inside, the largest in the middle. */
const SLABS = [
  { width: 190, height: 250, tilt: -16 },
  { width: 128, height: 320, tilt: -7 },
  { width: 214, height: 392, tilt: 0 },
  { width: 128, height: 320, tilt: 7 },
  { width: 190, height: 250, tilt: 16 },
];
/** Part 1 breaks the outer-left slab, then outer-right, inner-left, inner-right and the middle one. */
export const SLOT = [0, 4, 1, 3, 2];
/** How deep a slab sits over its neck. */
const SEAT = 64;
/** Each broken slab falls apart in three pieces. In % of the slab. */
const PIECES = [
  'polygon(0 0, 100% 0, 100% 34%, 64% 41%, 38% 30%, 0 44%)',
  'polygon(0 44%, 38% 30%, 64% 41%, 100% 34%, 100% 68%, 52% 62%, 0 76%)',
  'polygon(0 76%, 52% 62%, 100% 68%, 100% 100%, 0 100%)',
];

export interface RigState {
  broken: readonly number[];
  pointer?: Point;
  notice?: number;
  /** The part that breaks now, and how many seconds ago it broke. */
  hit?: number;
  burst?: number;
  /** 0 to 1: the legs fold and the body sinks flat. */
  collapse?: number;
  /** 0 to 1: the lead steps up to the heap. */
  settle?: number;
  /** 0 to 1: everything stops moving. */
  quiet?: number;
  dust?: number;
}

/** What the window of the boss shows: the slabs and the body, or the heap and the lead after the fall. */
const VIEWS = {
  standing: { x: 50, y: 110, width: 1200, height: 880 },
  fallen: { x: 50, y: 760, width: 1200, height: 490 },
} as const;
export type ArenaView = keyof typeof VIEWS;

/** Without a view, the boss stands full screen in a scene. */
export function createRig(host: HTMLElement, arena: ArenaView | false = false) {
  const root = el(`bastion-world${arena ? ' bastion-world-arena' : ''}`);
  const hall = picture('bastion-hall', bossArt('hall'));
  const beam = el('bastion-beam');
  const frame = el('bastion-frame');
  const carrier = el('bastion-carrier');
  const body = picture('bastion-body', bossArt('bastion-body'));
  const slabs = NECKS.map((neck, index) => {
    const size = SLABS[index]!;
    const node = el('bastion-slab');
    node.style.width = `${size.width}px`;
    node.style.height = `${size.height}px`;
    const glow = el('bastion-slab-glow');
    const whole = picture('bastion-slab-art', bossArt('bastion-slab'));
    if (index > 2) whole.classList.add('bastion-mirror');
    const pieces = PIECES.map((clip) => {
      const piece = picture('bastion-slab-art', bossArt('bastion-slab'));
      if (index > 2) piece.classList.add('bastion-mirror');
      piece.style.clipPath = clip;
      return piece;
    });
    node.append(glow, whole, ...pieces);
    return { node, glow, whole, pieces, neck, size };
  });
  carrier.append(...slabs.map(({ node }) => node), body);
  const hero = el('bastion-small-lead');
  const back = lead('bastion-back-art', 'back');
  hero.append(back.image);
  frame.append(carrier, hero);
  root.append(hall, beam, frame);
  host.append(root);
  const surface = paper(root, 'bastion-canvas', 1.25);
  const randomValue = random(6139);
  const motes = Array.from({ length: 44 }, () => ({
    x: randomValue(), y: randomValue(), size: randomValue(0.6, 2.1), speed: randomValue(0.01, 0.035),
  }));
  const chips = Array.from({ length: 36 }, () => ({
    angle: randomValue(-Math.PI, 0), speed: randomValue(180, 760),
    size: randomValue(4, 15), spin: randomValue(-7, 7), depth: randomValue(0.6, 2), pale: randomValue() > 0.4,
  }));
  let width = 1;
  let height = 1;
  let scale = 1;
  let left = 0;
  let top = 0;

  function resize(): void {
    width = host.clientWidth || window.innerWidth;
    height = host.clientHeight || window.innerHeight;
    if (arena) {
      const view = VIEWS[arena];
      scale = Math.min(width / view.width, (height * 0.94) / view.height);
      left = width / 2 - (view.x + view.width / 2) * scale;
      top = height * 0.03 - view.y * scale;
    } else {
      const phone = width < 700;
      const room = phone ? Math.min(height * 0.52, width * 0.92) : height * 0.92;
      scale = Math.min(room / WORLD.height, width * (phone ? 0.98 : 0.62) / WORLD.width);
      left = width * (phone ? 0.5 : 0.66) - (WORLD.width / 2) * scale;
      // The world stands on the floor of the hall.
      top = height * (phone ? 0.55 : 0.97) - WORLD.height * scale;
    }
    pose(frame, left, top, 0, scale);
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
  /** The middle of the slab that a part breaks. */
  const target = (part: number): Point => {
    const slab = slabs[SLOT[part] ?? 2]!;
    return project({ x: BODY.x + slab.neck.x, y: BODY.y + slab.neck.y + SEAT - slab.size.height * 0.55 });
  };

  function draw(time: number, state: RigState): void {
    const { broken, pointer = { x: 0, y: 0 }, notice = 0, hit = -1, burst = 0, collapse = 0, settle = 0, quiet = 0, dust = 1 } = state;
    const motion = 1 - quiet;
    const idle = time * motion;
    const gone = new Set(broken.map((part) => SLOT[part]));
    const fold = out(collapse);
    // The weight it still carries makes it breathe slowly. With less to carry it stands a little higher.
    const lift = (5 - gone.size) * -3;
    const breath = Math.sin(idle * 0.9) * 5 * motion;
    const lean = pointer.x * 1.6 + Math.sin(idle * 0.45) * 0.6 * motion;
    const sink = fold * 260;
    carrier.style.transformOrigin = `${WORLD.width / 2}px ${BODY.y + BODY.height}px`;
    pose(carrier, pointer.x * 10, lift + breath * 0.4 + sink * 0.35, lean * (1 - fold) + Math.sin(collapse * Math.PI) * 4, 1 + fold * 0.08, 1 - fold * 0.42);
    pose(body, BODY.x, BODY.y);
    const next = SLOT.find((slot) => !gone.has(slot));
    slabs.forEach((slab, index) => {
      const { node, glow, whole, pieces, neck, size } = slab;
      const part = SLOT.indexOf(index);
      const fresh = part === hit;
      const age = fresh ? burst : gone.has(index) ? 9 : -1;
      const sway = Math.sin(idle * 0.9 + index * 0.8) * 0.8 * motion;
      node.style.transformOrigin = '50% 100%';
      pose(node, BODY.x + neck.x - size.width / 2, BODY.y + neck.y + SEAT - size.height + breath * 0.3, size.tilt + sway);
      const broke = age >= 0;
      alpha(whole, broke ? 0 : 1);
      pieces.forEach((piece, pieceIndex) => {
        if (!broke) {
          alpha(piece, 0);
          return;
        }
        // The pieces part along the cracks, then drop out of the picture.
        const t = Math.min(age, 1.4);
        const side = (pieceIndex - 1) * (index < 2 ? -1 : 1);
        const x = side * 46 * out(t / 0.4) + (index - 2) * 30 * t;
        const y = -26 * out(t / 0.25) * (2 - pieceIndex) + 900 * t * t;
        pose(piece, x, y, side * 22 * t + (pieceIndex - 1) * 9 * out(t / 0.3));
        alpha(piece, fresh ? clamp((1.4 - age) * 2.5) : 0);
      });
      alpha(glow, broke ? 0 : index === next ? 0.42 + Math.sin(idle * 3.4) * 0.18 : notice * 0.12);
    });
    alpha(carrier, 1 - clamp((collapse - 0.92) / 0.08) * 0.35);
    pose(hall, -pointer.x * 5, -pointer.y * 3, 0, 1.045 + notice * 0.02);
    alpha(beam, 0.3 * (1 - notice * 0.8) + settle * 0.32);
    pose(hero, 470 - 67, 1036 - settle * 40, Math.sin(idle * 0.8) * 0.6 * (1 - settle), 1 + settle * 0.6);
    if (!surface) return;
    const { ctx } = surface;
    ctx.clearRect(0, 0, width, height);
    for (const mote of motes) {
      const x = ((mote.x + idle * mote.speed * 0.3) % 1) * width;
      const y = ((mote.y + idle * mote.speed) % 1) * height;
      ctx.globalAlpha = (0.08 + mote.size * 0.09) * dust;
      ctx.fillStyle = '#dfebef';
      ctx.fillRect(x, y, mote.size, mote.size * 0.6);
    }
    if (hit >= 0 && burst > 0 && burst < 1.3) {
      const origin = target(hit);
      for (const chip of chips) {
        const z = 1 + burst * chip.depth * 1.6;
        const x = origin.x + Math.cos(chip.angle) * chip.speed * burst * z * scale;
        const y = origin.y + (Math.sin(chip.angle) * chip.speed * burst + 900 * burst * burst) * scale;
        const s = chip.size * z * Math.max(scale * 2, 0.6);
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(chip.spin * burst);
        ctx.globalAlpha = clamp(1 - burst / 1.3);
        ctx.fillStyle = chip.pale ? '#d9dcda' : '#3a3f44';
        ctx.beginPath();
        ctx.moveTo(-s, -s * 0.4);
        ctx.lineTo(s * 0.3, -s * 0.7);
        ctx.lineTo(s, s * 0.2);
        ctx.lineTo(-s * 0.2, s * 0.6);
        ctx.fill();
        ctx.restore();
      }
    }
    ctx.globalAlpha = 1;
  }

  resize();
  /** The tops of the necks, on the screen. */
  const necks = () => NECKS.map((neck) => project({ x: BODY.x + neck.x, y: BODY.y + neck.y }));
  return { root, draw, resize, target, project, necks, scale: () => scale, dispose() { back.dispose(); root.remove(); } };
}

export type BastionRig = ReturnType<typeof createRig>;
