import { type CSSProperties, useEffect, useRef, useState } from 'react';
import { type FocusSession, LENGTHS } from '../app/useFocus';
import type { ArcPack } from '../arcs/contract';
import type { Stat } from '../game/types';
import { Icon } from './icons';
import { Scene } from './Scene';
import { Switch } from './Switch';
import { Window } from './Window';

interface Props {
  pack: ArcPack;
  task: { title: string; goal: string | null; stat: Stat };
  session: FocusSession;
  onLength(minutes: number): void;
  onMore(minutes: number): void;
  onFinish(): void;
  onStop(): void;
}

const MORE = 5;
/** The second tap of a double tap on Start lands here, so the buttons wait for a moment. */
const FRESH_MS = 600;
const two = (n: number) => String(n).padStart(2, '0');

/** One task, one clock and nothing else. The lead waits beside it. */
export function Focus({ pack, task, session, onLength, onMore, onFinish, onStop }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const finished = useRef(false);
  const [now, setNow] = useState(Date.now);
  const [fresh, setFresh] = useState(true);
  useEffect(() => {
    dialog.current?.showModal();
    const tick = setInterval(() => setNow(Date.now()), 250);
    const open = setTimeout(() => setFresh(false), FRESH_MS);
    return () => {
      clearInterval(tick);
      clearTimeout(open);
    };
  }, []);
  const total = session.minutes * 60;
  // A new length can come in before the next tick.
  const left = Math.min(total, Math.max(0, Math.ceil(session.startedAt / 1000 + total - now / 1000)));
  const up = left === 0;
  const clock = `${two(Math.floor(left / 60))}:${two(left % 60)}`;
  // The player can work in another tab and still see the time.
  useEffect(() => {
    const old = document.title;
    return () => { document.title = old; };
  }, []);
  useEffect(() => { document.title = up ? `Time is up: ${task.title}` : `${clock} ${task.title}`; }, [up, clock, task.title]);
  return (
    <dialog
      ref={dialog} className="focus" data-look={pack.id} data-fresh={fresh || undefined} data-up={up || undefined} aria-labelledby="focus-title"
      onClose={() => { if (!finished.current) onStop(); }}
    >
      <Scene pack={pack} still lead />
      <Window id="focus-title" title="Focus" icon="bolt" className="focus-win" note={task.goal && <p className="win-note focus-goal">{task.goal}</p>}>
        <h3 className="next-task" data-stat={task.stat}>{task.title}</h3>
        <p className="focus-time" role="timer" aria-label={`${Math.floor(left / 60)} minutes and ${left % 60} seconds left`}>{clock}</p>
        <div className="focus-bar" aria-hidden="true" style={{ '--count': session.minutes, '--part': 1 - left / total } as CSSProperties}><i /></div>
        <p className="focus-up" role="status">{up && 'Time is up. Did you finish it?'}</p>
        {!up && <Switch label="Minutes" options={LENGTHS} value={session.minutes as (typeof LENGTHS)[number]} name={(n) => `${n} min`} onChange={onLength} />}
        <div className="next-end">
          <button
            type="button" className="finish" aria-label={`Finish ${task.title}`}
            onClick={() => { finished.current = true; dialog.current?.close(); onFinish(); }}
          ><Icon name="check" />Finish</button>
          {up && <button type="button" className="finish-small" onClick={() => onMore(MORE)}>{MORE} more minutes</button>}
          <button type="button" className="finish-small" onClick={() => dialog.current?.close()}>{up ? 'Not yet' : 'Stop'}</button>
        </div>
      </Window>
    </dialog>
  );
}
