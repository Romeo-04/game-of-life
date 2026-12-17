import { useEffect, useState } from 'react';
import { type ArcPack, loadArc, picturesOf } from '../arcs/contract';
import { loadedOr } from '../arcs/fx';
import type { ArcId } from '../game/levels';
import { keepArt } from './offline';

/** A slow connection must not hold the game back for longer than this. */
const ART_LIMIT_MS = 4000;

/** The pack of this arc with its art ready to show. */
export async function loadLook(id: ArcId): Promise<ArcPack> {
  const pack = await loadArc(id);
  await loadedOr(ART_LIMIT_MS, picturesOf(pack));
  return pack;
}

/** The look of this arc. The old look stays until the new one is loaded. `null` is for an arc that is not known yet. */
export function useArc(id: ArcId | null): { pack: ArcPack | null; failed: boolean } {
  const [pack, setPack] = useState<ArcPack | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (!id) return;
    let closed = false;
    // There is no old look to keep at the start, so the page opens before its art.
    (document.documentElement.dataset.arc ? loadLook(id) : loadArc(id)).then(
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
