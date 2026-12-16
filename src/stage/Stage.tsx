import { type Ref, useImperativeHandle, useRef } from 'react';
import type { ArcPack, SceneData } from '../arcs/contract';

export interface SceneRequest {
  kind: keyof ArcPack['scenes'];
  pack: ArcPack;
  data: SceneData;
  reduced: boolean;
  /** What a screen reader says for a scene that covers the page. */
  label: string;
  /** The part of the page that a quest-clear scene covers. */
  area?: DOMRect;
}
export interface StageHandle {
  /** Plays one scene. A new scene ends the scene before it. */
  play(request: SceneRequest): Promise<void>;
}

/** The second tap of a double tap must not skip the scene. */
const SKIP_AFTER_MS = 500;

export function Stage({ ref }: { ref: Ref<StageHandle> }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const page = useRef<HTMLDivElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const running = useRef<AbortController | null>(null);
  const openedAt = useRef(0);

  const skip = () => running.current?.abort();

  useImperativeHandle(ref, () => ({
    async play({ kind, pack, data, reduced, label, area }) {
      const box = dialog.current!;
      running.current?.abort();
      box.close();
      const controller = new AbortController();
      running.current = controller;
      const small = kind === 'questClear' && area !== undefined;
      const stage = small ? panel.current! : page.current!;
      if (small) {
        Object.assign(stage.style, {
          left: `${area.left + window.scrollX}px`, top: `${area.top + window.scrollY}px`,
          width: `${area.width}px`, height: `${area.height}px`,
        });
      } else {
        box.ariaLabel = label;
        openedAt.current = performance.now();
        box.showModal();
      }
      try {
        await pack.scenes[kind](stage, data, { signal: controller.signal, reduced });
      } catch (error) {
        // A broken scene must never stop the game.
        console.error(error);
        stage.replaceChildren();
      }
      if (running.current === controller) box.close();
    },
  }), []);

  return (
    <>
      <div ref={panel} className="stage-panel" aria-hidden="true" />
      <dialog
        ref={dialog}
        className="stage"
        onCancel={(e) => { e.preventDefault(); skip(); }}
        onClick={() => { if (performance.now() - openedAt.current > SKIP_AFTER_MS) skip(); }}
      >
        <div ref={page} className="stage-page" aria-hidden="true" />
        <button type="button" className="stage-skip">Continue</button>
      </dialog>
    </>
  );
}
