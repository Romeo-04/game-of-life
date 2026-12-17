import { STATS } from '../../game/types';
import type { Scene } from '../contract';
import { onFrame, pageCopy, paper, preload, random, shader } from '../fx';
import { clamp, mix, out, phase, smooth } from '../kit';
import { el, run } from '../run';
import { asset, condense, image, letters, score } from './shared';
import { eyes, SMOKE } from './smoke';

const panes = STATS.map((stat) => asset(`panel-${stat.toLowerCase()}`));
const BODY = `${SMOKE}
uniform float u_a, u_b, u_c, u_d, u_swirl, u_point, u_ring, u_light, u_floor, u_phone, u_aim;
float ratio;
void pane(sampler2D img, vec2 size, vec2 uv, vec2 centre, vec2 box, float open, float s, inout vec3 col) {
  if (open <= 0.0) return;
  vec2 k = (uv - centre) / box;
  float far = pow(pow(abs(k.x), 4.0) + pow(abs(k.y), 4.0), 0.25);
  float b = open * 1.26 - far - (s - 0.5) * 1.1;
  float shape = box.x * ratio / box.y, art = size.x / size.y;
  vec2 t = k * 0.5 * vec2(min(1.0, shape / art), min(1.0, art / shape)) * (0.82 - open * 0.08) + vec2(0.5, shape > art ? 0.34 : 0.5);
  col = mix(col, texture2D(img, t).rgb * 1.12, smoothstep(0.0, 0.04, b));
  col += ember(b, 0.07, s);
}
void main() {
  vec2 uv = screen();
  ratio = u_res.x / u_res.y;
  vec2 heart = vec2(0.5, mix(0.46, 0.4, u_phone));
  vec2 d = (uv - heart) * vec2(ratio, 1.0);
  float r = length(d);
  /* The ring of the blast pushes the picture outward. */
  float wave = r - u_ring;
  if (u_ring > 0.0) d -= normalize(d + 0.0001) * exp(-wave * wave / 0.006) * 0.16;
  float turn = u_swirl * 9.0 * exp(-r * 1.6);
  d = mat2(cos(turn), sin(turn), -sin(turn), cos(turn)) * d * (1.0 + u_swirl * u_swirl * u_swirl * 26.0);
  vec2 at = d / vec2(ratio, 1.0) + heart;
  float s = smoke(vec2(at.x * ratio, at.y) * 2.0, u_time);
  vec3 col = NIGHT + VIOLET * pow(s, 3.2) * 0.4;
  float level = mix(0.8, 0.66, u_phone);
  float floorGlow = exp(-abs(at.y - level) / 0.11) * exp(-abs(at.x - 0.5) * 1.6);
  col += VIOLET * floorGlow * u_floor * (0.35 + s * 1.1) + HOT * exp(-abs(at.y - level) / 0.004) * exp(-abs(at.x - 0.5) * 3.5) * u_floor * 0.55;
  if (u_phone > 0.5) {
    pane(u_img0, u_size0, at, vec2(0.5, 0.135), vec2(0.5, 0.125), u_a, s, col);
    pane(u_img1, u_size1, at, vec2(0.5, 0.385), vec2(0.5, 0.125), u_b, s, col);
    pane(u_img2, u_size2, at, vec2(0.5, 0.635), vec2(0.5, 0.125), u_c, s, col);
    pane(u_img3, u_size3, at, vec2(0.5, 0.885), vec2(0.5, 0.125), u_d, s, col);
  } else {
    pane(u_img0, u_size0, at, vec2(0.22, 0.26), vec2(0.235, 0.26), u_a, s, col);
    pane(u_img1, u_size1, at, vec2(0.78, 0.26), vec2(0.235, 0.26), u_b, s, col);
    pane(u_img2, u_size2, at, vec2(0.22, 0.76), vec2(0.235, 0.26), u_c, s, col);
    pane(u_img3, u_size3, at, vec2(0.78, 0.76), vec2(0.235, 0.26), u_d, s, col);
  }
  /* Everything is drunk by one point. */
  col *= 1.0 - smoothstep(0.55, 1.0, u_swirl);
  col += (VIOLET * 0.016 / (r + 0.004) + HOT * 0.0016 / (r * r + 0.0006)) * u_point;
  if (u_ring > 0.0) {
    vec2 sun = vec2(u_aim, mix(0.42, 0.3, u_phone));
    vec2 g = (uv - sun) * vec2(ratio, 1.0);
    float gr = length(g);
    float a = atan(g.y, g.x);
    float ray = fbm(vec2(a * 5.0, gr * 1.1 - u_time * 0.7));
    float behind = smoothstep(0.1, -0.12, r - u_ring + (s - 0.5) * 0.5);
    vec3 storm = NIGHT + VIOLET * (pow(s, 2.0) * 1.5 * exp(-gr * 1.35) + pow(ray, 3.0) * 1.9 * exp(-gr * 1.1)) + HOT * exp(-gr / 0.16) * 0.5;
    storm *= mix(1.0, smoothstep(-0.05, 0.55, uv.x + (s - 0.5) * 0.4), 1.0 - u_phone) * 0.9 + 0.1;
    storm *= mix(1.0, smoothstep(0.86, 0.5, uv.y) * 0.9 + 0.1, u_phone);
    col = mix(col, storm, behind);
    col += (VIOLET * exp(-abs(wave) / 0.07) * 1.4 + HOT * exp(-abs(wave) / 0.018)) * (1.0 - smoothstep(0.5, 1.5, u_ring));
  }
  col += HOT * u_light;
  gl_FragColor = vec4(col, 1.0);
}`;

