import { lean, live, paper, random, shader } from '../fx';
import { flake, petal } from './petals';

const BODY = `
void main() {
  vec2 uv = screen();
  float ratio = u_res.x / u_res.y;
  vec2 g = (uv - vec2(0.12, -0.5)) * vec2(ratio, 1.0);
  float a = atan(g.y, g.x);
  float ray = noise(vec2(a * 13.0 + u_time * 0.16, 1.0)) * 0.65 + noise(vec2(a * 31.0 - u_time * 0.11, 5.0)) * 0.35;
  float beam = smoothstep(0.5, 0.86, ray) * exp(-length(g) * 0.32);
  /* Light that comes through moving silk. */
  vec2 q = vec2(uv.x * ratio, uv.y) * 5.0;
  q += vec2(noise(q + u_time * 0.5), noise(q + 7.0 - u_time * 0.4)) * 1.6;
  float silk = pow(1.0 - abs(noise(q * 1.1) - 0.5) * 2.0, 9.0) * smoothstep(0.2, 1.0, uv.y) * 0.4;
  float light = min(0.46, beam * 0.6 + silk * 0.5);
  gl_FragColor = vec4(vec3(1.0, 0.94, 0.72) * light, light);
}`;

/** Sunlight walks over the hero, petals cross it at three depths, and gold dust flashes in the beams. */
export function ambient(layer: HTMLElement, signal: AbortSignal): void {
  lean(layer, signal);
  const sun = shader(layer, BODY, [], 'colour-fill', 0.45);
  signal.addEventListener('abort', () => sun.dispose());
  const sheet = paper(layer);
  const r = random(61);
  const wind = Array.from({ length: 30 }, (_, i) => {
    const depth = i < 15 ? 0 : i < 26 ? 1 : 2;
    return { x: r(), y: r(), size: [5, 10, 24][depth]! * r(0.8, 1.3), speed: [0.035, 0.065, 0.15][depth]! * r(0.85, 1.2), fall: r(0.02, 0.06), sway: r(0, 6), kind: i, alpha: [0.75, 1, 0.82][depth]! };
  });
  const dust = Array.from({ length: 44 }, () => ({ x: r(), y: r(), size: r(1, 3.4), speed: r(0.008, 0.03), turn: r(0, 6), flip: r(1, 3) }));
  live(layer, signal, (time) => {
    sun.draw(time);
    if (!sheet) return;
    const { ctx, width: w, height: h } = sheet;
    ctx.clearRect(0, 0, w, h);
    for (const d of dust) flake(ctx, ((d.x + time * d.speed) % 1) * w, ((((d.y - time * d.speed * 0.6) % 1) + 1) % 1) * h, d.size, d.turn, d.turn + time * d.flip);
    for (const p of wind) {
      const x = ((p.x + time * p.speed) % 1.2) - 0.1;
      const y = (p.y + time * p.fall + Math.sin(time * 0.9 + p.sway) * 0.05 + 1) % 1.1 - 0.05;
      ctx.globalAlpha = p.alpha;
      petal(ctx, x * w, y * h, p.size, p.sway + Math.sin(time + p.sway) * 0.9, p.sway + time * (1.2 + p.speed * 9), p.kind);
    }
    ctx.globalAlpha = 1;
  }, 45);
}
