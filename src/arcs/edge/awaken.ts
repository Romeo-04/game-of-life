import { STATS } from '../../game/types';
import type { Scene } from '../contract';
import { onFrame, pageCopy, paper, preload, random, shader } from '../fx';
import { clamp, mix, out, phase, smooth } from '../kit';
import { el, run } from '../run';
import { asset, SCENE } from './blaze';
import { gleam, sparks, type Cut } from './cuts';
import { score, severed } from './parts';

const panes = STATS.map((stat) => asset(`panel-${stat.toLowerCase()}`));
/* The world is dark. A slice of light shows a picture. Picture 0 is the splash, 1 to 4 the panels, 5 the road of fire. */
const BODY = `${SCENE}
uniform float u_pic, u_band, u_angle, u_fire, u_height, u_rush, u_slide;
uniform vec2 u_mid, u_eye;
vec3 pane(vec2 d) {
  vec2 t = u_eye + d * vec2(1.583, 1.0) / u_height;
  vec3 face = vec3(u_eye, 0.2);
  vec3 c = u_pic < 1.5 ? burn(u_img1, t, face) : u_pic < 2.5 ? burn(u_img2, t, face) : u_pic < 3.5 ? burn(u_img3, t, face) : burn(u_img4, t, face);
  vec2 edge = smoothstep(vec2(0.0), vec2(0.06), t) * smoothstep(vec2(1.0), vec2(0.94), t);
  return c * edge.x * edge.y;
}
/* Fire that rushes at the camera from one point. */
vec3 road(vec2 d) {
  float r = length(d) + 0.001, a = atan(d.y, d.x);
  vec2 dir = d / r;
  float far = 0.3 / r + u_time * 3.2;
  float n = fbm(vec2(dir.x * 2.6 + far, dir.y * 2.6 + far * 0.4));
  float heat = n * smoothstep(0.06, 0.75, r) * 1.6;
  vec3 col = vec3(0.01, 0.03, 0.08) + vec3(0.02, 0.22, 0.6) * smoothstep(0.42, 0.46, heat) + vec3(0.1, 0.42, 0.34) * smoothstep(0.66, 0.70, heat) + vec3(0.7, 0.3, 0.05) * smoothstep(0.95, 1.0, heat);
  float line = step(0.93, noise(vec2(a * 46.0, floor(u_time * 24.0)))) * smoothstep(0.2, 0.6, r);
  return col + vec3(0.6, 0.85, 1.0) * line * 0.8;
}
void main() {
  vec2 uv = screen();
  float ratio = u_res.x / u_res.y;
  vec2 d = (uv - u_mid) * vec2(ratio, 1.0);
  vec2 dir = vec2(cos(u_angle), sin(u_angle));
  float s = dot(d, vec2(-dir.y, dir.x)), along = dot(d, dir);
  float gap = abs(s) - u_band;
  vec3 col = vec3(0.008, 0.012, 0.02);
  if (gap < 0.0) {
    /* The steel smears the picture a little near its borders. */
    vec2 bent = d + dir * (u_slide + (noise(vec2(s * 60.0, 1.0)) - 0.5) * 0.02 * smoothstep(-0.05, 0.0, gap) * step(u_band, 0.6));
    vec3 pic = u_pic < 0.5 ? stagePicture(uv + dir * u_slide) : u_pic < 4.5 ? pane(bent) : road(d);
    float shine = exp(-abs(along + s * 0.5 - mod(u_time * 2.6, 4.0) + 1.6) * 9.0) * step(u_band, 0.6);
    col = pic + vec3(0.5, 0.8, 1.0) * shine * 0.4;
  }
  vec4 f = fire(gap, along + sign(s) * 3.0, u_fire);
  col = mix(col, f.rgb, f.a);
  /* The border of the slice is the edge of the blade. */
  col += vec3(0.65, 0.9, 1.0) * exp(-abs(gap) * mix(420.0, 130.0, clamp(u_fire * 4.0, 0.0, 1.0))) * step(0.0005, u_band) * (1.0 - smoothstep(0.9, 1.3, u_band));
  gl_FragColor = vec4(col + vec3(0.75, 0.92, 1.0) * u_rush, 1.0);
}`;

