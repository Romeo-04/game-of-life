import { lean, live, paper, random, sceneBox, shader } from '../fx';
import { BONE, chips, COAL, PRINT, RED } from './print';
import { asset } from './shared';

const BODY = `${PRINT}
uniform vec2 u_plate;
uniform vec2 u_from;
uniform vec2 u_box;
uniform vec2 u_spot;
/* The scene picture, where .scene-art in src/styles.css puts it. The box comes from sceneBox(). */
vec4 hero(vec2 uv) {
  vec2 at = (uv - u_from) / u_box;
  vec2 size = u_res * u_box;
  float s = max(size.x / u_size0.x, size.y / u_size0.y);
  vec2 span = size / (u_size0 * s);
  vec4 c = texture2D(u_img0, at * span + (1.0 - span) * u_spot);
  return c * step(0.0, at.x) * step(at.x, 1.0) * step(0.0, at.y) * step(at.y, 1.0);
}
float inked(vec2 uv) { vec3 c = hero(uv).rgb; return smoothstep(0.1, 0.5, c.r - max(c.g, c.b)); }
void main() {
  vec2 uv = screen();
  /* The red plate is not where the key plate is. */
  float ghost = inked(uv + u_plate) * (1.0 - inked(uv) * 0.8);
  /* Light that walks over the paper makes the dots bigger. */
  float walk = fbm(uv * vec2(2.2, 1.5) + vec2(u_time * 0.12, -u_time * 0.07));
  float light = smoothstep(0.42, 0.75, walk);
  float spot = dots(gl_FragCoord.xy, 7.0, light * 0.62);
  float a = ghost * 0.75 + spot * 0.3 * (1.0 - ghost);
  gl_FragColor = vec4(RED * a * 0.95, a * 0.8);
}`;

/** The red plate slips and snaps back, the halftone breathes, and chips of paper hang in the air. */
export function ambient(layer: HTMLElement, signal: AbortSignal): void {
  lean(layer, signal);
  const print = shader(layer, BODY, [asset('hero')], 'red-fill', 1);
  signal.addEventListener('abort', () => print.dispose());
  const sheet = paper(layer);
  const r = random(29);
  const shapes = chips(61, 22, 0.75).map((chip, i) => ({ ...chip, x: r(), y: r(), depth: i % 9 === 0 ? 1 : r(0.2, 0.6), colour: [BONE, RED, BONE, COAL][i % 4]! }));
  const hero = layer.parentElement;
  const box = sceneBox(layer);
  live(layer, signal, (time) => {
    // It slips for three seconds and jumps back in one frame.
    const beat = time % 4.2;
    const slip = beat < 3.4 ? (beat / 3.4) ** 2 : Math.exp(-(beat - 3.4) * 14) * Math.cos((beat - 3.4) * 50) * 0.4;
    const turn = Math.floor(time / 4.2) * 2.4;
    print.draw(time, { ...box, u_plate: [Math.cos(turn) * 0.016 * slip, Math.sin(turn) * 0.03 * slip] });
    if (!sheet) return;
    const { ctx, width: w, height: h } = sheet;
    ctx.clearRect(0, 0, w, h);
    const lx = parseFloat(hero?.style.getPropertyValue('--lean-x') || '0');
    const ly = parseFloat(hero?.style.getPropertyValue('--lean-y') || '0');
    ctx.globalAlpha = 0.9;
    for (const c of shapes) {
      const x = ((c.x + time * 0.008 * c.depth) % 1.1) * w - lx * c.depth * 5;
      const y = (c.y + Math.sin(time * 0.5 + c.turn) * 0.03) * h - ly * c.depth * 5;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(c.turn + time * c.spin * 0.05);
      ctx.scale(1, 0.3 + 0.7 * Math.abs(Math.cos(c.turn + time * c.spin * 0.08)));
      ctx.fillStyle = c.colour;
      ctx.beginPath();
      for (const [a, long] of c.shape) ctx.lineTo(Math.cos(a) * c.size * c.depth * long * 1.4, Math.sin(a) * c.size * c.depth * long * 1.4);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  }, 40);
}
