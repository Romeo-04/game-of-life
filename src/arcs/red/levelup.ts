import type { Scene } from '../contract';
import { boxAround, onFrame, pageParts, paper, preload, random, shader, shards } from '../fx';
import { mix, out, phase, spot } from '../kit';
import { el, run } from '../run';
import { chips, cracks, drawChips, drawCracks, PRINT } from './print';
import { asset, image, jolts, plates, score, shake, slab, stamp } from './shared';

const BODY = `${PRINT}
uniform float u_open, u_push, u_dot;
uniform vec2 u_hit, u_focus, u_plate, u_eye, u_shift;
void main() {
  vec2 uv = screen();
  vec2 px = gl_FragCoord.xy;
  vec2 d = (uv - u_hit) * vec2(u_res.x / u_res.y, 1.0);
  float r = length(d);
  /* The rays are drawn again twelve times in a second, like on film. */
  float film = floor(u_time * 12.0);
  float rays = step(0.56 - r * 0.1, ray(d, 24.0, film)) * smoothstep(0.1, 0.34, r);
  vec3 col = mix(RED, COAL, max(rays, dots(px, u_dot, smoothstep(0.35, 1.25, r))));
  col = mix(col, BONE, step(r + ray(d, 9.0, film) * 0.22, 0.24));

  if (u_open > 0.0) {
    float jag = r / (0.55 + 0.9 * ray(d, 8.0, 2.0)) + (noise(px * 0.05) - 0.5) * 0.04;
    float hole = u_open * 3.4 - jag;
    vec2 at = (uv - u_eye) / u_push + u_eye + u_shift;
    /* Red plate beside the black plate. */
    vec3 key = texture2D(u_img0, cover(at, u_size0, u_focus)).rgb;
    float plate = texture2D(u_img0, cover(at + u_plate, u_size0, u_focus)).r;
    vec3 pic = vec3(max(plate, key.g), key.g, key.b);
    col = mix(col, BONE, step(0.0, hole));
    col = mix(col, pic, step(0.05 + noise(px * 0.16) * 0.05, hole));
  }
  gl_FragColor = vec4(col, 1.0);
}`;

const HITS = [0, 0.24, 0.5] as const;
const BREAK = 0.64;
const THROUGH = 1.24;
const SLAM = 1.66;

/** Fast, then the pieces hang in the air, then they fall. */
const warp = (p: number) => (p < 0.13 ? p * 1.7 : p < 0.5 ? 0.221 + (p - 0.13) * 0.3 : 0.332 + (p - 0.5) * 1.9);

