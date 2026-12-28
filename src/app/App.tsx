import { useCallback, useEffect, useRef, useState } from 'react';
import type { ArcPack, SceneData } from '../arcs/contract';
import { type BossData, loadBoss } from '../boss/contract';
import { BackupError, exportBackup, readBackup, readContent } from '../data/backup';
import { hasOwnRewards, isSampleGame, SAMPLE } from '../data/sample';
import { type BadgeDraft, type BossDraft, buyReward, claimBadge, chapterFirst, finishBossPart, finishQuest, finishStep, namePlayer, planDay, planRestDay, type QuestDraft, removeQuest, type RewardDraft, saveBadges, saveBoss, saveQuest, saveRewards, setContent, startGame, undo, undoAll } from '../game/actions';
import { PLAN_SIZE } from '../game/derive';
import { nextStep, openTask, type Task } from '../game/path';
import { type GameEvent, type GameState, type Stat, STATS } from '../game/types';
import { sceneArea, ROW_SCENE } from '../screens/area';
import { FileButton } from '../screens/FileButton';
import { Focus } from '../screens/Focus';
import { Icon, NAV_ICONS } from '../screens/icons';
import { Login } from '../screens/Login';
import { NameForm } from '../screens/NameForm';
import { Quests } from '../screens/Quests';
import { Scene } from '../screens/Scene';
import { Settings } from '../screens/Settings';
import { Shop } from '../screens/Shop';
import { Story } from '../screens/Story';
import { Today } from '../screens/Today';
import { Window } from '../screens/Window';
import { Stage, type StageHandle } from '../stage/Stage';
import { clock } from './clock';
import { coinFlight, useRoll } from './coins';
import { hasSeen, markSeen } from './seen';
import { type AccountState, type SyncState, useAccount, useSync } from './useAccount';
import { usePanels } from './panels';
import { useFocus } from './useFocus';
import { loadLook, useArc } from './useArc';
import { type Action, type Outcome, useGame } from './useGame';
import { useTrail, useTurn } from './useMotion';
import { hashOf, type Screen, SCREENS, useScreen } from './useScreen';
import { useStill } from './useStill';

interface Notice { id: number; text: string; undoId?: string }
const NOTICE_MS = 10_000;
const MAX_NOTICES = 3;
/** A second tap within this time is the same tap. */
const SAME_TAP_MS = 600;
const EXPORT_KEY = 'life-rpg-last-export';

function sceneData(title: string, stat: Stat, xp: number, before: GameState, after: GameState): SceneData {
  return { title, stat, xp, coins: xp, fromLevel: before.levels[stat], toLevel: after.levels[stat], totalLevel: after.totalLevel };
}