/** When the slice turns to the next picture. */
const TURNS = [1.62, 2.08, 2.5, 2.88] as const;
const DRAWN = 3.3;
const PASS = 4.62;
const LAST = 4.86;
const HALF = Math.PI / 2;
/** The angle of the slice at each stop. Every turn goes the same way round. */
const ANGLES = [-0.14, -1.2, -1.2 - 0.95, -Math.PI - 0.3, -Math.PI - 1.15] as const;
const EYES: [number, number][] = [[0.43, 0.21], [0.5, 0.25], [0.66, 0.25], [0.42, 0.2], [0.5, 0.28]];

/** A slice of light shows his eyes. It turns through his four panels, opens, and he comes out of the fire. */
export const awaken: Scene = (stage, data, options) =>
  run(stage, options, 0.97, (tl) => {
    preload(asset('splash'), ...panes);
    const [lead] = preload(asset('lead'));
    const root = el('edge-scene');
    stage.append(root);
    const { clientWidth: w, clientHeight: h } = root;
    const phone = w < 700;
    const world = shader(root, BODY, [asset('splash'), ...panes], 'edge-fill', phone ? 0.85 : 0.9);
    const copy = el('edge-copy edge-copy-arc');
    const title = el('edge-title');
    const halves = severed('edge-title-half', '');
    for (const half of halves) half.append(el('edge-word', 'Blue'), el('edge-word edge-word-2', 'Edge.'));
    title.append(...halves);
    const result = score(data);
    copy.append(el('edge-kicker', 'Arc 2'), title, result);
    root.append(copy);
    const page = pageCopy('edge-piece');
    const shade = el('edge-piece-shade');
    page.append(shade);
    root.append(page);
    const sheet = paper(root, 'edge-fill', 1.25);
    const line = el('edge-line', 'You are no longer a sketch.');
    const names = STATS.map((stat) => el('edge-name', stat));
    root.append(line, ...names);

    const r = random(21);
    const long = Math.hypot(w, h) * 1.15;
    const first: Cut = { x: w / 2, y: h * 0.42, a: ANGLES[0] };
    const end: Cut = { x: w * 0.5, y: h * 0.5, a: -0.46 };
    const embers = Array.from({ length: 60 }, () => ({ a: r(0, 6.283), far: r(0.05, 1), speed: r(0.6, 1.6), size: r(1, 3.5) }));

    const clock = { time: 0 };
    tl.to(clock, { time: 8, duration: 8, ease: 'none' })
      .fromTo(line, { opacity: 0, y: 14 }, { opacity: 1, y: 0, duration: 0.3, ease: 'power3.out' }, 0.5)
      .to(line, { opacity: 0, duration: 0.12 }, 1.5);
    names.forEach((name, i) => {
      const from = i % 2 ? 1 : -1;
      tl.fromTo(name, { x: from * w * 0.4, opacity: 0, skewX: from * -30 }, { x: 0, opacity: 1, skewX: 0, duration: 0.16, ease: 'power4.out' }, TURNS[i]! + 0.08)
        .to(name, { x: -from * w * 0.3, opacity: 0, duration: 0.1, ease: 'power4.in' }, (TURNS[i + 1] ?? DRAWN) - 0.06);
    });
    const join = LAST + 0.32;
    tl.fromTo(title, { opacity: 0 }, { opacity: 1, duration: 0.04 }, join)
      .fromTo(halves[0]!, { x: -w * 0.5, y: w * 0.25 }, { x: 0, y: 0, duration: 0.2, ease: 'power4.in' }, join)
      .fromTo(halves[1]!, { x: w * 0.5, y: -w * 0.25 }, { x: 0, y: 0, duration: 0.2, ease: 'power4.in' }, join)
      .fromTo(title, { scale: 1.06 }, { scale: 1, duration: 0.3, ease: 'power3.out' }, join + 0.2)
      .fromTo(copy.firstElementChild!, { opacity: 0, x: -40 }, { opacity: 1, x: 0, duration: 0.2, ease: 'power4.out' }, join + 0.35)
      .fromTo(result.children, { opacity: 0, x: -30 }, { opacity: 1, x: 0, duration: 0.25, stagger: 0.09, ease: 'power4.out' }, join + 0.55);

    // The afterimages are flat blue shapes of him.
    const ghost = document.createElement('canvas');
    const tint = () => {
      if (ghost.width > 300 || !lead!.naturalWidth) return;
      ghost.width = Math.round(lead!.naturalWidth * 0.6);
      ghost.height = Math.round(lead!.naturalHeight * 0.6);
      const g = ghost.getContext('2d');
      if (!g) return;
      g.drawImage(lead!, 0, 0, ghost.width, ghost.height);
      g.globalCompositeOperation = 'source-atop';
      g.globalAlpha = 0.8;
      g.fillStyle = '#14a8ff';
      g.fillRect(0, 0, ghost.width, ghost.height);
    };
    const runner = (ctx: CanvasRenderingContext2D, time: number, shape: CanvasImageSource, alpha: number) => {
      const p = phase(time, DRAWN + 0.12, PASS - DRAWN - 0.12);
      if (p <= 0 || p >= 1 || alpha <= 0 || !lead!.naturalWidth) return;
      // He comes in three steps from side to side, then straight at the camera.
      const near = p ** 3.2;
      const tall = h * mix(0.1, phone ? 3.4 : 4.2, near);
      const side = Math.sin(p * Math.PI * 3) * w * 0.2 * (1 - p) ** 0.6;
      const wide = tall * (lead!.naturalWidth / lead!.naturalHeight);
      const step = Math.abs(Math.sin(p * 26)) * tall * 0.03;
      ctx.save();
      ctx.globalAlpha = alpha * clamp(p * 12) * clamp((1 - p) * 14);
      // His face stays near the middle of the screen as he grows.
      ctx.translate(w / 2 + side, h * mix(0.5, 0.42, near) - step);
      ctx.rotate(-Math.cos(p * Math.PI * 3) * 0.16 * (1 - p));
      ctx.drawImage(shape, -wide / 2, -tall * 0.16, wide, tall);
      ctx.restore();
    };

    const draw = (time: number) => {
      // The slice stands still at each picture and turns very fast between them.
      let [angle, turn, blur] = [ANGLES[0] as number, 0, 0];
      TURNS.forEach((at, i) => {
        const p = phase(time, at - 0.06, 0.2);
        angle += (ANGLES[i + 1]! - ANGLES[i]!) * smooth(p);
        if (p >= 0.5) turn = i + 1;
        blur += Math.sin(p * Math.PI);
      });
      const open = phase(time, DRAWN, 0.2) ** 2;
      const shut = phase(time, PASS, 0.06);
      const again = phase(time, LAST + 0.08, 0.34);
      const finale = time >= PASS + 0.07;
      const pic = finale ? 0 : time >= DRAWN ? 5 : turn;
      const since = time - (TURNS[turn - 1] ?? 0);
      const thin = phone ? 0.075 : 0.1;
      const wide = (phone ? 0.17 : 0.3) * (1 - blur * 0.72);
      const band = finale ? again ** 2 * 1.5 : time >= DRAWN ? mix(0.2, 1.5, open) * (1 - shut) : turn ? wide : out(phase(time, 0.28, 0.5)) * thin + 0.02 * phase(time, 1.1, 0.4);
      const stand = finale ? time - LAST : 0;
      world.draw(time, {
        u_pic: pic, u_band: band, u_angle: finale ? end.a : time >= DRAWN ? mix(angle, ANGLES[4] + HALF * 0.3, open) : angle,
        u_mid: finale ? [0.5, 0.5] : [0.5, turn ? 0.46 : 0.42], u_eye: EYES[turn]!, u_height: (phone ? 1.05 : turn === 2 ? 2.1 : 1.7) + since * 0.12,
        u_fire: finale ? 0.34 * phase(time, LAST, 0.1) * (1 - again * 0.5) : time >= DRAWN ? 0.4 : turn ? 0.05 + blur * 0.1 : 0.025 * phase(time, 0.6, 0.5),
        u_slide: turn && !finale && time < DRAWN ? 0.16 * (1 - out(since / 0.4)) : 0,
        u_look: finale ? (phone ? [0.5, 0.26] : [0.56, 0.3]) : [0.43, 0.212], u_aim: finale ? (phone ? [0.5, 0.26] : [0.71, 0.33]) : [0.5, 0.42], u_focus: phone ? [0.4, 0] : [0.5, 0.2],
        u_zoom: finale ? mix(1.9, phone ? 1 : 1.1, out(stand / 1.3)) + stand * 0.008 : (phone ? 0.85 : 1.75) + time * 0.06,
        u_side: finale ? 1 : 0, u_phone: phone ? 1 : 0, u_flash: 0,
        u_rush: Math.exp(-Math.abs(time - DRAWN - 0.1) * 18) * 0.6 + Math.exp(-Math.abs(time - PASS) * 22) * 0.75 + Math.exp(-Math.abs(time - join - 0.2) * 24) * 0.3,
      });
      // The light goes out of the page, and only the cut is left.
      page.style.visibility = time < 0.36 ? 'visible' : 'hidden';
      shade.style.opacity = String(time < 0.02 ? 0 : 0.55 + 0.45 * phase(time, 0.1, 0.24));
      if (!sheet) return;
      const { ctx } = sheet;
      ctx.clearRect(0, 0, w, h);
      gleam(ctx, first, long, phase(time, 0.3, 0.4) * 0.5, phase(time, 0.01, 0.1), 3.4, 1 - phase(time, 0.34, 0.35));
      sparks(ctx, first, long * 0.8, time - 0.08, 3, 40, 1.2);
      if (time > DRAWN && time < PASS + 0.3) {
        ctx.globalCompositeOperation = 'lighter';
        ctx.fillStyle = '#9fe4ff';
        for (const e of embers) {
          const far = ((e.far + (time - DRAWN) * e.speed) % 1) ** 2 * long * 0.6;
          ctx.globalAlpha = clamp(far / 200) * (1 - shut);
          ctx.fillRect(w / 2 + Math.cos(e.a) * far, h / 2 + Math.sin(e.a) * far, e.size * (1 + far / 300), e.size);
        }
        ctx.globalAlpha = 1;
        ctx.globalCompositeOperation = 'source-over';
        tint();
        for (let i = 5; i >= 1; i--) runner(ctx, time - i * 0.05, ghost, 0.62 - i * 0.1);
        runner(ctx, time, lead!, 1);
      }
      gleam(ctx, end, long, phase(time, LAST + 0.14, 0.4), phase(time, LAST, 0.07), 6, 1 - phase(time, LAST + 0.2, 0.35));
      sparks(ctx, end, long * 0.8, time - LAST - 0.05, 41, 60, 1.6);
      const box = title.getBoundingClientRect();
      const seam: Cut = { x: box.left + box.width / 2, y: box.top + box.height / 2, a: -0.46 };
      gleam(ctx, seam, box.width * 1.5, 0, 1, 4, time > join + 0.19 ? 1 - phase(time, join + 0.2, 0.3) : 0);
      sparks(ctx, seam, box.width, time - join - 0.2, 61, 50, 1.3);
    };
    onFrame(tl, draw);
    draw(0);
    return () => world.dispose();
  });
