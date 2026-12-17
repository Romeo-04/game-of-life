import { art, type SceneData } from '../contract';
import { picture, random } from '../fx';
import { facts } from '../kit';
import { el } from '../run';
import { tear } from './print';

export const asset = (file: string) => art(`red/${file}.webp`);
export const image = (className: string, file: string) => picture(className, asset(file));

/** A text that is printed twice: the red plate below, the key plate on top. */
export function plates(className: string, text: string): HTMLElement {
  const node = el(`red-print ${className}`);
  node.append(el('red-plate', text, 'span'), el('red-key', text, 'span'));
  return node;
}

/** The key plate hits the paper, the red plate lands beside it and jumps into register. */
export function stamp(tl: gsap.core.Timeline, node: HTMLElement, at: number, side = 1): void {
  const [plate, key] = node.children;
  tl.fromTo(key!, { opacity: 0, scale: 2.3 }, { opacity: 1, scale: 1, duration: 0.11, ease: 'power4.in' }, at)
    .fromTo(plate!, { opacity: 0, x: `${side * 0.34}em`, y: '-0.16em', rotation: side * 5 }, { opacity: 1, x: `${side * 0.15}em`, y: '0.09em', rotation: side * 2, duration: 0.07 }, at + 0.1)
    .to(plate!, { x: '0.028em', y: '0.028em', rotation: 0, duration: 0.07, ease: 'power4.in' }, at + 0.28);
}

export interface Jolt { at: number; force: number; x: number; y: number }

/** Moments that push the camera: time and force. */
export function jolts(seed: number, list: [number, number][]): Jolt[] {
  const r = random(seed);
  return list.map(([at, force]) => ({ at, force, x: r(-1, 1), y: r(-1, 1) }));
}

/** The CSS transform of the camera after all pushes until `time`. */
export function shake(list: Jolt[], time: number): string {
  let [x, y, turn] = [0, 0, 0];
  for (const jolt of list) {
    const p = time - jolt.at;
    if (p < 0 || p > 0.45) continue;
    const swing = Math.exp(-p * 10.5) * Math.cos(p * 61) * jolt.force;
    x += jolt.x * swing;
    y += jolt.y * swing;
    turn += jolt.x * swing * 0.04;
  }
  return `translate3d(${x}px,${y}px,0) rotate(${turn}deg) scale(1.02)`;
}

export function score(data: SceneData): HTMLElement {
  const row = el('red-score');
  for (const [label, value] of facts(data)) {
    const item = el('red-fact', label);
    item.append(el('red-value', value));
    row.append(item);
  }
  return row;
}

/** Black paper with a torn edge and white fibres. It covers the left side, or the bottom on a phone. */
export function slab(phone: boolean): HTMLElement {
  const node = el('red-slab');
  const edge = tear(8, 1.5);
  const clip = (extra: number) => {
    const line = edge.map(([along, off], i) => {
      const depth = 6 + off - extra * (1 + ((i * 7) % 5) / 4);
      return phone ? `${along}% ${depth}%` : `${100 - depth}% ${along}%`;
    });
    return `polygon(${(phone ? [...line, '100% 100%', '0 100%'] : ['0 0', ...line, '0 100%']).join(',')})`;
  };
  const fibre = el('red-fibre');
  const sheet = el('red-sheet');
  fibre.style.clipPath = clip(1.1);
  sheet.style.clipPath = clip(0);
  node.append(fibre, sheet);
  return node;
}
