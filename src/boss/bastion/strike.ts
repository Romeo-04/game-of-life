import { onFrame } from '../../arcs/fx';
import { el, run } from '../../arcs/run';
import type { BossScene } from '../contract';
import { attack } from './attack';

const HIT = 1.5;

/** The lead breaks one part of the boss. */
export const strike: BossScene = (stage, data, options) =>
  run(stage, options, 0.86, (tl) => {
    const scene = attack(stage, data, { open: 0.26, dive: 0.98, hit: HIT });
    const words = el('bastion-words');
    const broken = el('bastion-broken', 'Broken.');
    const part = el('bastion-part', data.parts[data.part]);
    const cut = el('bastion-cut');
    part.append(cut);
    const count = el('bastion-count', `${data.done.length} / ${data.parts.length}`);
    words.append(broken, part, count);
    scene.root.append(words);
    const clock = { time: 0 };
    tl.to(clock, { time: 3, duration: 3, ease: 'none' })
      .fromTo(words, { opacity: 0 }, { opacity: 1, duration: 0.08 }, HIT + 0.2)
      .fromTo(broken, { scale: 2.6, x: 120 }, { scale: 1, x: 0, duration: 0.26, ease: 'power4.in' }, HIT + 0.16)
      .fromTo(part, { x: -60, opacity: 0 }, { x: 0, opacity: 1, duration: 0.22, ease: 'power3.out' }, HIT + 0.46)
      .fromTo(cut, { scaleX: 0 }, { scaleX: 1, duration: 0.14, ease: 'power4.in' }, HIT + 0.7)
      .fromTo(count, { opacity: 0 }, { opacity: 1, duration: 0.2 }, HIT + 0.78);
    onFrame(tl, (time) => scene.draw(time));
    scene.draw(0);
    return scene.dispose;
  });
