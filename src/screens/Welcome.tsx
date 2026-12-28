import { useState } from 'react';
import type { AccountState, SyncState } from '../app/useAccount';
import type { GoalDraft } from '../game/actions';
import { FileButton } from './FileButton';
import { Icon } from './icons';
import { Login } from './Login';
import { NewGame } from './NewGame';
import { Window } from './Window';

interface Props {
  account: AccountState;
  sync: SyncState;
  onMove(): void;
  /** Starts with the example quests. */
  onName(name: string): Promise<string | null>;
  /** Starts with the answers of the player. */
  onGoal(draft: GoalDraft): Promise<string | null>;
  onSample(): void;
  onContent(text: string): void;
  onBackup(text: string): void;
}

/** The menu of the game. It shows until the game has quests. */
export function Welcome({ account, sync, onMove, onName, onGoal, onSample, onContent, onBackup }: Props) {
  const [view, setView] = useState<'menu' | 'login' | 'new'>('menu');
  const { player } = account;
  // Right after a login the game of the account is still on its way.
  if (player && (sync.status === 'waiting' || (sync.status === 'login-needed' && account.user))) {
    return <section className="welcome"><div className="win welcome-copy"><p role="status">Getting your game from your account…</p></div></section>;
  }
  const canLogIn = account.enabled && !player;
  const back = () => setView('menu');
  return (
    <section className="welcome" aria-labelledby="welcome-title">
      <h1 id="welcome-title" className="tagline">Your life. <span>In ink.</span></h1>
      {view === 'new' && <NewGame onGoal={onGoal} onName={onName} onBack={back} />}
      {view === 'login' && canLogIn && (
        <Window id="login-title" title="Continue my game" icon="user" className="welcome-copy">
          <p>Log in, and the game goes on where you stopped.</p>
          <Login onSignIn={account.signIn} />
          <div className="row"><button type="button" className="text-button" onClick={back}>Back</button></div>
        </Window>
      )}
      {(view === 'menu' || (view === 'login' && !canLogIn)) && (
        <Window id="menu-title" title="Start" icon="star" className="welcome-copy">
          <p>Choose one goal and cut it into small steps. The game always shows you the next one.</p>
          {player && <p>Logged in as {player.email}. Your account has no game yet.</p>}
          <div className="menu">
            {sync.movable.length > 0 && <button type="button" className="finish-small" onClick={onMove}>Move the game on this device into my account</button>}
            {canLogIn && <button type="button" className="finish" onClick={() => setView('login')}><Icon name="user" />Continue my game</button>}
            <button type="button" className={canLogIn ? 'finish-small' : 'finish'} onClick={() => setView('new')}><Icon name="star" />New game</button>
            {!player && <button type="button" className="finish-small" onClick={onSample}><Icon name="play" />Play with the sample</button>}
          </div>
          <p className="group">From a file</p>
          <div className="row">
            <FileButton label="Import game content" onFile={onContent} />
            <FileButton label="Import a backup" onFile={onBackup} />
          </div>
        </Window>
      )}
    </section>
  );
}
