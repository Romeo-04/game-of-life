import { type MouseEvent, useEffect, useRef, useState } from 'react';
import type { Boss } from '../game/types';
import { type BossPack, loadBoss } from './contract';

interface Props { boss: Boss; done: number[]; xp: number; still: boolean; onBreak(part: number, area: DOMRect): void }

/** The boss in its hall, with one button for the next part. */
export function BossArena({ boss, done, xp, still, onBreak }: Props) {
  const layer = useRef<HTMLDivElement>(null);
  const [pack, setPack] = useState<BossPack | null>(null);
  useEffect(() => { void loadBoss().then(setPack); }, []);
  const broken = done.join();
  useEffect(() => {
    if (!pack || !layer.current) return;
    const controller = new AbortController();
    pack.arena(layer.current, { done: broken ? broken.split(',').map(Number) : [], total: boss.parts.length, still }, controller.signal);
    return () => controller.abort();
  }, [pack, broken, boss.parts.length, still]);
  const next = boss.parts.findIndex((_, i) => !done.includes(i));
  const click = (e: MouseEvent<HTMLElement>) => onBreak(next, e.currentTarget.closest('[data-panel]')!.getBoundingClientRect());
  return (
    <section className="arena" data-panel aria-label="Boss">
      <div ref={layer} className="arena-layer" aria-hidden="true" />
      <div className="arena-copy">
        <p className="eyebrow">Boss / {next < 0 ? 'defeated' : 'in progress'}</p>
        <h2>{boss.title}</h2>
        <ol className="arena-parts">
          {boss.parts.map((part, i) => <li key={part} data-done={done.includes(i) || undefined} data-next={i === next || undefined}>{part}</li>)}
        </ol>
        <p className="boss-meta"><span>{done.length} / {boss.parts.length} parts</span><span>{boss.stat} +{xp} XP</span></p>
        {next >= 0 && (
          <button type="button" className="finish" onClick={click}>
            <span>Break part {next + 1} of {boss.parts.length}: {boss.parts[next]}</span><span aria-hidden="true">↗</span>
          </button>
        )}
        {next < 0 && <a className="finish" href="#quests"><span>Choose the next boss</span><span aria-hidden="true">↗</span></a>}
      </div>
    </section>
  );
}
