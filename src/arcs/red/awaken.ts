import { STATS } from '../../game/types';
import type { Scene } from '../contract';
import { onFrame, pageCopy, paper, picture, preload, random, shader, shards } from '../fx';
import { clamp, mix, out, phase, smooth, spot } from '../kit';
import { el, run } from '../run';
import { chips, cracks, drawChips, drawCracks, PRINT, RED } from './print';
import { asset, image, jolts, plates, score, shake, stamp } from './shared';

const panes = STATS.map((stat) => asset(`panel-${stat.toLowerCase()}`));
const BODY = `${PRINT}
uniform float u_rush, u_out, u_sun, u_dot, u_phone;
uniform vec2 u_aim;
void main() {
  vec2 uv = screen();
  vec2 px = gl_FragCoord.xy;
  float ratio = u_res.x / u_res.y;
  vec2 d = (uv - 0.5) * vec2(ratio, 1.0);
  float r = length(d);
  float film = floor(u_time * 12.0);
  /* While the camera charges: rays and rings of print that rush past. */
  float rays = step(0.6, ray(d, 30.0, film)) * smoothstep(0.12, 0.5, r);
  float rings = 0.5 + 0.5 * sin(log(r + 0.02) * 9.0 - u_time * 15.0);
  vec3 col = mix(COAL, RED, dots(px, u_dot, rings * smoothstep(0.08, 0.7, r) * 0.9) * u_rush);
  col = mix(col, RED, rays * u_rush);

  if (u_out > 0.0) {
    /* Outside of the page: bare paper and a red sun. */
    float grain = noise(px * 0.7) * 0.05 + fbm(uv * vec2(90.0 * ratio, 6.0)) * 0.07;
    vec3 sheet = BONE - grain;
    vec2 g = (uv - u_aim) * vec2(ratio, 1.0);
    float gr = length(g);
    float size = u_sun * mix(0.43, 0.25, u_phone);
    float rough = (noise(px * 0.09) - 0.5) * 0.012 + (ray(g, 40.0, 3.0) - 0.5) * 0.012;
    float worn = smoothstep(0.7, 0.78, fbm(px * 0.035));
    float sun = step(gr + rough, size) * (1.0 - worn * 0.7);
    float halo = dots(px, u_dot, clamp(1.0 - (gr - size) / 0.3, 0.0, 1.0) * 0.5) * step(size, gr) * u_sun;
    sheet = mix(sheet, RED, max(sun, halo * 0.9));
    sheet = mix(sheet, COAL, step(abs(length(g + vec2(0.012, -0.01)) - size * 1.07 + rough), 0.0022) * u_sun);
    float far = r / (0.6 + 0.8 * ray(d, 7.0, 5.0));
    col = mix(col, sheet, step(far, u_out * 3.6));
  }
  gl_FragColor = vec4(col, 1.0);
}`;

/** The moments when the camera goes through a pane. */
const THROUGH = [2.14, 2.74, 3.28, 3.78] as const;
const HOLD = 0.1;
const STOP = 4.24;
const FALL = 5.06;
/** Where the panes are hit, in percent. */
const HITS = [[42, 52], [60, 46], [45, 55], [55, 48]] satisfies [number, number][];

/**
 * The page is torn open from the edge of the screen, and he is behind it. On a laptop the tear runs
 * down the right side, so his raised hand holds the torn edge. On a phone it runs across the top, so
 * his fist pulls the edge down.
 */
function rip(phone: boolean) {
  const r = random(53);
  const node = el('red-rip');
  const hole = el('red-hole');
  const art = image('red-art', 'hero');
  hole.append(art);
  const shade = el('red-edge-shade');
  const edge = el('red-edge');
  shade.append(edge);
  node.append(hole, shade);
  const count = phone ? 34 : 48;
  // Points along the torn line: the place along the line, the place across it, and the width of the fibre.
  // A slow wander gives the line its shape, a small jitter gives it its rough edge.
  let wander = 0;
  const line = Array.from({ length: count + 1 }, (_, i) => {
    const along = (i / count) * 100;
    wander = wander * 0.8 + r(-0.9, 0.9);
    const across = (phone ? 41 - (along / 100) * 3 : 60 - (along / 100) * 4) + wander + r(-0.3, 0.3);
    return [along, across, r(0.3, 0.9) + (r() < 0.15 ? r(0.6, 1.4) : 0)] as const;
  });
  const point = (along: number, across: number) => (phone ? `${along}% ${across}%` : `${across}% ${along}%`);
  const state = {
    open: 0,
    art,
    node,
    draw: () => {
      // At 0 the line sits on the far edge of the screen, at 1 in its place.
      const far = phone ? 0 : 100;
      const at = (across: number) => far + (across - far) * state.open;
      const end = phone ? [point(100, 0), point(0, 0)] : [point(100, 100), point(0, 100)];
      hole.style.clipPath = `polygon(${line.map(([a, c]) => point(a, at(c))).join(',')},${end.join(',')})`;
      const side = phone ? 1 : -1;
      const fibre = line.map(([a, c, f]) => point(a, at(c) + side * f * state.open));
      edge.style.clipPath = `polygon(${line.map(([a, c]) => point(a, at(c))).join(',')},${fibre.toReversed().join(',')})`;
    },
  };
  state.draw();
  return state;
}

