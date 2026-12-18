import { gsap } from 'gsap';
import { useEffect, useRef } from 'react';

/** The panels that lean toward the mouse. */
const LEANING = '.quest, .reward, .side-quest, .arc';
/** The panels that come in one after the other on a new screen. */
const DEALT = '.quest-shell, .side-quest, .reward, .stat, .arc, .badge';

/** Copies of the page inside a scene stay as they are. */
const onPage = (node: Element) => !node.closest('.fx-page');

/**
 * Panels lean toward the mouse, and on a new screen they come in one after the other. `key` names the
 * screen: a new key deals the panels again. Nothing moves with reduced motion or on a touch screen.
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
      const box = target.getBoundingClientRect();
      const x = (e.clientX - box.left) / box.width - 0.5;
      const y = (e.clientY - box.top) / box.height - 0.5;
      target.dataset.lean = '';
      target.style.transform = `perspective(700px) rotateY(${x * 13}deg) rotateX(${-y * 10}deg) scale(1.03)`;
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
    const tween = gsap.fromTo(panels,
      { opacity: 0, y: 46, rotation: (i: number) => (i % 2 ? 5 : -5) },
      { opacity: 1, y: 0, rotation: 0, duration: 0.5, stagger: 0.045, ease: 'back.out(1.5)', clearProps: 'transform,opacity' });
    return () => void tween.progress(1).kill();
  }, [still, key]);
}
