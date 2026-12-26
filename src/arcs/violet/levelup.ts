import type { Scene } from '../contract';
import { onFrame, pageParts, paper, preload, random, shader } from '../fx';
import { clamp, mix, out, phase, smooth, spot } from '../kit';
import { el, run } from '../run';
import { asset, condense, image, letters, score } from './shared';
import { eyes, SMOKE } from './smoke';

const BODY = `${SMOKE}
uniform float u_ink, u_open, u_push, u_phone;
uniform vec2 u_eye, u_focus;
void main() {
  vec2 uv = screen();
  float ratio = u_res.x / u_res.y;
  float s = smoke(vec2(uv.x * ratio, uv.y) * 2.3, u_time);
  float border = min(min(uv.x, 1.0 - uv.x) * ratio, min(uv.y, 1.0 - uv.y) * 1.3);
  float front = u_ink * 1.5 - 0.3 - border - (s - 0.5) * 0.9;
  float ink = smoothstep(0.0, 0.02, front);
  vec3 col = NIGHT + VIOLET * pow(s, 3.2) * 0.35;

  float far = length((uv - u_eye) * vec2(ratio, 1.0));
  float burn = u_open * 2.4 - far - (s - 0.5) * 0.9;
  float lit = step(0.001, u_open);
  float open = smoothstep(0.0, 0.015, burn) * lit;
  /* The heat of the fire bends the picture near the edge. */
  vec2 heat = vec2(noise(uv * 18.0 + u_time * 3.0) - 0.5, noise(uv * 18.0 - u_time * 3.0) - 0.5) * 0.05 * exp(-max(burn, 0.0) / 0.12);
  vec3 pic = texture2D(u_img0, cover((uv - u_eye) / u_push + u_eye + heat, u_size0, u_focus)).rgb;
  float veil = mix(smoothstep(0.66, 0.2, uv.x + (s - 0.5) * 0.5), smoothstep(0.46, 0.66, uv.y + (s - 0.5) * 0.3), u_phone);
  pic = mix(pic, NIGHT + VIOLET * pow(s, 2.6) * 0.3, veil * 0.94);
  col = mix(col, pic, open) + ember(burn, 0.05, s) * lit * (1.0 - smoothstep(0.85, 1.0, u_open));
  vec3 rim = VIOLET * exp(-abs(front) / 0.02) * (1.0 - smoothstep(0.8, 1.0, u_ink));
  gl_FragColor = vec4(col * ink + rim, min(1.0, ink + rim.b * 0.5));
}`;

const DARK = 0.62;
const SHUT = 1.32;
const BURN = 1.42;

