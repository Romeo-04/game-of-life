import type { Scene } from '../contract';
import { onFrame, pageCopy, paper, preload, random, shader } from '../fx';
import { clamp, mix, out, phase, smooth } from '../kit';
import { el, run } from '../run';
import { asset, PICTURE, place } from './paint';
import { bits, burst } from './petals';
import { score } from './shared';

const BODY = `${PICTURE}
uniform vec2 u_at;
uniform float u_front;
void main() {
  vec2 uv = screen();
  vec2 p = vec2(uv.x * u_res.x / u_res.y, uv.y);
  float n = fbm(p * 2.6), f = fbm(p * 9.0 + 4.0);
  vec2 away = p - vec2(u_at.x * u_res.x / u_res.y, u_at.y);
  float far = length(away);
  /* Long fingers of pigment run ahead of the front. */
  float finger = noise(away / (far + 0.001) * 5.0 + 20.0) * 0.36 * smoothstep(0.0, 0.5, far);
  float b = u_front - far + (n - 0.5) * 0.55 + (f - 0.5) * 0.16 + finger;
  vec4 o = vec4(0.0);
  wash(o, COBALT, b + 0.10 + 0.28 * n, f);
  wash(o, ROSE, b + 0.14 * f, n);
  wash(o, SUN, b - 0.08, f);
  o = mix(o, vec4(painting(uv, n, f), 1.0), smoothstep(0.0, 0.012, b - 0.2));
  gl_FragColor = o;
}`;

const HIT = 0.62;
const INKS = ['#154db8', '#d92e66', '#fbb32b', '#2a7de0', '#8a3fb0'];

