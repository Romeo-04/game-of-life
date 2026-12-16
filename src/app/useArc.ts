import { useEffect, useState } from 'react';
import { type ArcPack, loadArc } from '../arcs/contract';
import type { ArcId } from '../game/levels';
import { keepArt } from './offline';

/** The look of this arc. The old look stays until the new one is loaded. */
export function useArc(id: ArcId): { pack: ArcPack | null; failed: boolean } {
  const [pack, setPack] = useState<ArcPack | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let closed = false;
    loadArc(id).then(
      (next) => {
        if (closed) return;
        document.documentElement.dataset.arc = next.id;
        setPack(next);
        setFailed(false);
        // Without a connection or free space the game still works, only the art can be missing.
        keepArt(next).catch(() => {});
      },
      () => { if (!closed) setFailed(true); },
    );
    return () => { closed = true; };
  }, [id]);
  return { pack, failed };
}
