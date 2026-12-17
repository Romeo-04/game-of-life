import { lean, live, paper, shader } from '../fx';
import { asset, BLAZE } from './blaze';

/* Draws only the fire over the hero picture. The place is the same as .hero-art in src/styles.css. */
const BODY = `${BLAZE}
uniform float u_phone;
uniform vec2 u_spot;
void main() {
  vec2 uv = screen();
  vec2 from = mix(vec2(0.22, -0.02), vec2(0.0), u_phone), size = mix(vec2(0.79, 1.45), vec2(1.0, 0.88), u_phone);
  vec2 k = (uv - from) / size;
  float shape = u_res.x * size.x / (u_res.y * size.y), art = u_size0.x / u_size0.y;
  vec2 span = vec2(min(1.0, shape / art), min(1.0, art / shape));
  vec2 t = k * span + (1.0 - span) * u_spot;
  vec3 base = texture2D(u_img0, t).rgb;
  float lit = max(0.0, burn(u_img0, t, vec3(0.68, 0.14, 0.07)).b - base.b);
  /* The blade goes from the lower left to the upper right of the picture. */
  float along = dot(t - vec2(0.27, 0.64), normalize(vec2(0.73, -0.61)));
  float white = smoothstep(0.55, 0.9, base.b) * smoothstep(0.0, 0.1, base.b - base.r);
  float run = mod(u_time, 4.2) * 1.5 - 0.3;
  float glint = exp(-abs(along - run) / 0.035) * white;
  vec3 col = vec3(0.22, 0.72, 1.0) * lit * 1.4 + vec3(0.9, 0.97, 1.0) * glint;
  float inside = step(0.0, k.x) * step(0.0, k.y) * step(k.x, 1.0) * step(k.y, 1.0);
  float clear = mix(smoothstep(0.24, 0.6, uv.x), smoothstep(0.8, 0.45, uv.y), u_phone) * inside;
  gl_FragColor = vec4(col * clear, max(col.b, col.r) * clear * 0.6);
}`;

/** The blade in the picture burns, a glint runs over it, and embers rise. */
export function ambient(layer: HTMLElement, signal: AbortSignal): void {
  lean(layer, signal);
  const fire = shader(layer, BODY, [asset('hero')], 'edge-fill', 0.8);
  signal.addEventListener('abort', () => fire.dispose());
  const sheet = paper(layer);
  const phone = window.innerWidth <= 640;
  const embers = Array.from({ length: 34 }, (_, i) => ({
    x: ((i * 37) % 101) / 100, y: ((i * 23) % 97) / 100, size: i % 5 === 0 ? 2.4 : 1.2, speed: 0.02 + (i % 5) * 0.012,
  }));
  live(layer, signal, (time) => {
    fire.draw(time, { u_phone: phone ? 1 : 0, u_spot: phone ? [0.72, 0] : [0.5, 0] });
    if (!sheet) return;
    const { ctx, width: w, height: h } = sheet;
    ctx.clearRect(0, 0, w, h);
    for (const e of embers) {
      const y = (((e.y - time * e.speed) % 1) + 1) % 1;
      ctx.globalAlpha = (0.35 + e.size * 0.2) * Math.sin(y * Math.PI);
      ctx.fillStyle = e.size > 2 ? '#dff6ff' : '#70d6ff';
      ctx.save();
      ctx.translate(((e.x + time * e.speed * 0.5) % 1) * w, y * h);
      ctx.rotate(0.65);
      ctx.fillRect(-e.size / 2, -e.size * 2, e.size, e.size * 4);
      ctx.restore();
    }
  }, 45);
}
