import type { SceneData } from '../contract';
import { facts } from '../kit';
import { el } from '../run';

export function score(data: SceneData): HTMLElement {
  const row = el('colour-score');
  for (const [label, value] of facts(data)) {
    const fact = el('colour-fact', label);
    fact.append(el('colour-value', value));
    row.append(fact);
  }
  return row;
}
