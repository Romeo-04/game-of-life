import { type RefObject, useEffect, useRef } from 'react';
import type { ArcPack } from '../arcs/contract';

type Layer = RefObject<HTMLDivElement | null>;

/** Plays the page turn of the arc on the layer. `swap` changes the screen. A new turn ends the turn before it. */
export function useTurn(pack: ArcPack | null, still: boolean): [Layer, (swap: () => void) => void] {
  const layer = useRef<HTMLDivElement>(null);
  const running = useRef<AbortController | null>(null);
  const turn = (swap: () => void) => {
    running.current?.abort();
    if (still || !pack?.turn || !layer.current) return swap();
    const controller = new AbortController();
    running.current = controller;
    pack.turn(layer.current, swap, { signal: controller.signal, reduced: false }).catch((error) => {
      // A broken page turn must never keep the player on the old screen.
      console.error(error);
      layer.current?.replaceChildren();
      swap();
    });
  };
  return [layer, turn];
}

/** Draws behind the finger or the mouse while this arc is active. */
export function useTrail(pack: ArcPack | null, still: boolean): Layer {
  const layer = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (still || !layer.current) return;
    const controller = new AbortController();
    pack?.trail?.(layer.current, controller.signal);
    return () => controller.abort();
  }, [pack, still]);
  return layer;
}
