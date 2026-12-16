import { STATS } from '../../game/types';
import { art, type Scene, type SceneData } from '../contract';
import { el, run } from '../run';

const image = (className: string, file: string) => {
  const node = el(className, '', 'img') as HTMLImageElement;
  node.src = art(`edge/${file}`);
  node.alt = '';
  return node;
};

/** A blade crosses the panel and the ink follows it. */
export const questClear: Scene = (stage, data, options) =>
  run(stage, options, 0.6, (tl) => {
    const ink = el('edge-ink');
    const blade = el('edge-blade');
    const gain = el('edge-gain', `+${data.xp}`);
    stage.append(ink, blade, gain);
    tl.fromTo(blade, { scaleX: 0, rotation: -36 }, { scaleX: 1.4, duration: 0.22, ease: 'power4.out' }, 0)
      .fromTo(ink, { xPercent: -101 }, { xPercent: 101, duration: 0.45, ease: 'power2.inOut' }, 0.08)
      .fromTo(gain, { scale: 2.2, opacity: 0, rotation: -12 }, { scale: 1, opacity: 1, rotation: -7, duration: 0.2, ease: 'back.out(2)' }, 0.1)
      .to(blade, { opacity: 0, duration: 0.15 }, 0.3)
      .to(gain, { y: -30, opacity: 0, duration: 0.2, ease: 'power2.in' }, 0.5);
  });

/** Two copies of the page, cut along a diagonal, so that the page itself seems to split. */
function pageHalves(): HTMLElement[] {
  const page = document.querySelector('[data-page]');
  if (!page) return [];
  return ['top', 'bottom'].map((side) => {
    const half = el(`edge-half edge-half-${side}`);
    const copy = page.cloneNode(true) as HTMLElement;
    copy.removeAttribute('data-page');
    copy.style.cssText = `position:absolute;left:0;top:${-window.scrollY}px;width:${document.documentElement.clientWidth}px`;
    for (const node of copy.querySelectorAll('[id], [name]')) {
      node.removeAttribute('id');
      node.removeAttribute('name');
    }
    half.inert = true;
    half.append(copy);
    return half;
  });
}

function splash(): HTMLElement[] {
  return [image('edge-splash', 'splash.webp'), el('edge-rays'), el('edge-shade')];
}

function score(data: SceneData): HTMLElement {
  const row = el('edge-score');
  const items: [string, string][] = [
    [data.stat, data.fromLevel < data.toLevel ? `${data.fromLevel} → ${data.toLevel}` : `${data.toLevel}`],
    ['Total level', `${data.totalLevel}`],
  ];
  // A replay gives nothing.
  if (data.xp > 0) items.push(['XP and coins', `+${data.xp}`]);
  for (const [label, value] of items) {
    const item = el('edge-score-item', label);
    item.append(el('edge-score-value', value));
    row.append(item);
  }
  return row;
}

/** The page is cut in two and the halves fall away from the splash. */
export const levelUp: Scene = (stage, data, options) =>
  run(stage, options, 0.75, (tl) => {
    const [picture, rays, shade] = splash() as [HTMLElement, HTMLElement, HTMLElement];
    const words = ['Level', 'up.'].map((word, i) => el(`edge-word edge-word-${i + 1}`, word));
    const title = el('edge-title');
    title.append(...words);
    const copy = el('edge-copy');
    const result = score(data);
    copy.append(title, result);
    const slash = el('edge-slash');
    const halves = pageHalves();
    stage.append(picture, rays, shade, copy, ...halves, slash);
    tl.fromTo(slash, { scaleX: 0, rotation: -24 }, { scaleX: 1, duration: 0.16, ease: 'power4.in' }, 0)
      .fromTo(picture, { scale: 1.25 }, { scale: 1.02, duration: 3.5, ease: 'power3.out' }, 0);
    if (halves.length > 0) {
      tl.to(halves[0]!, { xPercent: -70, yPercent: -75, rotation: -9, duration: 0.65, ease: 'power3.in' }, 0.2)
        .to(halves[1]!, { xPercent: 70, yPercent: 75, rotation: 9, duration: 0.65, ease: 'power3.in' }, 0.2);
    }
    tl.fromTo(words, { x: -120, opacity: 0, scale: 1.5 }, { x: 0, opacity: 1, scale: 1, duration: 0.28, stagger: 0.14, ease: 'back.out(1.6)' }, 0.62)
      .fromTo(result.children, { y: 24, opacity: 0 }, { y: 0, opacity: 1, duration: 0.3, stagger: 0.08 }, 1.05)
      .fromTo(rays, { rotation: -8, opacity: 0.3 }, { rotation: 4, opacity: 1, duration: 3.2, ease: 'none' }, 0.3)
      .to(slash, { opacity: 0.35, duration: 0.8 }, 0.9);
  });

