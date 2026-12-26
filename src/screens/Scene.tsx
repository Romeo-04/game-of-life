import { type CSSProperties, useEffect, useRef } from 'react';
import type { ArcPack } from '../arcs/contract';

/** How long the screen keeps one size before the effect starts again, so a turn or a drag restarts it once. */
const SETTLE_MS = 250;

/** The art of the arc fills the screen behind the windows. The lead stands in it on Today and on the first screen. */
export function Scene({ pack, still, lead }: { pack: ArcPack; still: boolean; lead: boolean }) {
  const layer = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const host = layer.current;
    const ambient = pack.ambient;
    if (still || !host || !ambient) return;
    /** Starts the effect on the layer. When it ends, what it drew goes with it. */
    const start = () => {
      const controller = new AbortController();
      controller.signal.addEventListener('abort', () => host.replaceChildren());
      ambient(host, controller.signal);
      return controller;
    };
    let controller = start();
    // An effect measures the screen once, so it starts again when the screen settles at a new size. A
    // hidden layer (under a level-up) has no size and keeps its effect.
    const measure = () => `${host.clientWidth}x${host.clientHeight}`;
    let drawn = measure();
    let timer = 0;
    const observer = new ResizeObserver(() => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        if (!host.clientWidth || !host.clientHeight || measure() === drawn) return;
        drawn = measure();
        controller.abort();
        controller = start();
      }, SETTLE_MS);
    });
    observer.observe(host);
    return () => {
      observer.disconnect();
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [pack, still]);
  return (
    <div className="scene" aria-hidden="true" style={{ '--focus-hero': pack.focus.hero } as CSSProperties}>
      <img className="scene-art" src={pack.art.hero} alt="" />
      <div ref={layer} className="scene-ambient" />
      {lead && <img className="scene-lead" src={pack.art.more?.[0] ?? pack.art.hero} alt="" />}
    </div>
  );
}