export function App() {
  const [notices, setNotices] = useState<Notice[]>([]);
  const noticeId = useRef(0);
  /** A plain message replaces the last plain message. Each Undo keeps its own line. */
  const tell = useCallback((text: string, undoId?: string) => {
    const next = { id: (noticeId.current += 1), text, undoId };
    setNotices((old) => [...old.filter((n) => n.undoId), next].slice(-MAX_NOTICES));
  }, []);
  const dismiss = useCallback((id: number) => setNotices((old) => old.filter((n) => n.id !== id)), []);
  const [scene, setScene] = useState(false);
  const stage = useRef<StageHandle>(null);
  const motion = useStill();
  const { still } = motion;
  const [lastExport, setLastExport] = useState(() => localStorage.getItem(EXPORT_KEY));
  const onSave = useCallback((ok: boolean) => tell(ok
    ? 'Everything is saved now.'
    : 'Your last step is not saved yet. Keep this page open and free some space. The game tries again every minute.'), [tell]);
  const account = useAccount();
  const game = useGame(onSave, account.storeName);
  const sync = useSync(game.store, game.events, account);
  const { pack, failed } = useArc(game.status === 'ready' ? game.state.arc : null);
  const { state } = game;
  const [turnLayer, turn] = useTurn(pack, still);
  const trailLayer = useTrail(pack, still);
  const screen = useScreen((swap) => turn(() => {
    // A scene belongs to the screen where it started.
    stage.current?.stop();
    swap();
  }));
  usePanels(still, `${screen}/${pack?.id}/${state.content ? 'game' : 'start'}`);

  /** The arcs whose awakening played since the page opened, also when the device cannot save them. */
  const awake = useRef(new Set<string>());
  const lastTap = useRef(-SAME_TAP_MS);
  /**
   * When the last click happened, by the clock of the input. A busy page handles the second tap of a double tap
   * late, so the time a handler runs is not the time of the tap.
   */
  const clickAt = useRef(0);
  /** When the focus window closed. The second tap of a double tap lands on the page behind it, and that is not a tap on the page. */
  const closedAt = useRef(-SAME_TAP_MS);
  useEffect(() => {
    const note = (e: MouseEvent) => {
      if (e.timeStamp - closedAt.current <= SAME_TAP_MS) {
        e.preventDefault();
        e.stopPropagation();
      }
      clickAt.current = e.timeStamp;
    };
    window.addEventListener('click', note, { capture: true });
    return () => window.removeEventListener('click', note, { capture: true });
  }, []);
  /** For buttons that stay in place and then mean something new (the next boss part, the next reward), and for the list behind a form that just closed. */
  const once = (run: () => void) => {
    const at = clickAt.current;
    if (at - lastTap.current > SAME_TAP_MS) run();
    lastTap.current = at;
  };

  /** Shows what an action gave: a scene and a short text with Undo. */
  const celebrate = async (outcome: Outcome, title: string, area?: DOMRect) => {
    if (!outcome.ok) return tell(outcome.reason);
    const { event, before, after } = outcome;
    const award = after.awards[event.id];
    tell(award ? `${title}: +${award.xp} XP and coins.` : `${title}: done.`, event.id);
    if (!award || !pack) return;
    if (area && !still) coinFlight(area, award.xp);
    const data = sceneData(title, award.stat, award.xp, before, after);
    if (data.toLevel <= data.fromLevel) {
      if (area) await stage.current?.play({ kind: 'questClear', pack, data, reduced: still, label: '', area });
      return;
    }
    setScene(true);
    const next: ArcPack = after.arc === before.arc ? pack : await loadLook(after.arc).catch(() => pack);
    const arcKey = `${after.content?.playerName}/${after.arc}`;
    // After an undo the player can enter the same arc again.
    // The device remembers each awakening, so it plays once, also after a reload.
    const newArc = after.arc !== before.arc && next.id === after.arc && !awake.current.has(arcKey) && !hasSeen(arcKey);
    if (newArc) {
      awake.current.add(arcKey);
      markSeen(arcKey);
    }
    const label = `Level up. ${data.stat} is now level ${data.toLevel}. Total level ${data.totalLevel}.`;
    await stage.current?.play({
      kind: newArc ? 'awaken' : 'levelUp', pack: next, data, reduced: still,
      label: newArc ? `${label} A new arc starts: ${next.name}.` : label,
    });
    setScene(false);
  };
  const perform = (action: Action, title: string, area?: DOMRect) => void celebrate(game.act(action), title, area);
  /** The lead breaks one part of the boss. The last part makes the boss fall. Then the reward shows as usual. */
  const breakPart = async (part: number, date: string, area?: DOMRect) => {
    const boss = state.content?.boss;
    const outcome = game.act((x, c) => finishBossPart(x, part, date, c));
    if (!boss || !outcome.ok) return celebrate(outcome, boss?.parts[part] ?? '', area);
    const data: BossData = { title: boss.title, parts: boss.parts, part, done: outcome.after.bossPartsDone, xp: boss.xp };
    const last = data.done.length >= boss.parts.length;
    const scenes = await loadBoss().catch(() => null);
    if (scenes && pack) {
      setScene(true);
      await stage.current?.play({
        kind: 'levelUp', pack, data: sceneData(boss.title, boss.stat, 0, state, state), reduced: still,
        label: last ? `${boss.title} is defeated.` : `Part ${part + 1} of ${boss.parts.length} is broken: ${boss.parts[part]}.`,
        other: (layer, options) => scenes.scenes[last ? 'fall' : 'strike'](layer, data, options),
      });
      setScene(false);
    }
    await celebrate(outcome, boss.parts[part]!, area);
  };
  /** A step pays with the last one of its chapter. Until then the message names the next step. */
  const walkStep = (id: string, step: number, date: string, area?: DOMRect) => {
    const outcome = game.act((x, c) => finishStep(x, id, step, date, c));
    if (!outcome.ok || outcome.event.type !== 'step_done') return outcome.ok ? undefined : tell(outcome.reason);
    const { event, after } = outcome;
    if (after.awards[event.id]) return void celebrate(outcome, event.quest.title, area);
    const next = nextStep(after);
    tell(`${event.quest.steps![step]}: done.${next ? ` Next: ${next.title}.` : ''}`, event.id);
  };
  /** Logs one task of the player: a quest, a step or a part of the boss. */
  const doTask = (task: Task, date: string, area?: DOMRect) => {
    if (task.kind === 'boss') return once(() => void breakPart(task.part, date, area));
    if (task.kind === 'step') return once(() => walkStep(task.id, task.step, date, area));
    const quest = state.content?.quests.find((q) => q.id === task.id);
    if (!quest) return;
    const finish = () => perform((x, c) => finishQuest(x, quest, date, c), quest.title, area);
    // A finished chapter leaves the page and the next one takes its place. A row stays.
    if (quest.cadence === 'milestone') once(finish);
    else finish();
  };
  const focus = useFocus();
  const focused = focus.session && state.content ? openTask(state, focus.session.task) : null;
  const { stop: stopFocus } = focus;
  // The task was finished on another device, or it was removed.
  const lost = focus.session !== null && state.content !== null && focused === null;
  useEffect(() => { if (lost) stopFocus(); }, [lost, stopFocus]);
  const endFocus = () => {
    stopFocus();
    closedAt.current = clickAt.current;
  };
  const finishFocus = (task: Task) => {
    endFocus();
    // The scene plays at the row or the window of the task.
    const place = document.querySelector(task.kind === 'quest' ? `.today [data-task="${CSS.escape(task.id)}"]` : '.today .next .finish') ?? document.querySelector('.today .next .finish');
    const area = place ? sceneArea(place, ROW_SCENE) : undefined;
    lastTap.current = -SAME_TAP_MS;
    doTask(task, game.today, area && area.height > ROW_SCENE / 2 ? area : undefined);
  };
  /** An action with no XP and no scene. */
  const quiet = (action: Action, text: string) => {
    const outcome = game.act(action);
    if (outcome.ok) tell(text, outcome.event.id);
    else tell(outcome.reason);
  };
  /** The check box shows the result, so only a problem needs a message. */
  const choose = (questIds: string[]) => {
    const outcome = game.act((x, c) => planDay(x, questIds, c));
    if (!outcome.ok) tell(outcome.reason);
  };
  const keepQuest = (draft: QuestDraft): string | null => {
    const outcome = game.act((x, c) => saveQuest(x, draft, c));
    if (!outcome.ok) return outcome.reason;
    const { event, after } = outcome;
    if (event.type !== 'quest_set') return null;
    const { id, title, cadence } = event.quest;
    tell(`${draft.id ? 'Quest changed' : 'Quest added'}: ${title}.`, event.id);
    // A new daily quest takes a free place on Today.
    if (!draft.id && cadence === 'daily' && !after.plan.includes(id) && after.plan.length < PLAN_SIZE) choose([...after.plan, id]);
    // The second tap of a double tap lands on the list behind the form.
    lastTap.current = clickAt.current;
    return null;
  };
  const keepBoss = (draft: BossDraft): string | null => {
    const outcome = game.act((x, c) => saveBoss(x, draft, c));
    if (!outcome.ok) return outcome.reason;
    const { event } = outcome;
    if (event.type === 'boss_set') tell(`${draft.id ? 'Boss changed' : 'New boss'}: ${event.boss.title}.`, event.id);
    lastTap.current = clickAt.current;
    return null;
  };
  const keepRewards = (drafts: RewardDraft[]): string | null => {
    const outcome = game.act((x, c) => saveRewards(x, drafts, !hasOwnRewards(game.events), c));
    if (!outcome.ok) return outcome.reason;
    tell('Rewards saved.', outcome.event.id);
    lastTap.current = clickAt.current;
    return null;
  };
  const keepBadges = (drafts: BadgeDraft[]): string | null => {
    const outcome = game.act((x, c) => saveBadges(x, drafts, c));
    if (!outcome.ok) return outcome.reason;
    tell('Badges saved.', outcome.event.id);
    lastTap.current = clickAt.current;
    return null;
  };
  const takeBack = (id: string) => {
    const outcome = game.act((_, c) => undo(id, c));
    if (outcome.ok) setNotices((old) => old.filter((n) => n.undoId !== id));
    tell(outcome.ok ? 'Undone.' : outcome.reason);
  };

  /** Runs an import. A file with an error changes nothing. */
  const importFile = async (read: () => Promise<string>) => {
    try {
      tell(await read());
    } catch (error) {
      tell(error instanceof BackupError ? error.message : 'This device could not save the file. Nothing was changed.');
    }
  };
  /** The sample game must not mix with the player's own game. */
  const withoutSample = (incoming: GameEvent[]) => {
    const own = incoming.some((e) => e.type === 'content_set') && !isSampleGame(incoming);
    return own && isSampleGame(game.events) ? undoAll(game.events, incoming, clock()) : [];
  };
  const importBackup = (text: string) => importFile(async () => {
    const events = readBackup(text);
    if (isSampleGame(events) && state.content && !isSampleGame(game.events)) {
      throw new BackupError('This backup is from the sample game. Your own game was not changed.');
    }
    await game.addAll([...events, ...withoutSample(events)]);
    return `Backup imported. It has ${events.length} events.`;
  });
  const importContent = (text: string) => importFile(async () => {
    const result = setContent(hasOwnRewards(game.events) ? state : { ...state, content: null }, readContent(text), clock());
    if (!result.ok) throw new BackupError(result.reason);
    await game.addAll([result.event, ...withoutSample([result.event])]);
    return 'Game content imported.';
  });
  const sampleGame = isSampleGame(game.events);
  /** Starts the player's own game, or gives it a new name. The answer is the problem, if there is one. */
  const nameGame = async (name: string): Promise<string | null> => {
    if (state.content && !sampleGame) {
      const outcome = game.act((x, c) => namePlayer(x, name, c));
      if (!outcome.ok) return outcome.reason;
      tell(`Your name is now ${outcome.after.content?.playerName}.`, outcome.event.id);
      return null;
    }
    const result = startGame(name, SAMPLE, clock());
    if (!result.ok) return result.reason;
    if (isSampleGame([result.event])) return 'This is the name of the sample player. Choose another one.';
    try {
      await game.addAll([result.event, ...withoutSample([result.event])]);
    } catch {
      return 'This device could not save the game. Nothing was changed.';
    }
    window.location.hash = hashOf('Today');
    tell('Your game starts now. Open Quests to make the quests your own.');
    return null;
  };
  const exportFile = () => {
    const link = document.createElement('a');
    link.href = URL.createObjectURL(new Blob([exportBackup(game.events)], { type: 'application/json' }));
    link.download = `life-rpg-${game.today}.json`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 60_000);
    localStorage.setItem(EXPORT_KEY, game.today);
    setLastExport(game.today);
  };
  const copy = (text: string) => navigator.clipboard.writeText(text).then(
    () => tell('Recap copied.'),
    () => tell('The browser did not allow a copy. Select the text and copy it.'),
  );
  const moveGame = async () => {
    try {
      await game.addAll(sync.movable);
      window.location.hash = hashOf('Today');
      tell('Your game moved into your account.');
    } catch {
      tell('This device could not save the game. Nothing was changed.');
    }
  };
  const signOut = async () => {
    await account.signOut();
    window.location.hash = hashOf('Today');
    tell('Logged out. This device shows the game that is kept without an account.');
  };
  const replay = (arc: ArcPack, number: number) => {
    const stat = STATS.reduce((a, b) => (state.levels[b] > state.levels[a] ? b : a));
    const data = sceneData(arc.name, stat, 0, state, state);
    void stage.current?.play({ kind: 'awaken', pack: arc, data, reduced: still, label: `Arc ${number}: ${arc.name}` });
  };

  if (game.status === 'failed' || (failed && !pack)) {
    return <Message title="This page is torn" text="The game could not open on this device. Reload the page. If it fails again, check that the browser allows this site to save data." />;
  }
  if (game.status === 'loading' || !pack) return <main className="message" aria-busy="true"><p className="loading">Loading…</p></main>;

  const { content } = state;
  return (
    <>
      <div data-page data-look={pack.id} className="game">
        <Scene pack={pack} still={still} lead={!content || screen === 'Today'} />
        <TopBar state={state} screen={screen} still={still} />
        <main>
          {!content && (
            <Welcome
              account={account} sync={sync} onMove={() => void moveGame()}
              onName={nameGame} onSample={() => game.act((x, c) => setContent(x, SAMPLE, c))} onContent={importContent} onBackup={importBackup}
            />
          )}
          {content && screen === 'Today' && (
            // A new day starts in the Today view.
            <Today
              key={game.today}
              state={state} content={content} events={game.events} today={game.today} pack={pack} still={still}
              onDo={doTask} onFocus={(task) => once(() => focus.start(task))} onSave={keepQuest}
              onFirst={(quest) => once(() => quiet((x, c) => chapterFirst(x, quest.id, c), `${quest.title} is your next chapter.`))}
            />
          )}
          {content && screen === 'Quests' && (
            <Quests
              state={state} content={content} pack={pack} onSave={keepQuest} onBoss={keepBoss} onPlan={choose}
              onRemove={(quest) => once(() => quiet((x, c) => removeQuest(x, quest.id, c), `Quest removed: ${quest.title}. Its XP stays.`))}
            />
          )}
          {content && screen === 'Shop' && (
            <Shop
              state={state} rewards={content.rewards} today={game.today} firstRewards={!hasOwnRewards(game.events)} onSave={keepRewards}
              onBuy={(reward) => once(() => quiet((x, c) => buyReward(x, reward, c), `${reward.name} is yours. Enjoy it.`))} />
          )}
          {content && screen === 'Story' && (
            <Story
              state={state} content={content} events={game.events} today={game.today}
              onClaim={(badge, area) => once(() => perform((x, c) => claimBadge(x, badge, c), badge.name, area))} onSaveBadges={keepBadges}
              onReplay={replay} onCopy={copy}
            />
          )}
          {content && screen === 'Settings' && (
            <Settings
              sync={{
                enabled: account.enabled, email: account.player?.email ?? null, loggedIn: account.user !== null, status: sync.status,
                canMove: sync.movable.length > 0, onSignIn: account.signIn, onSignOut: () => void signOut(), onSyncNow: sync.now, onMove: () => void moveGame(),
              }}
              events={game.events} today={game.today} lastExport={lastExport} still={motion.chosen} onStill={motion.choose}
              onRest={(date) => quiet((x, c) => planRestDay(x, date, c), `Rest day planned for ${date}.`)}
              playerName={sampleGame ? null : content.playerName} onName={nameGame}
              onCancelRest={takeBack} onExport={exportFile} onBackup={importBackup} onContent={importContent}
            />
          )}
        </main>
      </div>
      {focus.session && focused && (
        <Focus
          pack={pack} task={focused} session={focus.session} onLength={focus.setLength} onMore={focus.more}
          onFinish={() => finishFocus(focus.session!.task)} onStop={endFocus}
        />
      )}
      <div className="notices" role="status">
        {notices.map((notice) => <NoticeLine key={notice.id} notice={notice} waiting={scene} onEnd={dismiss} onUndo={takeBack} />)}
      </div>
      <div ref={trailLayer} className="trail" aria-hidden="true" />
      <div ref={turnLayer} className="turn" aria-hidden="true" />
      <Stage ref={stage} />
    </>
  );
}

