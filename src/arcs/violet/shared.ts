import { art, type SceneData } from '../contract';
import { picture } from '../fx';
import { facts } from '../kit';
import { el } from '../run';

export const asset = (file: string) => art(`violet/${file}.webp`);
export const image = (className: string, file: string) => picture(className, asset(file));

export function score(data: SceneData): HTMLElement {
  const row = el('violet-score');
  for (const [label, value] of facts(data)) {
    const item = el('violet-fact', label);
    item.append(el('violet-value', value));
    row.append(item);
  }
  return row;
}

/** One node for each letter, so that each one can come out of the smoke alone. */
export function letters(className: string, text: string): HTMLElement {
  const line = el(className);
  line.append(...[...text].map((letter) => el('violet-letter', letter, 'span')));
  return line;
}

/** Letters that condense out of smoke. */
export function condense(tl: gsap.core.Timeline, nodes: ArrayLike<Element>, at: number): void {
  tl.fromTo(nodes, { opacity: 0, filter: 'blur(22px)', y: (i: number) => 40 + (i % 3) * 30, x: (i: number) => (i % 2 ? 34 : -34), scaleY: 1.7 },
    { opacity: 1, filter: 'blur(0px)', y: 0, x: 0, scaleY: 1, duration: 0.55, stagger: 0.045, ease: 'power3.out' }, at);
}
