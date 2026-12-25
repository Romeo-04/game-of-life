import { type CSSProperties, useEffect, useRef } from 'react';
import type { ArcPack } from '../arcs/contract';

/** The art of the arc fills the screen behind the windows. The lead stands in it on Today and on the first screen. */
export function Scene({ pack, still, lead }: { pack: ArcPack; still: boolean; lead: boolean }) {
  const layer = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (still || !layer.current) return;
    const controller = new AbortController();
    pack.ambient?.(layer.current, controller.signal);
    return () => controller.abort();
  }, [pack, still]);
  return (
    <div className="scene" aria-hidden="true" style={{ '--focus-hero': pack.focus.hero } as CSSProperties}>
      <img className="scene-art" src={pack.art.hero} alt="" />
      <div ref={layer} className="scene-ambient" />
      {lead && <img className="scene-lead" src={pack.art.more?.[0] ?? pack.art.hero} alt="" />}
    </div>
  );
}