/** The brand, the screens and the wallet. The screens and the wallet show once the game has content. */
export function TopBar({ state, screen, still = true }: { state: GameState; screen: Screen; still?: boolean }) {
  return (
    <header className="topbar">
      <a className="brand" href="#today"><span aria-hidden="true" /><strong>Chapter</strong><small>Life RPG</small></a>
      {state.content && (
        <nav aria-label="Screens">
          {SCREENS.map((name) => (
            <a key={name} href={hashOf(name)} aria-current={name === screen ? 'page' : undefined}><Icon name={NAV_ICONS[name]} />{name}</a>
          ))}
        </nav>
      )}
      {state.content && <Wallet state={state} still={still} />}
    </header>
  );
}

/** Mounts with the game, so the coins roll only when they change, not when the page opens. */
function Wallet({ state, still }: { state: GameState; still: boolean }) {
  const coins = useRoll(state.coins, still);
  return (
    <div className="wallet">
      <span className="chip streak"><Icon name="flame" /><b>{state.streak.days}</b><small> day streak</small>{state.streak.bonusPct > 0 && <em> +{state.streak.bonusPct}%</em>}</span>
      <span className="chip coins" role="img" aria-label={`${state.coins} coins`}><i><Icon name="coin" /></i>{coins}</span>
    </div>
  );
}

