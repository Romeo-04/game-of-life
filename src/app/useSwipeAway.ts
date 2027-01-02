import { type PointerEvent, useRef } from 'react';

/** A finger that moves less than this is still a tap. */
const GRAB_PX = 10;
/** The speed is that of the last moment before the finger lets go. */
const SPEED_MS = 100;
/** How long a flick carries on, in seconds: the speed times this is the rest of its way. */
const GLIDE_S = 0.2;
const AWAY_PX = 120;
const EASE = 'cubic-bezier(0.22, 1, 0.36, 1)';

/** The side an element leaves to when the finger lets go: -1 left, 1 right, 0 it goes back. `speed` is in px/s. */
export function swipeSide(x: number, speed: number, width: number): -1 | 0 | 1 {
  const end = x + speed * GLIDE_S;
  if (end * x <= 0 || Math.abs(end) < Math.min(width / 3, AWAY_PX)) return 0;
  return end > 0 ? 1 : -1;
}

interface Drag { id: number; startX: number; startY: number; from: number; moving: boolean; path: { x: number; at: number }[] }

interface SwipeAway {
  still: boolean;
  /** True from the start of a swipe until the element is back in its place. */
  onHold(held: boolean): void;
  onGone(): void;
}

/** Lets a finger or a mouse throw the element with the ref `box` out to the left or the right. It needs `touch-action: pan-y`. */
export function useSwipeAway({ still, onHold, onGone }: SwipeAway) {
  const box = useRef<HTMLDivElement>(null);
  const drag = useRef<Drag | null>(null);
  /** The click at the end of a swipe is not a press on a button. Chrome sends it to the element; this is for browsers that do not. */
  const swiped = useRef(false);

  const hold = (d: Drag) => {
    d.moving = true;
    swiped.current = true;
    box.current!.setPointerCapture(d.id);
    onHold(true);
  };
  const place = (x: number) => { box.current!.style.transform = `translateX(${x}px)`; };
  const offset = () => new DOMMatrix(getComputedStyle(box.current!).transform).m41;

  const back = (x: number) => {
    const el = box.current!;
    el.style.transform = '';
    if (!still) el.animate([{ transform: `translateX(${x}px)` }, { transform: 'none' }], { duration: 260, easing: EASE });
    onHold(false);
  };
  const leave = (side: -1 | 1, x: number, speed: number) => {
    const el = box.current!;
    el.inert = true;
    if (still) return onGone();
    const { left, right } = el.getBoundingClientRect();
    const way = side > 0 ? window.innerWidth - left : right;
    const duration = Math.min(260, Math.max(120, (way / Math.max(Math.abs(speed), 1)) * 1000));
    el.animate([{ transform: `translateX(${x}px)` }, { transform: `translateX(${x + side * way}px)` }], { duration, easing: 'ease-out', fill: 'forwards' })
      .onfinish = onGone;
  };

  const handlers = {
    onPointerDown(e: PointerEvent) {
      swiped.current = false;
      if (!e.isPrimary || e.button !== 0) return;
      const from = offset();
      const d = { id: e.pointerId, startX: e.clientX, startY: e.clientY, from, moving: false, path: [] };
      drag.current = d;
      if (from === 0) return;
      // The finger catches the element on its way back.
      box.current!.getAnimations().forEach((a) => a.cancel());
      place(from);
      hold(d);
    },
    onPointerMove(e: PointerEvent) {
      const d = drag.current;
      if (!d || e.pointerId !== d.id) return;
      const dx = e.clientX - d.startX;
      if (!d.moving) {
        if (Math.abs(dx) < GRAB_PX || Math.abs(dx) <= Math.abs(e.clientY - d.startY)) return;
        // From here on it moves with the finger and does not jump over the first pixels.
        d.startX = e.clientX;
        hold(d);
      }
      const x = d.from + e.clientX - d.startX;
      d.path = [...d.path.filter((p) => e.timeStamp - p.at < SPEED_MS), { x, at: e.timeStamp }];
      place(x);
    },
    onPointerUp(e: PointerEvent) {
      const d = drag.current;
      if (!d || e.pointerId !== d.id) return;
      drag.current = null;
      const x = offset();
      const first = d.path.find((p) => e.timeStamp - p.at < SPEED_MS);
      const speed = first && e.timeStamp > first.at ? ((x - first.x) / (e.timeStamp - first.at)) * 1000 : 0;
      const side = d.moving ? swipeSide(x, speed, box.current!.offsetWidth) : 0;
      if (side !== 0) leave(side, x, speed);
      else if (x !== 0) back(x);
      else onHold(false);
    },
    onPointerCancel(e: PointerEvent) {
      if (drag.current?.id !== e.pointerId) return;
      drag.current = null;
      back(offset());
    },
    onPointerLeave() {
      // Before the swipe starts, nothing holds a mouse that goes out.
      if (drag.current && !drag.current.moving) drag.current = null;
    },
    onClickCapture(e: { stopPropagation(): void }) {
      if (swiped.current) e.stopPropagation();
    },
  };
  return { box, handlers };
}
