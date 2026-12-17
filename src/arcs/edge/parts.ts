import type { SceneData } from '../contract';
import { facts } from '../kit';
import { el } from '../run';

export function score(data: SceneData): HTMLElement {
  const row = el('edge-score');
  for (const [label, value] of facts(data)) {
    const item = el('edge-score-item', label);
    item.append(el('edge-score-value', value));
    row.append(item);
  }
  return row;
}

/** Two copies of the same thing, one for each side of a diagonal cut. */
export function severed(className: string, text: string): HTMLElement[] {
  return ['top', 'bottom'].map((part) => el(`${className} edge-cut-${part}`, text));
}
