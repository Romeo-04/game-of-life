import { random } from '../fx';
import { clamp } from '../kit';

/** A straight cut through a point, in pixels. `a` is the angle. */
export interface Cut { x: number; y: number; a: number }
type Point = [number, number];
export interface Piece { points: Point[]; x: number; y: number; sides: number[]; clip: string }

const side = (cut: Cut, [x, y]: Point) => (x - cut.x) * -Math.sin(cut.a) + (y - cut.y) * Math.cos(cut.a);

/** The part of a shape on one side of a cut. */
function half(points: Point[], cut: Cut, sign: number): Point[] {
  return points.flatMap((p, i): Point[] => {
    const q = points[(i + 1) % points.length]!;
    const [from, to] = [side(cut, p) * sign, side(cut, q) * sign];
    const kept: Point[] = from >= 0 ? [p] : [];
    if (from * to < 0) kept.push([p[0] + ((q[0] - p[0]) * from) / (from - to), p[1] + ((q[1] - p[1]) * from) / (from - to)]);
    return kept;
  });
}

/** Cuts a sheet along all the lines. Each piece knows on which side of each cut it is. */
export function slice(w: number, h: number, cuts: Cut[]): Piece[] {
  let parts: { points: Point[]; sides: number[] }[] = [{ points: [[0, 0], [w, 0], [w, h], [0, h]], sides: [] }];
  for (const cut of cuts) {
    parts = parts.flatMap((part) => [1, -1]
      .map((sign) => ({ points: half(part.points, cut, sign), sides: [...part.sides, sign] }))
      .filter((next) => next.points.length > 2));
  }
  return parts.map(({ points, sides }) => ({
    points, sides,
    x: points.reduce((sum, p) => sum + p[0], 0) / points.length,
    y: points.reduce((sum, p) => sum + p[1], 0) / points.length,
    clip: `polygon(${points.map((p) => `${p[0].toFixed(1)}px ${p[1].toFixed(1)}px`).join(',')})`,
  }));
}

/** The light of the blade on its cut. `from` and `to` are 0 to 1 along the line. */
export function gleam(ctx: CanvasRenderingContext2D, cut: Cut, long: number, from: number, to: number, width: number, alpha: number): void {
  if (to <= from || alpha <= 0) return;
  ctx.save();
  ctx.translate(cut.x, cut.y);
  ctx.rotate(cut.a);
  ctx.globalCompositeOperation = 'lighter';
  const [start, end] = [(from - 0.5) * long, (to - 0.5) * long];
  for (const [size, colour] of [[9, '#0b5fd02e'], [4, '#14a8ff66'], [1.6, '#70d6ffcc'], [0.7, '#ffffff']] as const) {
    ctx.globalAlpha = alpha;
    ctx.fillStyle = colour;
    ctx.beginPath();
    ctx.moveTo(start, 0);
    ctx.lineTo(start + (end - start) * 0.72, -width * size);
    ctx.lineTo(end, 0);
    ctx.lineTo(start + (end - start) * 0.72, width * size);
    ctx.fill();
  }
  ctx.restore();
}

/** Drawn blue fire that stands on a cut: many small tongues, a few tall ones. It always burns up. */
export function flames(ctx: CanvasRenderingContext2D, cut: Cut, long: number, height: number, time: number, seed: number): void {
  if (height < 1) return;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const [dx, dy] = [Math.cos(cut.a), Math.sin(cut.a)];
  for (const [size, colour] of [[1, '#0a4fc0'], [0.6, '#138fe0'], [0.3, '#a8dcf0']] as const) {
    // The same seed for each tone, so that the light tone is inside the dark one.
    const r = random(seed);
    const count = 15;
    ctx.fillStyle = colour;
    ctx.beginPath();
    for (let i = 0; i < count; i++) {
      const at = ((i + r(-0.3, 1.3)) / count - 0.5) * long;
      const beat = 0.75 + 0.25 * Math.sin(time * 13 + r(0, 6.283));
      const tall = height * size * beat * (0.14 + r() ** 2.4 * 1.2);
      const wide = (long / count) * r(0.5, 1) * (0.35 + size * 0.65);
      const bend = tall * 0.3 * Math.sin(time * 8 + r(0, 6.283));
      const [x, y] = [cut.x + dx * at, cut.y + dy * at];
      // A round belly, a thin neck, and a tip that the wind takes to the right.
      ctx.moveTo(x - dx * wide, y - dy * wide);
      ctx.bezierCurveTo(x - wide * 0.75 + bend, y - dy * wide - tall * 0.42, x + tall * 0.12 - bend, y - tall * 0.5, x + tall * 0.34 + bend * 0.5, y - tall);
      ctx.bezierCurveTo(x + tall * 0.3 - bend * 0.4, y - tall * 0.6, x + wide * 0.85 + bend, y + dy * wide - tall * 0.34, x + dx * wide, y + dy * wide);
      ctx.closePath();
    }
    ctx.fill();
  }
  ctx.restore();
}

/** Sparks that fly along a cut and fall. */
export function sparks(ctx: CanvasRenderingContext2D, cut: Cut, long: number, age: number, seed: number, count = 26, scale = 1): void {
  if (age <= 0 || age > 0.9) return;
  const r = random(seed);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < count; i++) {
    const at = r(-0.45, 0.45) * long;
    const a = cut.a + (r() < 0.5 ? Math.PI : 0) + r(-0.4, 0.4);
    const speed = r(200, 1100) * scale;
    const life = r(0.2, 0.85);
    const t = Math.min(age, life);
    const far = speed * (t - (t * t) / (2 * life));
    const now = speed * (1 - t / life);
    ctx.globalAlpha = clamp((life - age) * 6);
    ctx.strokeStyle = i % 3 ? '#70d6ff' : '#ffffff';
    ctx.lineWidth = r(1, 3.4) * scale;
    const [x, y] = [cut.x + Math.cos(cut.a) * at + Math.cos(a) * far, cut.y + Math.sin(cut.a) * at + Math.sin(a) * far + 500 * t * t * scale];
    const tail = 0.012 + now * 0.00004;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x - Math.cos(a) * now * tail - 1, y - (Math.sin(a) * now + 1000 * t * scale) * tail - 1);
    ctx.stroke();
  }
  ctx.restore();
}
