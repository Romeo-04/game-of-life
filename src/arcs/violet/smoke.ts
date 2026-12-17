/** The parts that every smoke shader of this arc uses. */
export const SMOKE = `
const vec3 NIGHT = vec3(0.036, 0.02, 0.055);
const vec3 VIOLET = vec3(0.56, 0.31, 1.0);
const vec3 HOT = vec3(0.96, 0.88, 1.0);
float smoke(vec2 p, float t) {
  vec2 q = vec2(fbm(p + vec2(0.0, t * 0.15)), fbm(p + vec2(5.2, 1.3 - t * 0.12)));
  return fbm(p + 2.4 * q + vec2(1.7, t * 0.22));
}
/* A burning edge. d is the distance to the edge, w is the width of the glow. */
vec3 ember(float d, float w, float s) {
  return VIOLET * exp(-abs(d) / w) * (0.5 + s) + HOT * exp(-abs(d) / (w * 0.2)) * 0.9;
}
`;

/** Two eyes in the dark. `open` is 0 to 1, `size` is the width of one eye. */
export function eyes(ctx: CanvasRenderingContext2D, x: number, y: number, size: number, open: number, tilt = 0): void {
  if (open <= 0.01) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(tilt);
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.translate(side * size * 0.85, 0);
    ctx.scale(side, 1);
    ctx.rotate(-0.2);
    for (const [grow, colour] of [[2.1, '#8f4dff22'], [1.5, '#8f4dff44'], [1, '#c9a6ff'], [0.62, '#ffffff']] as const) {
      const w = size * 0.5 * grow;
      const h = size * 0.24 * open * grow;
      ctx.fillStyle = colour;
      ctx.beginPath();
      ctx.moveTo(-w, h * 0.5);
      ctx.quadraticCurveTo(-w * 0.1, -h * 1.1, w, -h * 0.5);
      ctx.quadraticCurveTo(w * 0.2, h * 1.5, -w, h * 0.5);
      ctx.fill();
    }
    ctx.fillStyle = '#0a0510';
    ctx.beginPath();
    ctx.ellipse(-size * 0.05, 0, size * 0.035, size * 0.15 * open, 0, 0, 7);
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();
}
