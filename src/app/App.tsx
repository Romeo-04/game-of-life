import { useCallback, useEffect, useRef, useState } from 'react';
import { type ArcPack, loadArc, type SceneData } from '../arcs/contract';
import { SAMPLE } from '../data/sample';
import { finishBossPart, finishQuest, planDay, setContent, undo } from '../game/actions';
import type { GameState, Stat } from '../game/types';
import { Today } from '../screens/Today';
import { Stage, type StageHandle } from '../stage/Stage';
import { useArc } from './useArc';
import { type Action, type Outcome, useGame } from './useGame';
import { useStill } from './useStill';

interface Notice { text: string; undoId?: string }
const NOTICE_MS = 10_000;

function sceneData(title: string, stat: Stat, xp: number, before: GameState, after: GameState): SceneData {
  return { title, stat, xp, coins: xp, fromLevel: before.levels[stat], toLevel: after.levels[stat], totalLevel: after.totalLevel };
}

export function App() {
  const [notice, setNotice] = useState<Notice | null>(null);
  const [scene, setScene] = useState(false);
  const stage = useRef<StageHandle>(null);
  const { still } = useStill();
  const saveFailed = useCallback(() => setNotice({ text: 'This device could not save your last step. Free some space, then try again.' }), []);
  const game = useGame(saveFailed);
  const { pack, failed } = useArc(game.state.arc);
  const { state } = game;

  // The time to undo starts when the player can see the button.
  useEffect(() => {
    if (!notice || scene) return;
    const timer = setTimeout(() => setNotice(null), NOTICE_MS);
    return () => clearTimeout(timer);
  }, [notice, scene]);

  /** Shows what an action gave: a scene and a short text with Undo. */
  const celebrate = async (outcome: Outcome, title: string, area?: DOMRect) => {
    if (!outcome.ok) return setNotice({ text: outcome.reason });
    const { event, before, after } = outcome;
    const award = after.awards[event.id];
    setNotice({ text: award ? `${title}: +${award.xp} XP and coins.` : `${title}: done.`, undoId: event.id });
    if (!award || !pack) return;
    const data = sceneData(title, award.stat, award.xp, before, after);
    if (data.toLevel <= data.fromLevel) {
      if (area) await stage.current?.play({ kind: 'questClear', pack, data, reduced: still, label: '', area });
      return;
    }
    setScene(true);
    const next: ArcPack = after.arc === before.arc ? pack : await loadArc(after.arc).catch(() => pack);
    const newArc = after.arc !== before.arc && next.id === after.arc;
    const label = `Level up. ${data.stat} is now level ${data.toLevel}. Total level ${data.totalLevel}.`;
    await stage.current?.play({
      kind: newArc ? 'awaken' : 'levelUp', pack: next, data, reduced: still,
      label: newArc ? `${label} A new arc starts: ${next.name}.` : label,
    });
    setScene(false);
  };
  const perform = (action: Action, title: string, area?: DOMRect) => void celebrate(game.act(action), title, area);
  const takeBack = (id: string) => {
    game.act((_, c) => undo(id, c));
    setNotice({ text: 'Undone.' });
  };

  if (game.status === 'failed' || (failed && !pack)) {
    return <Message title="This page is torn" text="The game could not open on this device. Reload the page. If it fails again, check that the browser allows this site to save data." />;
  }
  if (game.status === 'loading' || !pack) return <main className="message" aria-busy="true"><p>Loading…</p></main>;

  const { content } = state;
  return (
    <>
      <div data-page>
        <header className="topbar">
          <a className="brand" href="#today"><span aria-hidden="true" /><strong>Chapter</strong><small>Life RPG</small></a>
          {content && (
            <div className="wallet">
              <span className="streak">{state.streak.days} day streak{state.streak.bonusPct > 0 && <b> +{state.streak.bonusPct}%</b>}</span>
              <span className="coins" role="img" aria-label={`${state.coins} coins`}><i />{state.coins}</span>
            </div>
          )}
        </header>
        <main>
          {content ? (
            <Today
              state={state} content={content} events={game.events} today={game.today} pack={pack} still={still}
              onFinish={(quest, date, area) => perform((s, c) => finishQuest(s, quest, date, c), quest.title, area)}
              onBreak={(part, area) => perform((s, c) => finishBossPart(s, part, c), content.boss!.parts[part]!, area)}
              onPlan={(ids) => {
                const outcome = game.act((s, c) => planDay(s, ids, c));
                setNotice({ text: outcome.ok ? 'Quests saved.' : outcome.reason });
              }}
            />
          ) : (
            <Welcome pack={pack} onSample={() => game.act((s, c) => setContent(s, SAMPLE, c))} />
          )}
        </main>
      </div>
      <div className="notice" role="status" data-open={notice ? true : undefined}>
        {notice && <span>{notice.text}</span>}
        {notice?.undoId && <button type="button" onClick={() => takeBack(notice.undoId!)}>Undo</button>}
      </div>
      <Stage ref={stage} />
    </>
  );
}

function Message({ title, text }: { title: string; text: string }) {
  return <main className="message"><h1>{title}</h1><p>{text}</p></main>;
}

function Welcome({ pack, onSample }: { pack: ArcPack; onSample(): void }) {
  return (
    <section className="welcome">
      <img src={pack.art.hero} alt="" />
      <div>
        <h1>Your life. <span>In ink.</span></h1>
        <p>Finish real tasks. Level up four stats. Spend the coins on real rewards.</p>
        <button type="button" className="finish" onClick={onSample}><span>Play with the sample</span><span aria-hidden="true">↗</span></button>
      </div>
    </section>
  );
}