/** The page loses its colour. One drop falls on it, and the colour comes back as a flood. */
export const levelUp: Scene = (stage, data, options) =>
  run(stage, options, 0.92, (tl) => {
    preload(asset('splash'));
    const root = el('colour-scene colour-scene-dark');
    stage.append(root);
    const { clientWidth: w, clientHeight: h } = root;
    const phone = w < 700;
    const page = pageCopy('colour-drained');
    root.append(page);
    const paint = shader(root, BODY, [asset('splash')], 'colour-fill', phone ? 0.85 : 0.9);
    const copy = el('colour-copy');
    const number = el('colour-number');
    const old = el('colour-old', String(data.fromLevel));
    const next = el('colour-new colour-gold', String(data.toLevel));
    number.append(old, next);
    const result = score(data);
    copy.append(el('colour-kicker', `${data.stat} / Level up`), number, result);
    root.append(copy);
    const sheet = paper(root, 'colour-fill', 1.25);
    const at: [number, number] = phone ? [0.5, 0.42] : [0.6, 0.5];
    const [hx, hy] = [at[0] * w, at[1] * h];
    const spread = bits(21, phone ? 90 : 180);
    const r = random(8);
    const drops = Array.from({ length: 64 }, (_, i) => ({ a: r(0, 6.283), speed: r(0.25, 1.3), size: r(3, 19), ink: INKS[i % INKS.length]!, delay: r(0, 0.05) }));
    const where = place(w);
    const clock = { time: 0 };
    tl.to(clock, { time: 3.5, duration: 3.5, ease: 'none' })
      .fromTo(page, { scale: 1.12 }, { scale: 1, duration: 0.3, ease: 'expo.out' }, 0)
      .to(page, { scale: 0.94, duration: 0.06, ease: 'power4.out' }, HIT)
      .fromTo(copy.firstElementChild!, { opacity: 0, x: -30 }, { opacity: 1, x: 0, duration: 0.3, ease: 'power3.out' }, 1.35)
      .fromTo(old, { opacity: 0, scale: 0.7 }, { opacity: 1, scale: 1, duration: 0.22, ease: 'back.out(2)' }, 1.4)
      .to(old, { rotationY: -90, duration: 0.2, ease: 'power3.in' }, 1.95)
      .fromTo(next, { rotationY: 90, opacity: 0 }, { rotationY: 0, opacity: 1, duration: 0.5, ease: 'back.out(2.6)' }, 2.15)
      .fromTo(next, { backgroundPosition: '125% 0' }, { backgroundPosition: '-25% 0', duration: 1.15, ease: 'power1.inOut' }, 2.25)
      .fromTo(result.children, { opacity: 0, y: 26 }, { opacity: 1, y: 0, duration: 0.35, stagger: 0.08, ease: 'power3.out' }, 2.45);
    const draw = (time: number) => {
      const age = time - HIT;
      page.style.visibility = age < 0.9 ? 'visible' : 'hidden';
      paint.draw(time, {
        ...where, u_at: at, u_front: age < 0 ? -0.9 : mix(-0.35, 2.7, smooth(phase(age, -0.12, 1.15))),
        u_full: 0, u_roll: 0, u_zoom: mix(1.5, 1, out(phase(age, 0, 1.7))) + time * 0.006,
        u_rays: 0.9, u_light: Math.exp(-Math.abs(age - 0.02) * 22) * 0.4,
      });
      if (!sheet) return;
      const { ctx } = sheet;
      ctx.clearRect(0, 0, w, h);
      if (age < 0) {
        // Near the eye it is fast. Just above the page the time almost stands still.
        const fall = mix(out(phase(time, 0.04, 0.4)) * 0.86, 1, phase(time, 0.5, 0.12) ** 2);
        const size = mix(h * 0.34, 20, fall);
        const x = mix(w * 0.74, hx, fall);
        const y = mix(-h * 0.3, hy, fall);
        const gap = (1 - fall) * h * 0.5;
        ctx.fillStyle = '#00000088';
        ctx.beginPath();
        ctx.ellipse(hx + gap * 0.6, hy + gap * 0.5, size * 1.05, size * 0.9, 0, 0, 7);
        ctx.fill();
        const skin = ctx.createRadialGradient(x - size * 0.35, y - size * 0.4, size * 0.05, x, y, size * 1.08);
        for (const [stop, ink] of [[0, '#ffffff'], [0.12, '#ffe08a'], [0.36, '#f2557f'], [0.68, '#2a62d6'], [1, '#0d2c78']] as const) skin.addColorStop(stop, ink);
        ctx.fillStyle = skin;
        ctx.beginPath();
        for (let i = 0; i <= 48; i++) {
          const a = (i / 48) * 6.283;
          const far = size * (1 + Math.sin(a * 3 + time * 24) * 0.05 + Math.sin(a * 2 - time * 17) * 0.06);
          ctx.lineTo(x + Math.cos(a) * far, y + Math.sin(a) * far);
        }
        ctx.fill();
        ctx.fillStyle = '#ffffffdd';
        ctx.beginPath();
        ctx.ellipse(x - size * 0.4, y - size * 0.48, size * 0.2, size * 0.1, -0.7, 0, 7);
        ctx.fill();
        return;
      }
      if (age < 1.1) {
        for (const drop of drops) {
          const t = age - drop.delay;
          if (t <= 0) continue;
          const far = out(t / 0.95) * drop.speed * Math.max(w, h) * 0.62;
          ctx.save();
          ctx.translate(hx + Math.cos(drop.a) * far, hy + Math.sin(drop.a) * far + 260 * t * t);
          ctx.rotate(drop.a);
          ctx.globalAlpha = clamp((1.05 - t) * 3);
          ctx.fillStyle = drop.ink;
          ctx.beginPath();
          ctx.ellipse(0, 0, drop.size * (1 + 4 * Math.exp(-t * 6)), drop.size * (0.5 + 0.5 * clamp(t * 2)), 0, 0, 7);
          ctx.fill();
          ctx.restore();
        }
      }
      burst(ctx, spread, hx, hy, Math.max(w, h) * 0.85, age - 0.1, 3.2, phone ? 0.75 : 1.15);
    };
    onFrame(tl, draw);
    draw(0);
    return () => paint.dispose();
  });