interface NoticeLineProps { notice: Notice; waiting: boolean; onEnd(id: number): void; onUndo(eventId: string): void }

function NoticeLine({ notice, waiting, onEnd, onUndo }: NoticeLineProps) {
  const { id, text, undoId } = notice;
  /** The line can show up under the finger, and then the second tap of a double tap must not undo the first. */
  const [ready, setReady] = useState(false);
  // The time to undo starts when the player can see the button.
  useEffect(() => {
    if (waiting) return;
    const open = setTimeout(() => setReady(true), SAME_TAP_MS);
    const end = setTimeout(() => onEnd(id), NOTICE_MS);
    return () => {
      clearTimeout(open);
      clearTimeout(end);
    };
  }, [id, waiting, onEnd]);
  return (
    <div className="notice">
      <span>{text}</span>
      {undoId && <button type="button" aria-label={`Undo: ${text}`} disabled={!ready} onClick={() => onUndo(undoId)}>Undo</button>}
    </div>
  );
}

function Message({ title, text }: { title: string; text: string }) {
  return <main className="message"><div className="win"><h1>{title}</h1><p>{text}</p></div></main>;
}

interface WelcomeProps {
  account: AccountState;
  sync: SyncState;
  onMove(): void;
  onName(name: string): Promise<string | null>;
  onSample(): void;
  onContent(text: string): void;
  onBackup(text: string): void;
}

