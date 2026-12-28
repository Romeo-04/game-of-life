import { useEffect, useRef, useState } from 'react';
import type { ArcPack } from '../arcs/contract';
import { TopBar } from '../app/App';
import { loadLook } from '../app/useArc';
import { ARC_FROM_LEVEL, type ArcId } from '../game/levels';
import { type Stat, STATS } from '../game/types';
import { ROW_SCENE, sceneArea } from '../screens/area';
import { Scene } from '../screens/Scene';
import { Today } from '../screens/Today';
import { Stage, type StageHandle } from '../stage/Stage';
import { BENCH_DAY, benchGame } from './game';
import './bench.css';

/**
 * A page for development only: plays one scene of one arc at a chosen size and reports the frame rate.
 * `main.tsx` opens it only in `npm run dev`, so it is not in the production build.
 */

const KINDS = ['questClear', 'levelUp', 'awaken', 'turn'] as const;
type Kind = (typeof KINDS)[number];
const SIZES = { desktop: [1400, 900], phone: [390, 844] } as const;
type Size = keyof typeof SIZES;

interface Setup { arc: ArcId; kind: Kind; stat: Stat; reduced: boolean; freezeAt: number | null }
interface Report { frames: number; ms: number; worst: number; slow: number }
type Message = { type: 'bench-ready' } | { type: 'bench-play'; setup: Setup; run: number } | { type: 'bench-report'; run: number; report: Report | null };

const send = (target: Window, message: Message) => target.postMessage(message, window.location.origin);
const listen = (on: (message: Message) => void) => {
  const handle = (e: MessageEvent) => { if (e.origin === window.location.origin && typeof e.data?.type === 'string') on(e.data as Message); };
  window.addEventListener('message', handle);
  return () => window.removeEventListener('message', handle);
};

/** A frame longer than this is slow: 60 fps leaves about 17 ms. */
const SLOW_MS = 34;

/** Counts frames until `stop`. It starts before the scene is built, so a slow first frame counts too. */
function frameMeter() {
  const times = [performance.now()];
  let id = requestAnimationFrame(function tick(time) {
    times.push(time);
    id = requestAnimationFrame(tick);
  });
  return (): Report => {
    cancelAnimationFrame(id);
    const gaps = times.slice(1).map((t, i) => t - times[i]!);
    return { frames: gaps.length, ms: (times.at(-1) ?? 0) - (times[0] ?? 0), worst: Math.max(0, ...gaps), slow: gaps.filter((g) => g > SLOW_MS).length };
  };
}

export function Bench() {
  return window.location.hash.startsWith('#bench-view') ? <View /> : <Controls />;
}

function Controls() {
  const [setup, setSetup] = useState<Setup>({ arc: 'edge', kind: 'awaken', stat: 'INT', reduced: false, freezeAt: null });
  const [size, setSize] = useState<Size>('desktop');
  const [ready, setReady] = useState(false);
  const [report, setReport] = useState<{ run: number; report: Report | null } | null>(null);
  const [room, setRoom] = useState(() => ({ w: window.innerWidth, h: window.innerHeight }));
  const frame = useRef<HTMLIFrameElement>(null);
  const runs = useRef(0);

  useEffect(() => listen((message) => {
    if (message.type === 'bench-ready') setReady(true);
    if (message.type === 'bench-report' && message.run === runs.current) setReport(message);
  }), []);
  useEffect(() => {
    const resize = () => setRoom({ w: window.innerWidth, h: window.innerHeight });
    window.addEventListener('resize', resize);
    return () => window.removeEventListener('resize', resize);
  }, []);

  const play = (next: Setup = setup) => {
    const target = frame.current?.contentWindow;
    if (!target) return;
    runs.current += 1;
    setReport(null);
    send(target, { type: 'bench-play', setup: next, run: runs.current });
  };
  const change = (part: Partial<Setup>) => {
    const next = { ...setup, ...part };
    setSetup(next);
    if (next.freezeAt !== null) play(next);
  };

  const [w, h] = SIZES[size];
  const scale = Math.min(1, (room.w - 32) / w, (room.h - 150) / h);
  return (
    <div className="bench">
      <form className="bench-bar" onSubmit={(e) => { e.preventDefault(); play(); }}>
        <Choice label="Arc" value={setup.arc} options={ARC_FROM_LEVEL.map((a) => [a.id, a.name])} onChange={(arc) => change({ arc })} />
        <Choice label="Scene" value={setup.kind} options={KINDS.map((k) => [k, k])} onChange={(kind) => change({ kind })} />
        <Choice label="Stat" value={setup.stat} options={STATS.map((s) => [s, s])} onChange={(stat) => change({ stat })} />
        <Choice<Size> label="Size" value={size} options={(['desktop', 'phone'] as const).map((s) => [s, SIZES[s].join(' × ')] as const)} onChange={setSize} />
        <label><input type="checkbox" checked={setup.reduced} onChange={(e) => change({ reduced: e.target.checked })} /> Reduced motion</label>
        <label>
          <input type="checkbox" checked={setup.freezeAt !== null} onChange={(e) => change({ freezeAt: e.target.checked ? 0.5 : null })} /> Freeze at
        </label>
        <input
          type="range" min={0} max={1} step={0.01} aria-label="Freeze point" disabled={setup.freezeAt === null}
          value={setup.freezeAt ?? 0.5} onChange={(e) => change({ freezeAt: Number(e.target.value) })}
        />
        <output>{setup.freezeAt?.toFixed(2)}</output>
        <button type="submit" disabled={!ready}>Play</button>
        <output className="bench-report" aria-live="polite">{describe(report?.report, setup)}</output>
      </form>
      <div className="bench-screen" style={{ width: w * scale, height: h * scale }}>
        {/* oxlint-disable-next-line react/iframe-missing-sandbox -- The frame is this app itself, on the same origin. */}
        <iframe ref={frame} title="Scene" src={`${import.meta.env.BASE_URL}#bench-view`} width={w} height={h} style={{ transform: `scale(${scale})` }} />
      </div>
    </div>
  );
}

