import type { Turn } from '../contract';
import { pageTurn, shader } from '../fx';
import { phase, smooth } from '../kit';
import { SMOKE } from './smoke';

const BODY = `${SMOKE}
uniform float u_close, u_leave;
void main() {
  vec2 uv = screen();
  float ratio = u_res.x / u_res.y;
  vec2 d = (uv - vec2(0.5, 0.46)) * vec2(ratio, 1.0);
  float r = length(d);
  float turn = u_leave * 5.0 * exp(-r * 1.2);
  vec2 q = mat2(cos(turn), sin(turn), -sin(turn), cos(turn)) * d;
  float s = smoke(q * (2.0 + u_leave * 5.0), u_time * 2.5);
  float sides = u_close * 0.86 * max(ratio, 0.9) - (0.5 * ratio - abs(d.x)) - (s - 0.5) * 0.6 - 0.12;
  float shrink = (1.0 - u_leave) * (1.0 - u_leave) * 1.7 * max(ratio, 1.1) - r - (s - 0.5) * 0.9 * (1.0 - u_leave);
  float edge = u_leave > 0.0 ? shrink : sides;
  float ink = smoothstep(0.0, 0.015, edge);
  vec3 col = NIGHT + VIOLET * pow(s, 3.0) * 0.5;
  vec3 rim = ember(edge, 0.035, s) * step(0.001, u_close) * (1.0 - smoothstep(0.85, 1.0, u_leave));
  gl_FragColor = vec4(col * ink + rim, min(1.0, ink + rim.b * 0.5));
}`;

/** Smoke closes from both sides. A hole in the middle drinks it again. */
export const turn: Turn = (stage, swap, options) =>
  pageTurn(stage, swap, options, 0.33, () => {
    const smoke = shader(stage, BODY, [], 'violet-fill', 0.6);
    return {
      draw: (time) => smoke.draw(time, { u_close: phase(time, 0, 0.31), u_leave: smooth(phase(time, 0.35, 0.35)) }),
      free: () => smoke.dispose(),
    };
  });