function Welcome({ account, sync, onMove, onName, onSample, onContent, onBackup }: WelcomeProps) {
  const { player } = account;
  // Right after a login the game of the account is still on its way.
  if (player && (sync.status === 'waiting' || (sync.status === 'login-needed' && account.user))) {
    return <section className="welcome"><div className="win welcome-copy"><p role="status">Getting your game from your account…</p></div></section>;
  }
  return (
    <section className="welcome" aria-labelledby="welcome-title">
      <h1 id="welcome-title" className="tagline">Your life. <span>In ink.</span></h1>
      <Window id="new-game" title="New game" icon="star" className="welcome-copy">
        <p>Finish real tasks. Level up four stats. Spend the coins on real rewards.</p>
        {player && <p>Logged in as {player.email}. Your account has no game yet.</p>}
        {sync.movable.length > 0 && <div className="row"><button type="button" className="finish-small" onClick={onMove}>Move the game on this device into my account</button></div>}
        <NameForm action="Start my game" main onName={onName} />
        <div className="row">
          {!player && <button type="button" className="finish-small" onClick={onSample}>Play with the sample</button>}
          <FileButton label="Import game content" onFile={onContent} />
          <FileButton label="Import a backup" onFile={onBackup} />
        </div>
        {account.enabled && !player && (
          <details className="welcome-login">
            <summary>Playing on another device? Log in</summary>
            <Login onSignIn={account.signIn} />
          </details>
        )}
      </Window>
    </section>
  );
}
