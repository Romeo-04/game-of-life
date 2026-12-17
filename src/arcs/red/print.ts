import { random } from '../fx';
import { clamp, mix, out } from '../kit';

export const RED = '#ff3b30';
export const BONE = '#f0e6d2';
export const COAL = '#0b0a0a';

/** Shader parts of the two-colour print. */
export const PRINT = `
const vec3 RED = vec3(1.0, 0.231, 0.188);
const vec3 BONE = vec3(0.941, 0.902, 0.824);
const vec3 COAL = vec3(0.043, 0.039, 0.039);
/* Halftone: 1 in a dot. amount 0 is empty, 1 is full. */
float dots(vec2 px, float size, float amount) {
  px = mat2(0.7071, 0.7071, -0.7071, 0.7071) * px / size;
  return smoothstep(0.08, -0.08, length(fract(px) - 0.5) - amount * 0.75) * step(0.02, amount);
}
/* Noise that depends on the direction only, for rays and jagged edges. */
float ray(vec2 d, float k, float seed) { return noise(normalize(d + 0.0001) * k + seed * 17.3); }
`;

export interface Crack { line: [number, number, number][]; width: number }

/** Crack lines that grow from one point. The third number is how far the crack is there, 0 to 1. */
export function cracks(seed: number, x: number, y: number, reach: number, arms: number): Crack[] {
  const r = random(seed);
  const list: Crack[] = [];
  const walk = (px: number, py: number, start: number, from: number, length: number, width: number) => {
    const line: Crack['line'] = [[px, py, from]];
    let far = from;
    while (far < from + length) {
      const step = r(0.03, 0.09);
      const angle = start + r(-0.5, 0.5);
      px += Math.cos(angle) * step * reach;
      py += Math.sin(angle) * step * reach;
      far += step;
      line.push([px, py, far]);
      if (width > 1.3 && r() < 0.34) walk(px, py, start + (r() < 0.5 ? -1 : 1) * r(0.5, 1.1), far, (from + length - far) * r(0.3, 0.7), width * 0.5);
    }
    list.push({ line, width });
  };
  for (let i = 0; i < arms; i++) walk(x, y, ((i + r(-0.3, 0.3)) / arms) * Math.PI * 2, 0, r(0.55, 1), r(2, 5));
  return list;
}

export function drawCracks(ctx: CanvasRenderingContext2D, list: Crack[], amount: number, light = BONE, dark = COAL): void {
  if (amount <= 0) return;
  ctx.lineJoin = 'bevel';
  for (const [colour, wide, shift] of [[dark, 2.6, 1.5], [light, 0.8, 0]] as const) {
    ctx.strokeStyle = colour;
    for (const { line, width } of list) {
      const first = line[0]!;
      if (first[2] > amount) continue;
      ctx.lineWidth = Math.max(0.8, width * wide * clamp((amount - first[2]) * 4));
      ctx.beginPath();
      ctx.moveTo(first[0] + shift, first[1] + shift);
      for (let i = 1; i < line.length; i++) {
        const [x, y, far] = line[i]!;
        const [bx, by, before] = line[i - 1]!;
        const part = clamp((amount - before) / (far - before));
        ctx.lineTo(mix(bx, x, part) + shift, mix(by, y, part) + shift);
        if (part < 1) break;
      }
      ctx.stroke();
    }
  }
}

export interface Chip { a: number; speed: number; size: number; spin: number; turn: number; delay: number; colour: string; shape: [number, number][] }

export function chips(seed: number, count: number, size = 1): Chip[] {
  const r = random(seed);
  return Array.from({ length: count }, (_, i) => ({
    a: r(0, 6.283), speed: r(0.15, 1), size: (i % 9 === 0 ? r(26, 60) : r(3, 17)) * size, spin: r(-9, 9), turn: r(0, 6), delay: r(0, 0.05),
    colour: [BONE, COAL, BONE, RED][i % 4]!,
    shape: Array.from({ length: 3 + (i % 3) }, (_, k): [number, number] => [(k / (3 + (i % 3))) * 6.283 + r(-0.4, 0.4), r(0.5, 1)]),
  }));
}

/** Paper chips that fly from a point and fall. They flutter, so they get thin when they turn. */
export function drawChips(ctx: CanvasRenderingContext2D, list: Chip[], x: number, y: number, time: number, reach: number, fall = 900, life = 1.6): void {
  for (const c of list) {
    const age = time - c.delay;
    if (age <= 0 || age > life) continue;
    const far = out(age / 1.3) * c.speed * reach;
    ctx.save();
    ctx.translate(x + Math.cos(c.a) * far, y + Math.sin(c.a) * far + fall * age * age * (0.4 + c.speed * 0.4));
    ctx.rotate(c.turn + c.spin * age);
    ctx.scale(1, 0.25 + 0.75 * Math.abs(Math.cos(c.turn + c.spin * age * 1.4)));
    ctx.globalAlpha = clamp((life - age) * 4);
    ctx.fillStyle = c.colour;
    ctx.beginPath();
    for (const [a, long] of c.shape) ctx.lineTo(Math.cos(a) * c.size * long, Math.sin(a) * c.size * long);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  ctx.globalAlpha = 1;
}

/** A torn line from 0 to 100 percent: how far along, and how far from the straight line. */
export function tear(seed: number, rough: number, steps = 46): [number, number][] {
  const r = random(seed);
  let drift = 0;
  return Array.from({ length: steps + 1 }, (_, i): [number, number] => {
    drift = drift * 0.82 + r(-rough, rough);
    return [(i / steps) * 100, drift + r(-rough, rough) * 0.3];
  });
}
