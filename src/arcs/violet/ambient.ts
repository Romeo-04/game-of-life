import { lean, live, paper, random, shader } from '../fx';
import { clamp, out } from '../kit';
import { eyes, SMOKE } from './smoke';

const BODY = `${SMOKE}
uniform float u_phone;
void main() {
  vec2 uv = screen();
  float ratio = u_res.x / u_res.y;
  vec2 p = vec2(uv.x * ratio, uv.y);
  float s = smoke(p * 1.5 + vec2(u_time * 0.05, u_time * 0.1), u_time * 0.9);
  float breath = 0.06 * sin(u_time * 0.8 + uv.x * 4.0);
  float low = smoothstep(0.36, 1.05, uv.y + breath);
  float body = smoothstep(0.42, 0.75, s * (0.55 + low));
  float lit = pow(s, 3.0) * low * 2.1 + exp(-abs(s * (0.55 + low) - 0.5) / 0.02) * low * 0.22;
  float alpha = body * (0.25 + low * 0.6);
  gl_FragColor = vec4(NIGHT * alpha + VIOLET * lit * 0.8, min(1.0, alpha + lit * 0.3));
}`;

/** Smoke crawls over the hero, embers rise in it, and sometimes something looks back. */
export function ambient(layer: HTMLElement, signal: AbortSignal): void {
  lean(layer, signal);
  const smoke = shader(layer, BODY, [], 'violet-fill', 0.4);
  signal.addEventListener('abort', () => smoke.dispose());
  const sheet = paper(layer);
  const r = random(17);
  const embers = Array.from({ length: 34 }, () => ({ x: r(), y: r(), size: r(0.7, 2.4), speed: r(0.02, 0.07), sway: r(0, 6) }));
  // The eyes open where no window covers the scene: beside the lead on a computer, over it on a phone.
  const phone = (sheet?.width ?? window.innerWidth) < 700;
  const places = Array.from({ length: 9 }, () => ({ x: phone ? r(0.08, 0.9) : r(0.03, 0.33), y: phone ? r(0.09, 0.2) : r(0.1, 0.55), size: r(11, 26), tilt: r(-0.2, 0.2) }));
  live(layer, signal, (time) => {
    smoke.draw(time);
    if (!sheet) return;
    const { ctx, width: w, height: h } = sheet;
    ctx.clearRect(0, 0, w, h);
    const turn = Math.floor(time / 3.1);
    const beat = time - turn * 3.1;
    const place = places[turn % places.length]!;
    const blink = beat > 1.2 && beat < 1.3 ? 0 : 1;
    eyes(ctx, place.x * w, place.y * h, place.size, out((beat - 0.5) / 0.2) * clamp((2.1 - beat) / 0.12) * blink, place.tilt);
    for (const e of embers) {
      const y = (((e.y - time * e.speed) % 1) + 1) % 1;
      ctx.globalAlpha = Math.sin(y * Math.PI) * 0.8;
      ctx.fillStyle = '#b184ff';
      ctx.beginPath();
      ctx.arc(e.x * w + Math.sin(time + e.sway) * 14, y * h, e.size, 0, 7);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }, 40);
}
