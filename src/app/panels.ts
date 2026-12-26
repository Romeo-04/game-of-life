import { gsap } from 'gsap';
import { useEffect, useRef } from 'react';

/** The panels that lean toward the mouse. */
const LEANING = '.quest, .reward, .arc';
/** The panels that come in one after the other on a new screen. */
const DEALT = '.quest, .stat, .reward, .arc, .badge';
/** A wide panel leans less, so its far edge does not swing out of its window. */
const LEAN_WIDTH = 260;

/** Copies of the page inside a scene stay as they are. */
const onPage = (node: Element) => !node.closest('.fx-page');

/**
 * Panels lean toward the mouse, and on a new screen they come in one after the other. `key` names the
 * screen: a new key deals the panels again. Nothing moves with reduced motion. A touch screen has no lean.
 */
export function usePanels(still: boolean, key: string): void {
  useEffect(() => {
    if (still) return;
    const straighten = (except?: HTMLElement) => {
      for (const old of document.querySelectorAll<HTMLElement>('[data-lean]')) {
        if (old === except) continue;
        delete old.dataset.lean;
        old.style.removeProperty('transform');
      }
    };
    const lean = (e: PointerEvent) => {
      if (e.pointerType === 'touch') return;
      const panel = e.target instanceof Element ? e.target.closest<HTMLElement>(LEANING) : null;
      const target = panel && onPage(panel) ? panel : null;
      straighten(target ?? undefined);
      if (!target) return;
      // A panel that is still coming in stops there, so the lean does not fight the deal for its transform.
      if (gsap.isTweening(target)) {
        gsap.killTweensOf(target);
        gsap.set(target, { clearProps: 'transform,opacity,transition' });
      }
      const box = target.getBoundingClientRect();
      const x = (e.clientX - box.left) / box.width - 0.5;
      const y = (e.clientY - box.top) / box.height - 0.5;
      const k = Math.min(1, LEAN_WIDTH / box.width);
      target.dataset.lean = '';
      target.style.transform = `perspective(700px) rotateY(${x * 13 * k}deg) rotateX(${-y * 10 * k}deg) scale(${1 + 0.03 * k})`;
      target.style.setProperty('--look-x', `${-x * 22}px`);
      target.style.setProperty('--look-y', `${-y * 16}px`);
    };
    window.addEventListener('pointermove', lean);
    return () => {
      window.removeEventListener('pointermove', lean);
      straighten();
    };
  }, [still]);

  const last = useRef('');
  useEffect(() => {
    if (still || last.current === key) return;
    last.current = key;
    const panels = [...document.querySelectorAll(DEALT)].filter(onPage);
    if (panels.length === 0) return;
    // The windows open first, then their lines come in from the side, one after the other. The transition a
    // panel has for the lean would trail each step of the deal, so it is off until the panel stands.
    const tween = gsap.fromTo(panels,
      { opacity: 0, x: 26, transition: 'none' },
      { opacity: 1, x: 0, delay: 0.22, duration: 0.42, stagger: 0.035, ease: 'power3.out', clearProps: 'transform,opacity,transition' });
    return () => void tween.progress(1).kill();
  }, [still, key]);
}