const STAND = 1.15;
const OPEN = 2.95;
const VORTEX = 4.5;
const HOLD = 5.1;
const BOOM = 5.5;

/** The sun goes down behind the page, the shadow stands up, opens four windows and drinks them. */
export const awaken: Scene = (stage, data, options) =>
  run(stage, options, 0.97, (tl) => {
    preload(...panes, asset('shadow'), asset('lead'));
    const root = el('violet-scene');
    stage.append(root);
    const { clientWidth: w, clientHeight: h } = root;
    const phone = w < 700;
    const smoke = shader(root, BODY, panes, 'violet-fill', phone ? 0.7 : 0.8);
    const wings = [-1, 1].map((side) => {
      const wing = image(`violet-wing violet-wing-${side < 0 ? 'left' : 'right'}`, 'shadow');
      root.append(wing);
      return { wing, side };
    });
    const lead = image('violet-lead', 'lead');
    const stand = el('violet-stand');
    const shadow = image('violet-shadow', 'shadow');
    stand.append(shadow);
    const page = pageCopy('violet-page');
    root.append(lead, stand, page);
    const sheet = paper(root, 'violet-fill', 1.25);
    const line = letters('violet-line', 'The dark learned your name.');
    const names = STATS.map((stat, i) => el(`violet-pane violet-pane-${i + 1}`, stat));
    const copy = el('violet-copy violet-copy-arc');
    const title = el('violet-title');
    title.append(letters('', 'Violet'), letters('', 'Hour.'));
    const result = score(data);
    copy.append(el('violet-kicker', 'Arc 3'), title, result);
    root.append(...names, line, copy);

    // What stands on the page throws a shadow.
    const blocks = [...page.querySelectorAll('h1 span, h2, .quest-shell, .side-quest, .stat, .player, .finish, nav a, .reward, .arc')]
      .map((node) => node.getBoundingClientRect()).filter((b) => b.width > 0 && b.bottom > 0 && b.top < h).slice(0, 40);
    const clock = { time: 0 };
    tl.to(clock, { time: 8, duration: 8, ease: 'none' })
      // It lies on the floor, then folds up at the feet.
      .fromTo(shadow, { opacity: 0, rotationX: 86, scaleY: 1.7, transformOrigin: '50% 100%' }, { opacity: 1, duration: 0.3 }, STAND - 0.1)
      .to(shadow, { rotationX: 0, scaleY: 1, duration: 0.85, ease: 'back.out(1.5)' }, STAND + 0.35)
      .to(shadow, { scale: 1.07, duration: 2, ease: 'sine.inOut' }, STAND + 1.25)
      .fromTo(line.children, { opacity: 0 }, { opacity: 1, duration: 0.2, stagger: 0.028 }, 1.75)
      .to(line.children, { opacity: 0, filter: 'blur(12px)', y: -30, duration: 0.3, stagger: 0.008 }, OPEN - 0.1)
      .to(shadow, { opacity: phone ? 0 : 1, duration: 0.4 }, OPEN + 0.15)
      .fromTo(names, { opacity: 0, letterSpacing: '1.2em' }, { opacity: 1, letterSpacing: '0.24em', duration: 0.45, stagger: 0.22, ease: 'power3.out' }, OPEN + 0.25)
      .to(names, { x: (i: number) => (phone ? 0 : i % 2 ? -0.28 : 0.28) * w, y: (i: number) => (phone ? 0.28 - i * 0.2 : i < 2 ? 0.2 : -0.28) * h, scale: 0, rotation: 200, duration: 0.5, stagger: 0.03, ease: 'power3.in' }, VORTEX)
      .to(stand, { scale: 0, rotation: 320, duration: 0.6, ease: 'power3.in' }, VORTEX + 0.02)
      .set([stand, ...names], { opacity: 0 }, HOLD)
      .fromTo(lead, { opacity: 0, scale: 0.25, x: phone ? 0 : -0.2 * w }, { opacity: 1, scale: 1.05, x: 0, duration: 0.5, ease: 'expo.out' }, BOOM + 0.04)
      .to(lead, { scale: 1, duration: 2, ease: 'sine.out' }, BOOM + 0.54);
    for (const { wing, side } of wings) {
      tl.fromTo(wing, { opacity: 0, scale: 0.2, rotation: side * -60, scaleX: side * 0.2 }, { opacity: 0.95, scale: 1, scaleX: side, rotation: side * 15, duration: 0.8, ease: 'back.out(1.4)' }, BOOM + 0.16)
        .to(wing, { rotation: side * 21, duration: 1.6, ease: 'sine.inOut' }, BOOM + 0.96);
    }
    tl.fromTo(copy.firstElementChild!, { opacity: 0, x: -24 }, { opacity: 1, x: 0, duration: 0.3 }, BOOM + 0.4)
      .fromTo(result.children, { opacity: 0, y: 26 }, { opacity: 1, y: 0, duration: 0.3, stagger: 0.08 }, BOOM + 1.1);
    condense(tl, title.querySelectorAll('.violet-letter'), BOOM + 0.35);

    const r = random(77);
    const drops = Array.from({ length: 110 }, () => ({ a: r(0, 6.283), speed: r(0.3, 1.8), size: r(2, 15), long: r(1, 5), delay: r(0, 0.08) }));
    const draw = (time: number) => {
      const open = STATS.map((_, i) => smooth(phase(time, OPEN + i * 0.22, 0.7)));
      const swirl = phase(time, VORTEX, HOLD - VORTEX) ** 1.6;
      const boom = time - BOOM;
      smoke.draw(time, {
        u_a: open[0]!, u_b: open[1]!, u_c: open[2]!, u_d: open[3]!, u_swirl: boom > 0 ? 0 : swirl,
        u_point: boom > 0 ? 0 : smooth(phase(time, HOLD - 0.25, 0.2)) * (0.75 + 0.25 * Math.sin(time * 40)) * (1 + phase(time, HOLD, BOOM - HOLD) * 0.8),
        u_ring: boom > 0 ? 0.02 + out(boom / 1.5) * 2.1 : 0, u_light: boom > 0 ? Math.exp(-boom * 9) : 0,
        u_floor: smooth(phase(time, STAND - 0.2, 0.6)) * (1 - phase(time, VORTEX, 0.4)), u_phone: phone ? 1 : 0, u_aim: phone ? 0.5 : 0.7,
      });
      page.style.visibility = time < 1.25 ? 'visible' : 'hidden';
      page.style.opacity = String(1 - phase(time, 0.95, 0.3));
      if (!sheet) return;
      const { ctx } = sheet;
      ctx.clearRect(0, 0, w, h);
      if (time < 1.25) {
        const long = (0.1 * phase(time, 0, 0.1) + phase(time, 0.05, 0.95) ** 2 * 1.5) * h;
        const [sx, sy] = [-0.5 * long, long];
        ctx.globalAlpha = 1 - phase(time, 1, 0.25);
        ctx.fillStyle = '#08040d';
        ctx.beginPath();
        for (const b of blocks) {
          // The outline of a box that is pulled down to the left.
          ctx.moveTo(b.left, b.top);
          for (const [x, y] of [[b.right, b.top], [b.right, b.bottom], [b.right + sx, b.bottom + sy], [b.left + sx, b.bottom + sy], [b.left + sx, b.top + sy]] as const) ctx.lineTo(x, y);
          ctx.closePath();
        }
        ctx.fill('nonzero');
        // The things themselves stay lit until the night has them too.
        ctx.globalCompositeOperation = 'destination-out';
        ctx.globalAlpha = 1 - phase(time, 0.5, 0.45);
        for (const b of blocks) ctx.fillRect(b.left, b.top, b.width, b.height);
        ctx.globalCompositeOperation = 'source-over';
        const sun = ctx.createLinearGradient(w, 0, w * 0.2, h);
        sun.addColorStop(0, '#b184ff55');
        sun.addColorStop(0.4, '#5a1f9966');
        sun.addColorStop(1, '#08040dee');
        ctx.globalAlpha = smooth(phase(time, 0, 0.8)) * (1 - phase(time, 1, 0.25));
        ctx.fillStyle = sun;
        ctx.fillRect(0, 0, w, h);
      }
      if (boom > 0 && boom < 1.3) {
        // Drops of ink that fly out of the blast.
        const [cx, cy] = [w * 0.5, h * (phone ? 0.4 : 0.46)];
        for (const d of drops) {
          const age = boom - d.delay;
          if (age <= 0) continue;
          const far = out(age / 1.1) * d.speed * Math.max(w, h) * 0.75;
          const stretch = 1 + d.long * Math.exp(-age * 4);
          ctx.save();
          ctx.translate(cx + Math.cos(d.a) * far, cy + Math.sin(d.a) * far + 240 * age * age);
          ctx.rotate(d.a);
          ctx.globalAlpha = clamp((1.3 - age) * 1.6);
          ctx.fillStyle = d.size > 11 ? '#8f4dff' : '#0a0510';
          ctx.beginPath();
          ctx.ellipse(0, 0, d.size * stretch, d.size * mix(0.4, 1, age), 0, 0, 7);
          ctx.fill();
          ctx.restore();
        }
        ctx.globalAlpha = 1;
      }
      // The two eyes of the shadow open when it has stood up.
      const look = out(phase(time, STAND + 1, 0.14)) * (time < (phone ? OPEN + 0.2 : VORTEX) ? 1 : 0) * (time > 2.72 && time < 2.8 ? 0.05 : 1);
      if (look > 0) {
        const box = shadow.getBoundingClientRect();
        eyes(ctx, box.left + box.width * 0.515, box.top + box.height * 0.232, box.width * 0.075, look, 0.05);
      }
    };
    onFrame(tl, draw);
    draw(0);
    return () => smoke.dispose();
  });
