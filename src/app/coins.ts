import { gsap } from 'gsap';
import { useEffect, useRef, useState } from 'react';

/** Coins fly from a finished panel to the wallet, then the wallet pulses. More coins for more XP. */
export function coinFlight(from: DOMRect, count: number): void {
  const purse = document.querySelector<HTMLElement>('.topbar .coins');
  const wallet = purse?.querySelector('i')?.getBoundingClientRect();
  if (!purse || !wallet) return;
  const layer = document.createElement('div');
  layer.className = 'flight';
  layer.setAttribute('aria-hidden', 'true');
  document.body.append(layer);
  const x = from.left + from.width / 2;
  const y = Math.min(Math.max(from.top + from.height / 2, 80), window.innerHeight - 80);
  const coins = Array.from({ length: Math.min(8 + Math.round(count / 6), 26) }, () => layer.appendChild(document.createElement('i')));
  const tl = gsap.timeline({ onComplete: () => layer.remove() });
  coins.forEach((coin, i) => {
    const angle = gsap.utils.random(0, Math.PI * 2);
    const far = gsap.utils.random(60, 190);
    tl.set(coin, { x, y, scale: gsap.utils.random(0.6, 1.5), rotation: 45 }, 0)
      .to(coin, { x: x + Math.cos(angle) * far, y: y + Math.sin(angle) * far, rotation: '+=220', duration: 0.42, ease: 'power3.out' }, i * 0.012)
      .to(coin, { x: wallet.left + wallet.width / 2, y: wallet.top + wallet.height / 2, scale: 0.7, rotation: '+=400', duration: 0.5, ease: 'power3.in' }, 0.4 + i * 0.028);
  });
  tl.fromTo(purse, { scale: 1 }, { scale: 1.35, duration: 0.09, repeat: 5, yoyo: true, clearProps: 'scale' }, 0.86);
}

/** A number that rolls to its new value, timed with the coins that fly in. */
export function useRoll(value: number, still: boolean): number {
  const [shown, setShown] = useState(value);
  const now = useRef(value);
  useEffect(() => {
    if (still) {
      now.current = value;
      return;
    }
    const box = { n: now.current };
    const tween = gsap.to(box, {
      n: value, duration: 0.9, delay: 0.35, ease: 'power3.out',
      onUpdate: () => {
        now.current = box.n;
        setShown(Math.round(box.n));
      },
    });
    return () => void tween.kill();
  }, [value, still]);
  return still ? value : shown;
}