/** Three kicks against the page from the other side. The third one breaks it, and he comes through. */
export const levelUp: Scene = (stage, data, options) =>
  run(stage, options, 0.9, (tl) => {
    preload(asset('splash'), asset('lead'));
    const root = el('red-scene');
    stage.append(root);
    const { clientWidth: w, clientHeight: h } = root;
    const phone = w < 700;
    const r = random(41);
    const hit: [number, number] = phone ? [0.3, 0.6] : [0.48, 0.62];
    const print = shader(root, BODY, [asset('splash')], 'red-fill', phone ? 1 : 0.9);

    const lead = image('red-kick', 'lead');
    Object.assign(lead.style, { left: `${hit[0] * 100}%`, top: `${hit[1] * 100}%` });
    const glass = el('red-glass');
    root.append(lead, glass);
    const broken = shards(19, hit[0] * 100, hit[1] * 100, phone ? 5 : 7, 1);
    // A piece moves with its clip, so it only ever shows the part of the screen inside its corners.
    const copies = pageParts('red-piece', broken.map((shard) => boxAround(shard.points.map(([x, y]): [number, number] => [(x / 100) * w, (y / 100) * h]))));
    const pieces = broken.map((shard, i) => {
      const node = copies[i]!;
      node.style.clipPath = shard.clip;
      node.style.transformOrigin = `${shard.x}% ${shard.y}%`;
      glass.append(node);
      return {
        node, dx: (shard.x / 100 - hit[0]) * w, dy: (shard.y / 100 - hit[1]) * h,
        depth: (1 - shard.ring) * 900 + r(250, 720), spin: r(-150, 150), tilt: [r(-3, 3), r(-3, 3), r(-3, 3)] as const,
      };
    });
    const sheet = paper(root, 'red-fill', 1.25);
    const side = slab(phone);
    const copy = el('red-copy');
    const number = el('red-number');
    const old = plates('red-old', String(data.fromLevel));
    const next = plates('red-new', String(data.toLevel));
    const result = score(data);
    number.append(old, next);
    copy.append(el('red-kicker', `${data.stat} / Level up`), number, result);
    side.append(copy);
    root.append(side);

    const focus: [number, number] = phone ? [0.66, 0.3] : [0.5, 0.3];
    const eye = spot(w, h, [0.53, 0.27], focus);
    const long = Math.hypot(w, h);
    const points: readonly (readonly [number, number])[] = [[0.24, 0.3], [0.78, 0.28], hit];
    const stars = points.map(([x, y], i) => cracks(3 + i, w * x, h * y, long * [0.42, 0.5, 0.8][i]!, [8, 9, 13][i]!));
    const dust = [chips(7, 22, 0.6), chips(8, 26, 0.7), chips(9, phone ? 60 : 120, phone ? 0.8 : 1.2)];
    const camera = jolts(41, [[HITS[0], 16], [HITS[1], 20], [HITS[2], 30], [BREAK, 34], [THROUGH + 0.2, 30], [SLAM + 0.17, 22], [2.22, 18]]);

    const clock = { time: 0 };
    tl.to(clock, { time: 3.5, duration: 3.5, ease: 'none' })
      .fromTo(lead, { opacity: 0, scale: 0.1 }, { opacity: 1, scale: phone ? 0.9 : 0.92, duration: 0.14, ease: 'power4.out' }, BREAK - 0.02)
      .to(lead, { scale: phone ? 1 : 1.04, duration: THROUGH - BREAK - 0.12, ease: 'none' }, BREAK + 0.12)
      .to(lead, { scale: 5.5, duration: 0.24, ease: 'power3.in' }, THROUGH)
      .set(lead, { opacity: 0 }, THROUGH + 0.24)
      .fromTo(side, phone ? { yPercent: 115, rotation: 5 } : { xPercent: -115, rotation: -5 }, { xPercent: 0, yPercent: 0, rotation: 0, duration: 0.17, ease: 'power4.in' }, SLAM)
      .fromTo(copy.firstElementChild!, { opacity: 0, x: -40 }, { opacity: 1, x: 0, duration: 0.12, ease: 'power4.out' }, SLAM + 0.2)
      .fromTo(old, { rotation: 0, yPercent: 0, opacity: 1 }, { rotation: 38, yPercent: 130, duration: 0.42, ease: 'power2.in' }, 2.2)
      .set(old, { opacity: 0 }, 2.62)
      .fromTo(result.children, { opacity: 0, scale: 1.7 }, { opacity: 1, scale: 1, duration: 0.1, stagger: 0.09, ease: 'power4.in' }, 2.5);
    stamp(tl, old, SLAM + 0.1, -1);
    stamp(tl, next, 2.12);

    const draw = (time: number) => {
      root.style.transform = shake(camera, time);
      const late = Math.max(0, time - THROUGH - 0.5);
      const loose = 0.03 * Math.exp(-late * 5) + (time > 2.9 ? 0.0025 : 0.005);
      print.draw(time, {
        u_open: phase(time, THROUGH + 0.12, 0.34), u_push: mix(1.75, phone ? 1.08 : 1.14, out(phase(time, THROUGH + 0.12, 0.9))) + time * 0.008,
        u_dot: phone ? 9 : 12, u_hit: hit, u_focus: focus, u_eye: eye, u_shift: phone ? [0, 0.02] : [-0.06, 0], u_plate: [loose, loose * 0.6],
      });
      const broken = time - BREAK;
      const p = broken > 0 ? warp(broken) : 0;
      const bent = HITS.reduce<number>((sum, at, i) => sum + out(phase(time, at, 0.07)) * [0.5, 0.9, 2.2][i]!, 0);
      for (const { node, dx, dy, depth, spin, tilt } of pieces) {
        node.style.visibility = p > 1.4 ? 'hidden' : 'visible';
        const far = p * 2.1 + bent * 0.006;
        node.style.transform = `translate3d(${dx * far}px,${dy * far + 520 * p * p}px,${depth * Math.min(p * 2, 1.15)}px) `
          + `rotateX(${tilt[0] * bent + spin * p}deg) rotateY(${tilt[1] * bent - spin * 0.8 * p}deg) rotateZ(${tilt[2] * bent * 0.3 + spin * 0.5 * p}deg)`;
      }
      if (!sheet) return;
      const { ctx } = sheet;
      ctx.clearRect(0, 0, w, h);
      HITS.forEach((at, i) => {
        if (broken < 0) drawCracks(ctx, stars[i]!, out(phase(time, at - 0.01, 0.09)) * 0.95 + phase(time, at, 0.6) * 0.08);
        const age = i === 2 ? (broken > 0 ? warp(broken) * 1.5 : 0) : time - at;
        drawChips(ctx, dust[i]!, points[i]![0] * w, points[i]![1] * h, age, long * [0.25, 0.3, 0.85][i]!);
      });
    };
    onFrame(tl, draw);
    draw(0);
    return () => print.dispose();
  });
