import { type MouseEvent, useEffect, useRef, useState } from 'react';
import type { Boss } from '../game/types';
import { sceneArea } from '../screens/area';
import { Icon } from '../screens/icons';
import { Window } from '../screens/Window';
import { type BossPack, loadBoss } from './contract';

interface Props { boss: Boss; done: number[]; xp: number; still: boolean; onBreak(part: number, area: DOMRect): void }

/** The boss in its window, with one button for the next part. */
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
  const click = (e: MouseEvent<HTMLElement>) => onBreak(next, sceneArea(e.currentTarget));
  return (
    <Window
      label="Boss" title="Boss" icon="sword" className="boss" panel
      note={<p className="win-note">{next < 0 ? 'Defeated' : 'In progress'}</p>}
    >
      <div className="boss-view" data-beaten={next < 0 || undefined}>
        <div ref={layer} className="arena-layer" aria-hidden="true" />
        <h2>{boss.title}</h2>
      </div>
      <p className="boss-meta"><span>{done.length} / {boss.parts.length} parts</span><span>{boss.stat} +{xp} XP</span></p>
      <ol className="boss-parts">
        {boss.parts.map((part, i) => <li key={part} title={part} data-done={done.includes(i) || undefined} data-next={i === next || undefined}><span>{part}</span></li>)}
      </ol>
      {next >= 0 && (
        <button type="button" className="finish" onClick={click}>
          <Icon name="sword" /><span>Break part {next + 1} of {boss.parts.length}: {boss.parts[next]}</span>
        </button>
      )}
      {next < 0 && <a className="finish" href="#quests"><Icon name="crown" />Choose the next boss</a>}
    </Window>
  );
}