function describe(report: Report | null | undefined, setup: Setup): string {
  if (report === undefined) return '';
  if (report === null) return setup.freezeAt === null ? 'This arc has no such scene.' : `Frozen at ${setup.freezeAt.toFixed(2)}.`;
  const fps = report.ms > 0 ? Math.round((report.frames * 1000) / report.ms) : 0;
  return `${fps} fps over ${(report.ms / 1000).toFixed(2)} s. Longest frame ${Math.round(report.worst)} ms. Frames over ${SLOW_MS} ms: ${report.slow}.`;
}

interface ChoiceProps<T extends string> { label: string; value: T; options: readonly (readonly [T, string])[]; onChange(value: T): void }

function Choice<T extends string>({ label, value, options, onChange }: ChoiceProps<T>) {
  return (
    <label>
      {label}{' '}
      <select value={value} onChange={(e) => onChange(e.target.value as T)}>
        {options.map(([key, name]) => <option key={key} value={key}>{name}</option>)}
      </select>
    </label>
  );
}

/** The Today page of the sample player in the chosen arc, with the stage over it. */
function View() {
  const [play, setPlay] = useState<{ setup: Setup; run: number } | null>(null);
  const [pack, setPack] = useState<ArcPack | null>(null);
  const stage = useRef<StageHandle>(null);
  const turnLayer = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const stop = listen((message) => { if (message.type === 'bench-play') setPlay(message); });
    send(window.parent, { type: 'bench-ready' });
    return stop;
  }, []);
  const arc = play?.setup.arc;
  useEffect(() => {
    if (!arc) return;
    let closed = false;
    void loadLook(arc).then((next) => {
      if (closed) return;
      document.documentElement.dataset.arc = next.id;
      setPack(next);
    });
    return () => { closed = true; };
  }, [arc]);

  useEffect(() => {
    if (!play || pack?.id !== play.setup.arc) return;
    const { setup, run } = play;
    const screen = stage.current;
    const { kind, reduced, freezeAt } = setup;
    document.documentElement.toggleAttribute('data-still', reduced);
    const controller = new AbortController();
    const options = { signal: controller.signal, reduced, freezeAt: freezeAt ?? undefined };
    const report = (result: Report | null) => { if (!controller.signal.aborted) send(window.parent, { type: 'bench-report', run, report: result }); };
    // The page must be drawn in the new look before a scene copies it.
    const start = requestAnimationFrame(() => {
      const { scene } = benchGame(setup.arc, setup.stat);
      const meter = frameMeter();
      if (freezeAt !== null) report(null);
      let done: Promise<void>;
      if (kind === 'turn') {
        if (!pack.turn || !turnLayer.current) return report(null);
        done = pack.turn(turnLayer.current, () => {}, options);
      } else {
        const button = kind === 'questClear' ? document.querySelector('.quest .finish') : null;
        const area = button ? sceneArea(button, ROW_SCENE) : undefined;
        done = screen!.play({ kind, pack, data: scene, reduced, label: 'Bench', area, freezeAt: options.freezeAt });
      }
      void done.then(() => { const result = meter(); if (freezeAt === null) report(result); });
    });
    return () => {
      cancelAnimationFrame(start);
      controller.abort();
      screen?.stop();
    };
  }, [play, pack]);

  if (!play || !pack) return <main className="message"><p>Choose a scene and press Play.</p></main>;
  const { events, state } = benchGame(play.setup.arc, play.setup.stat);
  return (
    <>
      <div data-page data-look={pack.id} className="game">
        <Scene pack={pack} still={play.setup.reduced} lead />
        <TopBar state={state} screen="Today" />
        <main>
          <Today
            state={state} content={state.content!} events={events} today={BENCH_DAY} pack={pack} still={play.setup.reduced}
            onDo={() => {}} onFocus={() => {}} onFirst={() => {}} onSave={() => null}
          />
        </main>
      </div>
      <div ref={turnLayer} className="turn" aria-hidden="true" />
      <Stage ref={stage} />
    </>
  );
}
