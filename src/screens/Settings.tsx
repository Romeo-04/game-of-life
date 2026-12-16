import { useState } from 'react';
import { addDays } from '../game/dates';
import type { GameEvent } from '../game/types';
import { FileButton } from './FileButton';

interface Props {
  events: GameEvent[];
  today: string;
  lastExport: string | null;
  still: boolean;
  onStill(on: boolean): void;
  onRest(date: string): void;
  onCancelRest(eventId: string): void;
  onExport(): void;
  onBackup(text: string): void;
  onContent(text: string): void;
}

export function Settings(props: Props) {
  const { events, today, lastExport, still, onStill, onRest, onCancelRest, onExport, onBackup, onContent } = props;
  const [date, setDate] = useState(today);
  const undone = new Set(events.flatMap((e) => (e.type === 'voided' ? [e.targetId] : [])));
  const rests = events.filter((e) => e.type === 'rest_day' && e.localDate >= today && !undone.has(e.id));
  return (
    <>
      <header className="screen-head"><h1>Behind <span>the page.</span></h1></header>
      <div className="settings">
        <section>
          <h2>Rest day</h2>
          <p>Rest is a move. A planned rest day gives 10 WIS XP and keeps your streak bonus.</p>
          <form className="row" onSubmit={(e) => { e.preventDefault(); onRest(date); }}>
            <label htmlFor="rest" className="sr-only">Rest day</label>
            <input id="rest" type="date" required min={today} max={addDays(today, 366)} value={date} onChange={(e) => setDate(e.target.value)} />
            <button type="submit" className="finish-small">Plan rest day</button>
          </form>
          {rests.length > 0 && (
            <ul className="rests">
              {rests.map((e) => <li key={e.id}>{e.localDate}<button type="button" className="text-button" aria-label={`Cancel the rest day on ${e.localDate}`} onClick={() => onCancelRest(e.id)}>Cancel</button></li>)}
            </ul>
          )}
        </section>
        <section>
          <h2>Backup</h2>
          <p>The game is saved only on this device. A backup is a file with your whole history.</p>
          <div className="row">
            <button type="button" className="finish-small" onClick={onExport}>Export a backup</button>
            <FileButton label="Import a backup" onFile={onBackup} />
          </div>
          <p className="gain">Last export: {lastExport ?? 'never'}</p>
        </section>
        <section>
          <h2>Your content</h2>
          <p>Quests, rewards, badges and the boss come from your own file. If you play the sample now, your own game starts from zero.</p>
          <FileButton label="Import game content" onFile={onContent} />
        </section>
        <section>
          <h2>Motion</h2>
          <p>Each scene becomes one still picture.</p>
          <label className="check"><input type="checkbox" checked={still} onChange={(e) => onStill(e.target.checked)} />Reduce motion</label>
        </section>
      </div>
    </>
  );
}
