import type { Scene } from '../contract';
import { onFrame, paper, shader } from '../fx';
import { out, phase } from '../kit';
import { el, run } from '../run';
import { asset, PAINT } from './paint';
import { bits, burst } from './petals';

const BODY = `${PAINT}
uniform float u_front, u_leave;
void main() {
  vec2 uv = screen();
  float ratio = u_res.x / u_res.y;
  vec2 p = vec2(uv.x * ratio, uv.y);
  float n = fbm(p * 4.0), f = fbm(p * 13.0 + 5.0);
  float b = u_front - length(p - vec2(0.5 * ratio, 0.36)) + (n - 0.5) * 0.45 + (f - 0.5) * 0.14;
  vec3 pic = texture2D(u_img0, fit(uv, ratio, u_size0, vec2(0.5, 0.0))).rgb;
  vec4 o = vec4(0.0);
  wash(o, COBALT, b + 0.20 * n, f);
  wash(o, ROSE, b + 0.04, n);
  wash(o, SUN, b - 0.09 * f - 0.02, f);
  float open = smoothstep(0.0, 0.01, b - 0.15);
  o = mix(o, vec4(pic * (0.95 + 0.08 * grain(uv)), 1.0), open);
  gl_FragColor = o * (1.0 - u_leave);
}`;

/** One drop of colour falls into the drawing and floods it. The gain is gilded. */
export const questClear: Scene = (stage, data, options) =>
  run(stage, options, 0.62, (tl) => {
    const root = el('colour-clear');
    // An empty stage is hidden and has no size.
    stage.append(root);
    const { clientWidth: w, clientHeight: h } = root;
    const paint = shader(root, BODY, [asset(`panel-${data.stat.toLowerCase()}`)], 'colour-fill', 1);
    const gain = el('colour-gain');
    const sum = el('colour-gold', `+${data.xp}`);
    gain.append(sum, el('colour-unit', 'XP and coins'));
    root.append(gain);
    const sheet = paper(stage);
    const gold = bits(5, 46, 0.75);
    const clock = { time: 0 };
    tl.to(clock, { time: 0.7, duration: 0.7, ease: 'none' })
      .fromTo(gain, { scale: 0.4, opacity: 0, rotation: -6 }, { scale: 1, opacity: 1, rotation: 0, duration: 0.22, ease: 'back.out(2.4)' }, 0.12)
      .fromTo(sum, { backgroundPosition: '120% 0' }, { backgroundPosition: '-20% 0', duration: 0.5, ease: 'power1.inOut' }, 0.14)
      .to(gain, { y: -46, opacity: 0, duration: 0.12, ease: 'power2.in' }, 0.58);
    const draw = (time: number) => {
      paint.draw(time, { u_front: -0.25 + out(phase(time, 0.05, 0.5)) * 1.7, u_leave: phase(time, 0.56, 0.14) });
      if (!sheet) return;
      const { ctx } = sheet;
      ctx.clearRect(0, 0, w, h);
      if (time < 0.08) {
        const fall = time / 0.08;
        ctx.fillStyle = '#154db8';
        ctx.beginPath();
        ctx.ellipse(w / 2, h * 0.36 * fall, 26 - fall * 16, 60 - fall * 30, 0, 0, 7);
        ctx.fill();
      }
      burst(ctx, gold, w / 2, h * 0.4, w * 0.75, time - 0.07, 0.62, 0.7);
    };
    onFrame(tl, draw);
    draw(0);
    return () => paint.dispose();
  });
