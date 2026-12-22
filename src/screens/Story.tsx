import { useEffect, useState } from 'react';
import { type ArcPack, loadArc } from '../arcs/contract';
import { addDays, weekStart } from '../game/dates';
import { ARC_FROM_LEVEL } from '../game/levels';
import type { BadgeDraft } from '../game/actions';
import { weeklyRecap } from '../game/recap';
import type { Badge, Content, GameEvent, GameState } from '../game/types';
import { BadgesForm } from './BadgesForm';
import { Switch } from './Switch';

type Week = 'This week' | 'Last week';

interface Props {
  state: GameState;
  content: Content;
  events: GameEvent[];
  today: string;
  onClaim(badge: Badge, area: DOMRect): void;
  /** Gives the reason when the badges were not saved. */
  onSaveBadges(drafts: BadgeDraft[]): string | null;
  onReplay(pack: ArcPack, arcNumber: number): void;
  onCopy(text: string): void;
}

export function Story({ state, content, events, today, onClaim, onSaveBadges, onReplay, onCopy }: Props) {
  const [week, setWeek] = useState<Week>('This week');
  const [editing, setEditing] = useState(false);
  const monday = addDays(weekStart(today), week === 'This week' ? 0 : -7);
  const recap = weeklyRecap(events.filter((e) => e.localDate <= today), monday);
  return (
    <>
      <header className="screen-head">
        <h1>Five arcs. <span>One lead.</span></h1>
        <p>Each total level draws the next page. The whole look changes when a new arc starts.</p>
      </header>
      <ol className="arcs">
        {ARC_FROM_LEVEL.map((arc, i) => <ArcCard key={arc.id} arc={arc} number={i + 1} open={state.totalLevel >= arc.from} onReplay={onReplay} />)}
      </ol>

      <section aria-labelledby="badges">
        <div className="section-title"><h2 id="badges">Badges</h2><span className="rule" /><span className="count">{state.badges.length} earned</span>
          <button type="button" className="finish-small" onClick={() => setEditing(true)}>{content.badges.length ? 'Change badges' : 'Add badges'}</button>
        </div>
        {content.badges.length === 0 && <p className="empty">No badges yet.</p>}
        <ul className="badges">
          {content.badges.map((badge) => {
            const earned = state.badges.includes(badge.id);
            return (
              <li key={badge.id} data-panel data-earned={earned || undefined}>
                <div><h3>{badge.name}</h3><p className="gain">{badge.stat} <b>+50 XP</b></p></div>
                {earned
                  ? <p className="earned">{badge.name} is yours</p>
                  : <button type="button" className="finish-small" aria-label={`Claim ${badge.name}`} onClick={(e) => onClaim(badge, e.currentTarget.closest('[data-panel]')!.getBoundingClientRect())}>Claim</button>}
              </li>
            );
          })}
        </ul>
        {editing && <BadgesForm badges={content.badges} earned={state.badges} onSave={onSaveBadges} onClose={() => setEditing(false)} />}
      </section>

      <section aria-labelledby="recap">
        <div className="section-title">
          <h2 id="recap">Weekly recap</h2>
          <Switch<Week> label="Week" options={['This week', 'Last week']} value={week} onChange={setWeek} />
          <span className="rule" />
          <button type="button" className="finish-small" onClick={() => onCopy(recap)}>Copy recap</button>
        </div>
        <pre className="recap">{recap}</pre>
      </section>
    </>
  );
}

type Arc = (typeof ARC_FROM_LEVEL)[number];

function ArcCard({ arc, number, open, onReplay }: { arc: Arc; number: number; open: boolean; onReplay: Props['onReplay'] }) {
  const [pack, setPack] = useState<ArcPack | null>(null);
  useEffect(() => {
    let closed = false;
    // A missing pack falls back to another arc, so only an own pack counts.
    if (open) loadArc(arc.id).then((p) => { if (!closed && p.id === arc.id) setPack(p); }, () => {});
    return () => { closed = true; };
  }, [arc.id, open]);
  return (
    <li className="arc" data-open={open || undefined}>
      {pack && <img src={pack.art.hero} alt="" style={{ objectPosition: pack.focus.hero }} />}
      <div>
        <p className="eyebrow">Arc {number}</p>
        <h2>{arc.name}</h2>
        {!open && <p>Opens at total level {arc.from}</p>}
        {open && !pack && <p>The art for this arc is not drawn yet.</p>}
        {pack && <button type="button" className="finish-small" aria-label={`Replay ${arc.name}`} onClick={() => onReplay(pack, number)}>Replay</button>}
      </div>
    </li>
  );
}