/** Darkness, one cut for each stat, then the lead steps into the light. */
export const awaken: Scene = (stage, data, options) =>
  run(stage, options, 0.8, (tl) => {
    const [picture, rays, shade] = splash() as [HTMLElement, HTMLElement, HTMLElement];
    const dark = el('edge-dark');
    const line = el('edge-line', 'You are no longer a sketch.');
    const strips = STATS.map((stat) => {
      const strip = el('edge-strip');
      strip.append(image('', `panel-${stat.toLowerCase()}.webp`), el('edge-strip-name', stat));
      return strip;
    });
    const row = el('edge-strips');
    row.append(...strips);
    const slash = el('edge-slash');
    const title = el('edge-title edge-title-arc');
    title.append(...['Blue', 'Edge.'].map((word, i) => el(`edge-word edge-word-${i + 1}`, word)));
    const copy = el('edge-copy');
    const result = score(data);
    copy.append(el('edge-kicker', 'Arc 2'), title, result);
    stage.append(picture, rays, shade, copy, dark, row, line, slash);
    tl.fromTo(line, { opacity: 0, letterSpacing: '0.4em' }, { opacity: 1, letterSpacing: '0.04em', duration: 0.9, ease: 'power2.out' }, 0.1)
      .to(line, { opacity: 0, duration: 0.25 }, 1.45)
      .fromTo(slash, { scaleX: 0, rotation: -24 }, { scaleX: 1, duration: 0.18, ease: 'power4.in' }, 1.6);
    strips.forEach((strip, i) => {
      const from = i % 2 === 0 ? -110 : 110;
      tl.fromTo(strip, { yPercent: from, opacity: 0 }, { yPercent: 0, opacity: 1, duration: 0.32, ease: 'power4.out' }, 1.75 + i * 0.36)
        .fromTo(strip.firstElementChild!, { scale: 1.5, filter: 'grayscale(1) brightness(2)' }, { scale: 1.05, filter: 'grayscale(0) brightness(1)', duration: 1.2, ease: 'power2.out' }, 1.75 + i * 0.36);
    });
    tl.to(strips, { yPercent: (i: number) => (i % 2 === 0 ? 120 : -120), duration: 0.5, stagger: 0.05, ease: 'power4.in' }, 3.9)
      .fromTo(slash, { scaleX: 0, opacity: 1, rotation: 24 }, { scaleX: 1, duration: 0.18, ease: 'power4.in', immediateRender: false }, 4.3)
      .to(dark, { opacity: 0, duration: 0.2 }, 4.5)
      .fromTo(picture, { scale: 1.6, x: 60 }, { scale: 1.02, x: 0, duration: 3.5, ease: 'expo.out' }, 4.5)
      .fromTo(rays, { rotation: -14, opacity: 0 }, { rotation: 6, opacity: 1, duration: 3.5, ease: 'power1.out' }, 4.5)
      .fromTo(copy.firstElementChild!, { opacity: 0, x: -30 }, { opacity: 1, x: 0, duration: 0.3 }, 5)
      .fromTo(title.children, { x: -160, opacity: 0, skewX: 30 }, { x: 0, opacity: 1, skewX: 0, duration: 0.35, stagger: 0.16, ease: 'back.out(1.5)' }, 5.1)
      .fromTo(result.children, { y: 24, opacity: 0 }, { y: 0, opacity: 1, duration: 0.3, stagger: 0.1 }, 5.7)
      .to(slash, { opacity: 0.35, duration: 1 }, 5)
      .to(stage, { duration: 0.1 }, 7.9);
  });
