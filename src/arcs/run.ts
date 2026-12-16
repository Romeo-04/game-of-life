import { gsap } from 'gsap';
import type { SceneOptions } from './contract';

/** Builds one element with classes and text. */
export function el(className: string, text = '', tag = 'div'): HTMLElement {
  const node = document.createElement(tag);
  node.className = className;
  node.textContent = text;
  return node;
}

/**
 * Plays a timeline on the stage and keeps the promises of the arc contract: it ends on skip, is one
 * still image with reduced motion, can freeze for a screenshot and always leaves the stage empty.
 * `still` is the point of the timeline, 0 to 1, that works best as a still image.
 */
export function run(stage: HTMLElement, options: SceneOptions, still: number, build: (tl: gsap.core.Timeline) => void): Promise<void> {
  return new Promise((resolve) => {
    const { signal, reduced, freezeAt } = options;
    const tl = gsap.timeline({ paused: true });
    let timer: ReturnType<typeof setTimeout> | undefined;
    const end = () => {
      signal.removeEventListener('abort', end);
      clearTimeout(timer);
      tl.kill();
      stage.replaceChildren();
      resolve();
    };
    build(tl);
    signal.addEventListener('abort', end);
    if (signal.aborted) end();
    else if (freezeAt !== undefined) tl.progress(freezeAt);
    else if (reduced) {
      tl.progress(still);
      timer = setTimeout(end, tl.duration() * 1000);
    } else tl.eventCallback('onComplete', end).play();
  });
}
