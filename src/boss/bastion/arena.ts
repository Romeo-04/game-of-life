import { live } from '../../arcs/fx';
import type { BossPack } from '../contract';
import { mix } from './math';
import { createRig } from './rig';

/** The boss in its window. It breathes, and it looks at the pointer. After the fall the window shows the heap. */
export const arena: BossPack['arena'] = (layer, { done, total, still }, signal) => {
  const beaten = done.length >= total ? 1 : 0;
  const rig = createRig(layer, beaten ? 'fallen' : 'standing');
  const goal = { x: 0, y: 0, notice: 0 };
  const now = { x: 0, y: 0, notice: 0 };
  let time = 2.2;
  const draw = () => rig.draw(time, { broken: done, pointer: now, notice: now.notice, collapse: beaten, settle: beaten });
  const watch = new ResizeObserver(() => { rig.resize(); draw(); });
  watch.observe(layer);
  signal.addEventListener('abort', () => {
    watch.disconnect();
    rig.dispose();
  });
  draw();
  if (still) return;
  window.addEventListener('pointermove', (e) => {
    const r = layer.getBoundingClientRect();
    goal.x = Math.max(-1, Math.min(1, ((e.clientX - r.left) / r.width - 0.5) * 2));
    goal.y = Math.max(-1, Math.min(1, ((e.clientY - r.top) / r.height - 0.3) * 2));
    goal.notice = e.clientY > r.top && e.clientY < r.bottom ? 0.45 : 0;
  }, { signal, passive: true });
  live(layer, signal, (_, step) => {
    const ease = 1 - Math.exp(-step * 3);
    now.x = mix(now.x, goal.x, ease);
    now.y = mix(now.y, goal.y, ease);
    now.notice = mix(now.notice, goal.notice, ease * 0.6);
    time += step;
    draw();
  });
};
