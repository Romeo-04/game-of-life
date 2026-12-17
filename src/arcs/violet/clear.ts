import type { Scene } from '../contract';
import { onFrame, shader } from '../fx';
import { out, phase, smooth } from '../kit';
import { el, run } from '../run';
import { SMOKE } from './smoke';

const BODY = `${SMOKE}
uniform float u_rise, u_hole, u_leave;
void main() {
  vec2 uv = screen();
  vec2 p = vec2(uv.x * u_res.x / u_res.y, uv.y);
  float s = smoke(p * 2.6 + vec2(0.0, u_time * 0.9), u_time * 4.0);
  /* Fingers: the ink climbs faster in some columns. */
  float finger = noise(vec2(p.x * 11.0, 3.0)) * 0.42 + noise(vec2(p.x * 27.0, 9.0)) * 0.14;
  float top = u_rise * 1.75 - (1.0 - uv.y) - finger - (s - 0.5) * 0.25 - u_leave * 1.9;
  float ink = smoothstep(0.0, 0.02, top);
  float far = length((uv - vec2(0.5, 0.44)) * vec2(u_res.x / u_res.y, 1.0));
  float hole = u_hole * 0.62 - far - (s - 0.5) * 0.4;
  float open = smoothstep(0.0, 0.02, hole) * step(0.001, u_hole);
  vec3 col = NIGHT + VIOLET * pow(s, 3.0) * 0.5;
  float alpha = ink * (1.0 - open * 0.72);
  vec3 light = VIOLET * exp(-abs(top) / 0.02) * 0.9 + ember(hole, 0.035, s) * ink * step(0.001, u_hole) + VIOLET * open * 0.3 * ink;
  gl_FragColor = vec4(col * alpha + light, min(1.0, alpha + light.b * 0.6));
}`;

/** The shadow finishes the quest first: ink climbs the panel and a hole burns open around the gain. */
export const questClear: Scene = (stage, data, options) =>
  run(stage, options, 0.6, (tl) => {
    const smoke = shader(stage, BODY, [], 'violet-fill', 0.8);
    const look = el('violet-blink');
    look.append(el('violet-lid'), el('violet-lid'));
    const gain = el('violet-gain', `+${data.xp}`);
    gain.append(el('violet-unit', 'XP and coins'));
    stage.append(look, gain);
    const clock = { time: 0 };
    tl.to(clock, { time: 0.7, duration: 0.7, ease: 'none' })
      .fromTo(look, { scaleY: 0 }, { scaleY: 1, duration: 0.06 }, 0.1)
      .to(look, { scaleY: 0, duration: 0.05 }, 0.5)
      .fromTo(gain, { opacity: 0, scale: 0.6, letterSpacing: '0.3em' }, { opacity: 1, scale: 1, letterSpacing: '0.02em', duration: 0.18, ease: 'power3.out' }, 0.16)
      .to(gain, { opacity: 0, y: 34, duration: 0.14, ease: 'power2.in' }, 0.56);
    const draw = (time: number) => smoke.draw(time, {
      u_rise: out(phase(time, -0.02, 0.24)), u_hole: smooth(phase(time, 0.14, 0.16)), u_leave: phase(time, 0.48, 0.22) ** 2,
    });
    onFrame(tl, draw);
    draw(0);
    return () => smoke.dispose();
  });
