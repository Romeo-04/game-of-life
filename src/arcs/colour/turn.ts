import type { Turn } from '../contract';
import { pageTurn, shader } from '../fx';
import { phase, smooth } from '../kit';
import { PAINT } from './paint';

const BODY = `${PAINT}
uniform float u_in, u_out;
void main() {
  vec2 uv = screen();
  vec2 p = vec2(uv.x * u_res.x / u_res.y, uv.y);
  float n = fbm(p * 2.4 + 3.0), f = fbm(p * 8.0);
  /* 0 at the top left and 1 at the bottom right. The crest of the wave bends. */
  float along = uv.x * 0.74 + uv.y * 0.26 + sin(uv.y * 5.0 + u_time * 6.0) * 0.045;
  float rough = (n - 0.5) * 0.5 + (f - 0.5) * 0.14;
  float head = u_in * 2.0 - 0.3 - along + rough;
  float tail = along - (u_out * 2.0 - 0.5) + rough;
  vec4 o = vec4(0.0);
  wash(o, SUN, min(head, tail + 0.26), f);
  wash(o, ROSE, min(head - 0.15, tail + 0.13), n);
  wash(o, COBALT, min(head - 0.32, tail), f);
  float full = smoothstep(0.0, 0.02, min(head - 0.5, tail - 0.1));
  o = mix(o, vec4(mix(COBALT, vec3(0.16, 0.48, 0.9), n) * (0.9 + 0.2 * grain(uv)), 1.0), full);
  gl_FragColor = o;
}`;

/** A wave of wet colour in three layers crosses the screen. */
export const turn: Turn = (stage, swap, options) =>
  pageTurn(stage, swap, options, 0.34, () => {
    const wave = shader(stage, BODY, [], 'colour-fill', 0.7);
    return {
      draw: (time) => wave.draw(time, { u_in: smooth(phase(time, -0.05, 0.4)), u_out: phase(time, 0.35, 0.35) ** 1.4 }),
      free: () => wave.dispose(),
    };
  });
