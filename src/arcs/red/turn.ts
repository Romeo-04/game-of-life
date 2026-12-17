import type { Turn } from '../contract';
import { pageCopy, pageTurn } from '../fx';
import { phase } from '../kit';
import { el } from '../run';
import { tear } from './print';

/** Two halves of a sheet with white fibres at the torn edge. */
function halves(stage: HTMLElement, seed: number, make: () => HTMLElement): HTMLElement[] {
  const line = tear(seed, 2.4, 60);
  const clip = (left: boolean, extra: number) => {
    const points = line.map(([y, x], i) => `${50 + x + (left ? 1 : -1) * extra * (1 + ((i * 7) % 5) / 3)}% ${y}%`);
    return `polygon(${(left ? ['0 0', ...points, '0 100%'] : ['100% 0', ...points, '100% 100%']).join(',')})`;
  };
  return [true, false].map((left) => {
    const half = el('red-half');
    half.style.transformOrigin = left ? '8% 108%' : '92% 108%';
    const fibre = el('red-fibre');
    const sheet = el('red-cut');
    fibre.style.clipPath = clip(left, window.innerWidth < 700 ? 1.2 : 0.5);
    sheet.style.clipPath = clip(left, 0);
    sheet.append(make());
    half.append(fibre, sheet);
    stage.append(half);
    return half;
  });
}

/** The page is torn from the top. The red sheet below it is torn too, and the new screen is there. */
export const turn: Turn = (stage, swap, options) =>
  pageTurn(stage, swap, options, 0, () => {
    const red = halves(stage, 23, () => el('red-red'));
    const old = halves(stage, 11, () => pageCopy());
    const move = (pair: HTMLElement[], amount: number) => pair.forEach((half, i) => {
      const side = i ? 1 : -1;
      half.style.visibility = amount >= 1 ? 'hidden' : 'visible';
      half.style.transform = `translate3d(${side * amount ** 2 * 62}%,${amount ** 2 * 18}%,0) rotate(${side * amount * 17}deg)`;
    });
    return {
      draw(time) {
        move(old, phase(time, 0, 0.4) ** 1.5);
        move(red, phase(time, 0.26, 0.42) ** 1.9);
      },
    };
  });