interface Pane { node: HTMLElement; pieces: { node: HTMLElement; dx: number; dy: number; spin: number; depth: number }[] }

/** A red drop runs along the lines of the page. The camera breaks through four panes. He stops the last. */
export const awaken: Scene = (stage, data, options) =>
  run(stage, options, 0.97, (tl) => {
    preload(...panes, asset('splash'), asset('hero'));
    const root = el('red-scene');
    stage.append(root);
    const { clientWidth: w, clientHeight: h } = root;
    const phone = w < 700;
    const long = Math.hypot(w, h);
    const r = random(52);
    const print = shader(root, BODY, [], 'red-fill', phone ? 1 : 0.9);

    const copy = el('red-copy red-copy-arc');
    const title = el('red-title');
    const words = [plates('', 'Red'), plates('red-word', 'Page.')] as const;
    title.append(...words);
    const result = score(data);
    copy.append(el('red-kicker', 'Arc 4'), title, result);
    const torn = rip(phone);
    root.append(copy, torn.node);

    const focus: [number, number] = phone ? [0.66, 0.5] : [0.5, 0.3];
    const palm = spot(w, h, phone ? [0.72, 0.68] : [0.78, 0.7], focus);
    const build = (file: string, name: string, x: number, y: number, at: string): Pane => {
      const node = el('red-pane');
      const pieces = shards(name.length * 31 + Math.round(x), x, y, phone ? 5 : 6, 1).map((shard) => {
        const piece = el('red-piece');
        piece.style.clipPath = shard.clip;
        piece.style.transformOrigin = `${shard.x}% ${shard.y}%`;
        const img = picture('red-art', file);
        img.style.objectPosition = at;
        piece.append(img);
        if (name) piece.append(el('red-frame'), el('red-name', name));
        node.append(piece);
        return { node: piece, dx: ((shard.x - x) / 100) * w, dy: ((shard.y - y) / 100) * h, spin: r(-160, 160), depth: (1 - shard.ring) * 500 + r(350, 760) };
      });
      return { node, pieces };
    };
    const list = STATS.map((stat, i) => build(panes[i]!, stat, HITS[i]![0], HITS[i]![1], '50% 20%'));
    const last = build(asset('splash'), '', palm[0] * 100, palm[1] * 100, `${focus[0] * 100}% ${focus[1] * 100}%`);
    // The nearest pane is on top.
    root.append(last.node, ...list.map((pane) => pane.node).toReversed());
    const page = pageCopy('red-page');
    root.append(page);
    const sheet = paper(root, 'red-fill', 1.25);
    const line = el('red-line', 'The page was never the limit.');
    root.append(line);

    const drop = [0.5 * w, (phone ? 0.36 : 0.4) * h] as const;
    const gap = ([x, y]: [number, number]) => Math.hypot(x - drop[0], y - drop[1]);
    const boxes = [...page.querySelectorAll('.topbar, .hero-panel, .player, .stat, .quest-shell, .side-quest, .finish, .reward, .arc, .meter, .finish-small')]
      .map((node) => node.getBoundingClientRect()).filter((b) => b.width > 0 && b.bottom > 0 && b.top < h).slice(0, 36)
      .map((b) => {
        const corners: [number, number][] = [[b.left, b.top], [b.right, b.top], [b.right, b.bottom], [b.left, b.bottom]];
        const first = corners.reduce((best, c, i) => (gap(c) < gap(corners[best]!) ? i : best), 0);
        return { corners: [0, 1, 2, 3].map((i) => corners[(first + i) % 4]!), far: gap(corners[first]!) / long, sum: 2 * (b.width + b.height), width: r(2, 5) };
      });
    const splat = Array.from({ length: 26 }, () => ({ a: r(0, 6.283), far: r(0.3, 1), size: r(3, 20) }));
    const stars = [...HITS.map(([x, y]) => [x / 100, y / 100] as const), palm].map(([x, y], i) => ({
      x: x * w, y: y * h, lines: cracks(70 + i, x * w, y * h, long * (i < 4 ? 0.7 : 0.62), i < 4 ? 11 : 15), bits: chips(80 + i, i < 4 ? 34 : 110, phone ? 0.7 : 1.2),
    }));
    const camera = jolts(52, [[0.04, 16], ...THROUGH.map((at): [number, number] => [at - HOLD, 26]), [STOP, 44], [FALL, 26], [FALL + 0.62, 22], [FALL + 0.84, 26]]);

    const clock = { time: 0 };
    tl.to(clock, { time: 8, duration: 8, ease: 'none' })
      .fromTo(line, { opacity: 0, x: -50 }, { opacity: 1, x: 0, duration: 0.1, ease: 'power4.out' }, STOP + 0.16)
      .to(line, { opacity: 0, y: 260, rotation: 9, duration: 0.3, ease: 'power3.in' }, FALL + 0.02)
      // When the last picture has fallen, a first pull opens a crack and the second rips the page open. Each pull is a jolt.
      .fromTo(torn, { open: 0 }, { open: 0.12, duration: 0.08, ease: 'power4.out', onUpdate: torn.draw }, FALL + 0.6)
      .to(torn, { open: 1, duration: 0.3, ease: 'power4.out', onUpdate: torn.draw }, FALL + 0.82)
      .fromTo(torn.art, { scale: 1.12 }, { scale: 1, duration: 1.4, ease: 'power3.out' }, FALL + 0.82)
      .fromTo(copy.firstElementChild!, { opacity: 0, x: -40 }, { opacity: 1, x: 0, duration: 0.12, ease: 'power4.out' }, FALL + 0.5)
      .fromTo(result.children, { opacity: 0, scale: 1.7 }, { opacity: 1, scale: 1, duration: 0.1, stagger: 0.09, ease: 'power4.in' }, FALL + 1.25);
    stamp(tl, words[0], FALL + 0.52, -1);
    stamp(tl, words[1], FALL + 0.74);

    const show = (pane: Pane, scale: number, rotation: number, broken: number, fall: boolean) => {
      const life = fall ? 1.1 : 0.62;
      const seen = scale > 0 && broken < life;
      pane.node.style.visibility = seen ? 'visible' : 'hidden';
      if (!seen) return;
      pane.node.style.transform = `scale(${scale}) rotate(${rotation}deg)`;
      const p = Math.max(0, broken);
      for (const { node, dx, dy, spin, depth } of pane.pieces) {
        // The last picture falls down and away. The others fly past the camera.
        node.style.transform = p === 0 ? 'none' : fall
          ? `translate3d(${dx * p * 0.5}px,${dy * p * 0.25 + 1500 * p * p}px,${-500 * p}px) rotateX(${-60 * p + spin * 0.5 * p}deg) rotateZ(${spin * 0.5 * p}deg)`
          : `translate3d(${dx * p * 3.2}px,${dy * p * 3.2 + 260 * p * p}px,${Math.min(depth * p * 2.6, 880)}px) rotateX(${spin * p}deg) rotateY(${-spin * p * 1.2}deg)`;
        node.style.opacity = String(clamp((life - p) * 7));
      }
    };
    /** A pane waits small in the distance, then comes at the camera faster and faster. */
    const approach = (time: number, from: number, to: number, start: number) => {
      const near = phase(time, from, to - from);
      if (near > 0) return start * (1 / start) ** (near ** 1.25);
      return start > 0.1 && time > from - 0.5 ? mix(0.1, start, phase(time, from - 0.5, 0.5) ** 2) : 0;
    };
    const draw = (time: number) => {
      root.style.transform = shake(camera, time);
      const sun = time - FALL - 0.2;
      print.draw(time, {
        u_rush: smooth(phase(time, 1.5, 0.35)), u_out: phase(time, FALL + 0.02, 0.4), u_dot: phone ? 9 : 13, u_phone: phone ? 1 : 0,
        u_sun: sun > 0 ? 1 + Math.exp(-sun * 7) * Math.sin(sun * 22) * 0.35 - Math.exp(-sun * 12) : 0, u_aim: phone ? [0.55, 0.24] : [0.71, 0.43],
      });
      page.style.visibility = time < 1.2 ? 'visible' : 'hidden';
      page.style.opacity = String(1 - smooth(phase(time, 0.6, 0.5)));
      list.forEach((pane, i) => {
        const [from, to] = [THROUGH[i - 1] ?? 1.5, THROUGH[i]! - HOLD];
        show(pane, approach(time, from, to, i ? 0.36 : 0.04), (i % 2 ? 7 : -7) * (1 - phase(time, from, to - from)), time - THROUGH[i]!, false);
      });
      show(last, approach(time, THROUGH[3], STOP, 0.36) * (1 + out(phase(time, STOP, 0.8)) * 0.02), 5 * (1 - phase(time, THROUGH[3], STOP - THROUGH[3])), time - FALL, true);

      if (!sheet) return;
      const { ctx } = sheet;
      ctx.clearRect(0, 0, w, h);
      if (time < 2) {
        const bend = smooth(phase(time, 1.2, 0.4));
        const fly = phase(time, 1.56, 0.4) ** 2 * 7;
        const place = ([x, y]: [number, number]): [number, number] => {
          const [ax, ay] = [x - w / 2, y - h / 2];
          const pull = 1 - bend * 0.45 * Math.exp(-((ax / w) ** 2 + (ay / h) ** 2) * 3) + fly;
          const twist = bend * 0.5 * (1 - Math.hypot(ax, ay) / long);
          return [w / 2 + (ax * Math.cos(twist) - ay * Math.sin(twist)) * pull, h / 2 + (ax * Math.sin(twist) + ay * Math.cos(twist)) * pull];
        };
        ctx.strokeStyle = ctx.fillStyle = RED;
        ctx.globalAlpha = 1 - phase(time, 1.75, 0.25);
        for (const b of boxes) {
          const done = out(phase(time, 0.06 + b.far * 0.75, 0.5));
          if (done <= 0) continue;
          ctx.lineWidth = b.width * (1 + bend * 0.8 + fly);
          ctx.setLineDash(done < 1 ? [b.sum * done, b.sum * 2] : []);
          ctx.beginPath();
          ctx.moveTo(...place(b.corners[0]!));
          for (let i = 1; i <= 4; i++) {
            const [a, c] = [b.corners[i - 1]!, b.corners[i % 4]!];
            for (const part of bend > 0 ? [0.25, 0.5, 0.75, 1] : [1]) ctx.lineTo(...place([mix(a[0], c[0], part), mix(a[1], c[1], part)]));
          }
          ctx.stroke();
        }
        ctx.setLineDash([]);
        // The drop hits the paper.
        const hit = out(phase(time, 0, 0.12));
        ctx.globalAlpha = 1 - phase(time, 0.9, 0.3);
        ctx.beginPath();
        ctx.arc(drop[0], drop[1], hit * (phone ? 34 : 52), 0, 7);
        for (const s of splat) {
          const far = hit * s.far * (phone ? 130 : 230);
          const size = s.size * (1.2 - s.far * 0.7) * (phone ? 0.7 : 1);
          const [x, y] = [drop[0] + Math.cos(s.a) * far, drop[1] + Math.sin(s.a) * far];
          ctx.moveTo(x, y);
          ctx.ellipse(x, y, size * 1.7, size * 0.75, s.a, 0, 7);
        }
        ctx.fill();
        ctx.globalAlpha = 1;
      }
      stars.forEach((star, i) => {
        const pane = i < 4;
        const at = pane ? THROUGH[i]! - HOLD : STOP;
        const end = pane ? THROUGH[i]! : FALL;
        const age = time - at;
        if (age >= 0 && time < end) drawCracks(ctx, star.lines, pane ? out(age / 0.07) : out(age / 0.12) * 0.5 + phase(age, 0.45, 0.4) ** 3 * 0.6);
        // At the stop the dust hangs in the air until the picture falls.
        const dust = pane ? age : age < 0.14 ? age * 2.2 : age < FALL - STOP ? 0.308 + (age - 0.14) * 0.05 : 0.342 + (age - FALL + STOP) * 1.2;
        drawChips(ctx, star.bits, star.x, star.y, dust, long * (pane ? 0.7 : 0.75), pane ? 500 : 700, pane ? 0.7 : 1.5);
      });
    };
    onFrame(tl, draw);
    draw(0);
    return () => print.dispose();
  });
