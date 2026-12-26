import { useState } from 'react';
import type { SyncStatus } from '../data/sync';
import { addDays } from '../game/dates';
import type { GameEvent } from '../game/types';
import { FileButton } from './FileButton';
import { Login } from './Login';
import { NameForm } from './NameForm';
import { Window } from './Window';

export interface SyncProps {
  enabled: boolean;
  /** The email of the player whose game is open, or `null` without an account. */
  email: string | null;
  loggedIn: boolean;
  status: SyncStatus;
  /** The game of this device can move into the account. */
  canMove: boolean;
  onSignIn(email: string, password: string): Promise<string | null>;
  onSignOut(): void;
  onSyncNow(): void;
  onMove(): void;
}

const STATUS: Record<SyncStatus, string> = {
  synced: 'Synced. Your phone and your laptop show the same game.',
  waiting: 'Sending your last steps…',
  offline: 'Offline. Your steps wait on this device and go when you are online.',
  'login-needed': 'Your login ran out. Log in again to send the steps that wait.',
  off: 'The server cannot be reached now. The game still works and keeps your steps on this device.',
};

interface Props {
  sync: SyncProps;
  events: GameEvent[];
  today: string;
  lastExport: string | null;
  /** `null` in the sample game. */
  playerName: string | null;
  still: boolean;
  onStill(on: boolean): void;
  onName(name: string): Promise<string | null>;
  onRest(date: string): void;
  onCancelRest(eventId: string): void;
  onExport(): void;
  onBackup(text: string): void;
  onContent(text: string): void;
}

export function Settings(props: Props) {
  const { sync, events, today, lastExport, playerName, still, onStill, onName, onRest, onCancelRest, onExport, onBackup, onContent } = props;
  const [date, setDate] = useState(today);
  const undone = new Set(events.flatMap((e) => (e.type === 'voided' ? [e.targetId] : [])));
  const rests = events.filter((e) => e.type === 'rest_day' && e.localDate >= today && !undone.has(e.id));
  return (
    <>
      <header className="screen-head"><h1>Behind <span>the page.</span></h1></header>
      <div className="screen-grid settings">
        <Window title="Rest day" icon="moon">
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
        </Window>
        <SyncSection {...sync} />
        <Window title="Backup" icon="archive">
          <p>{sync.email ? 'The game is saved on this device and in your account.' : 'The game is saved only on this device.'} A backup is a file with your whole history.</p>
          <div className="row">
            <button type="button" className="finish-small" onClick={onExport}>Export a backup</button>
            <FileButton label="Import a backup" onFile={onBackup} />
          </div>
          <p className="gain">Last export: {lastExport ?? 'never'}</p>
        </Window>
        <Window title="Your player" icon="user">
          <p>{playerName === null ? 'You play the sample now. Your own game starts from zero, with quests that you can change.' : 'A new name keeps your progress.'}</p>
          <NameForm key={playerName} name={playerName ?? ''} action={playerName === null ? 'Start my game' : 'Save name'} onName={onName} />
        </Window>
        <Window title="Your content" icon="file">
          <p>A file can bring in all your quests, rewards, badges and the boss at once. It replaces the ones you have now.{playerName === null && ' Your own game then starts from zero.'}</p>
          <FileButton label="Import game content" onFile={onContent} />
        </Window>
        <Window title="Motion" icon="wave">
          <p>Each scene becomes one still picture.</p>
          <label className="check"><input type="checkbox" checked={still} onChange={(e) => onStill(e.target.checked)} />Reduce motion</label>
        </Window>
      </div>
    </>
  );
}

function SyncSection({ enabled, email, loggedIn, status, canMove, onSignIn, onSignOut, onSyncNow, onMove }: SyncProps) {
  if (!enabled) {
    return (
      <Window title="Sync" icon="cloud">
        <p>This version has no sync. The game is saved only on this device.</p>
      </Window>
    );
  }
  if (!email) {
    return (
      <Window title="Sync" icon="cloud">
        <p>Log in to play the same game on your phone and your laptop.</p>
        <Login onSignIn={onSignIn} />
      </Window>
    );
  }
  return (
    <Window title="Sync" icon="cloud">
      <p>Logged in as {email}.</p>
      <p className="gain" role="status">{STATUS[status]}</p>
      {!loggedIn && <Login action="Log in again" onSignIn={onSignIn} />}
      {canMove && (
        <>
          <p>Your account has no game yet. The game that you played on this device without an account can move into it.</p>
          <div className="row"><button type="button" className="finish-small" onClick={onMove}>Move this game into my account</button></div>
        </>
      )}
      <div className="row">
        {loggedIn && <button type="button" className="finish-small" onClick={onSyncNow}>Sync now</button>}
        <button type="button" className="text-button" onClick={onSignOut}>Log out</button>
      </div>
    </Window>
  );
}