/** The dark drinks the page. It opens its eyes. Then the picture burns through from his. */
export const levelUp: Scene = (stage, data, options) =>
  run(stage, options, 0.9, (tl) => {
    preload(asset('splash'), asset('shadow'));
    const root = el('violet-scene');
    stage.append(root);
    const { clientWidth: w, clientHeight: h } = root;
    const phone = w < 700;
    const count = phone ? 8 : 12;
    const r = random(31);
    // Each strip cuts its own part out of a page copy. Strips of the full size drop frames.
    const wide = Math.ceil(w / count) + 1;
    const lefts = Array.from({ length: count }, (_, i) => Math.floor((i * w) / count));
    const copies = pageParts('', lefts.map((left) => ({ left, top: 0, right: left + wide, bottom: h })));
    const strips = lefts.map((left, i) => {
      const page = el('violet-strip');
      Object.assign(page.style, { left: `${left}px`, width: `${wide}px` });
      const copy = copies[i]!;
      Object.assign(copy.style, { left: `${-left}px`, width: `${w}px` });
      page.append(copy);
      root.append(page);
      return { page, delay: (1 - Math.abs((i + 0.5) / count - 0.5) * 2) * 0.2 + r(0, 0.12), long: r(1.4, 3.2), side: r(-30, 30) };
    });
    const smoke = shader(root, BODY, [asset('splash')], 'violet-fill', phone ? 0.75 : 0.85);
    const shadow = image('violet-shadow violet-shadow-near', 'shadow');
    const sheet = paper(root, 'violet-fill', 1.25);
    const copy = el('violet-copy');
    const number = el('violet-number');
    const old = letters('violet-old', String(data.fromLevel));
    const next = letters('violet-new', String(data.toLevel));
    number.append(old, next);
    const result = score(data);
    copy.append(el('violet-kicker', `${data.stat} / Level up`), number, result);
    root.append(shadow, copy);

    const focus: [number, number] = phone ? [0.62, 0.2] : [0.5, 0.25];
    const eye = spot(w, h, [0.645, 0.36], focus);
    // One pair for each field of a loose grid, so that they never sit in a row.
    const [across, down] = phone ? [3, 6] : [6, 3];
    const crowd = Array.from({ length: across * down }, (_, i) => ({
      x: ((i % across) + r(0.2, 0.8)) / across, y: (Math.floor(i / across) + r(0.15, 0.85)) / down,
      size: (i % 4 === 1 ? r(70, 130) : r(14, 44)) * (phone ? 0.6 : 1), delay: r(0, 0.3), tilt: r(-0.25, 0.25),
    }));
    const clock = { time: 0 };
    tl.to(clock, { time: 3.5, duration: 3.5, ease: 'none' })
      .fromTo(shadow, { opacity: 0, scale: 0.35, xPercent: -50, yPercent: -46 }, { opacity: 1, scale: 0.75, duration: 0.2, ease: 'power2.out' }, SHUT - 0.02)
      .to(shadow, { scale: 2.6, yPercent: -34, duration: 0.34, ease: 'power3.in' }, SHUT + 0.12)
      .to(shadow, { opacity: 0, duration: 0.16 }, SHUT + 0.26)
      .fromTo(copy.firstElementChild!, { opacity: 0, x: -24 }, { opacity: 1, x: 0, duration: 0.25 }, 1.85)
      .to(old.children, { opacity: 0, filter: 'blur(26px)', y: -110, scaleY: 1.8, duration: 0.4, stagger: 0.05, ease: 'power2.in' }, 2.02)
      .fromTo(result.children, { opacity: 0, y: 26 }, { opacity: 1, y: 0, duration: 0.3, stagger: 0.08, ease: 'power3.out' }, 2.5);
    condense(tl, old.children, 1.62);
    condense(tl, next.children, 2.22);
    const sparks = Array.from({ length: 90 }, () => ({ a: r(0, 6.283), at: r(0.1, 0.9), rise: r(60, 300), size: r(1, 4.5), sway: r(0, 6), life: r(0.5, 1.3) }));
    const draw = (time: number) => {
      const ink = time < 0.12 ? (time / 0.12) * 0.42 : mix(0.42, 1.02, phase(time, 0.12, DARK - 0.12) ** 2);
      const open = smooth(phase(time, BURN, 0.95));
      smoke.draw(time, { u_ink: ink, u_open: open, u_push: mix(1.4, 1.03, out(phase(time, BURN, 1.6))) + time * 0.008, u_phone: phone ? 1 : 0, u_eye: eye, u_focus: focus });
      for (const { page, delay, long, side } of strips) {
        const p = phase(time, 0.02 + delay, 0.5) ** 2;
        page.style.visibility = time > DARK + 0.1 ? 'hidden' : 'visible';
        page.style.transform = `translate3d(${side * p}px,${p * 34}%,0) scaleY(${1 + p * long})`;
      }
      if (!sheet) return;
      const { ctx } = sheet;
      ctx.clearRect(0, 0, w, h);
      for (const one of crowd) {
        const open = out(phase(time, 0.52 + one.delay, 0.16)) * (1 - phase(time, SHUT - 0.05, 0.05)) * (one.delay > 0.2 && time > 1.08 && time < 1.14 ? 0.1 : 1);
        eyes(ctx, one.x * w, one.y * h, one.size * (1 + phase(time, 0.52, 0.8) * 0.12), open, one.tilt);
      }
      // Embers leave the burning edge and rise.
      for (const spark of sparks) {
        const born = BURN + spark.at * 0.6;
        const age = time - born;
        if (age < 0 || age > spark.life) continue;
        const far = smooth(phase(born, BURN, 0.95)) * 2.2 * h;
        ctx.globalAlpha = clamp(1.3 - age / spark.life) * 0.95;
        ctx.fillStyle = age < 0.15 ? '#ffffff' : '#b184ff';
        ctx.beginPath();
        ctx.arc(eye[0] * w + Math.cos(spark.a) * far + Math.sin(spark.sway + age * 6) * 16, eye[1] * h + Math.sin(spark.a) * far - spark.rise * age, spark.size * (1 - age / spark.life * 0.7), 0, 7);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    };
    onFrame(tl, draw);
    draw(0);
    return () => smoke.dispose();
  });
