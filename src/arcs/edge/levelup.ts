import type { Scene } from '../contract';
import { boxAround, onFrame, pageParts, paper, preload, random, shader } from '../fx';
import { mix, out, phase } from '../kit';
import { el, run } from '../run';
import { asset, SCENE } from './blaze';
import { flames, gleam, slice, sparks, type Cut } from './cuts';
import { score, severed } from './parts';

const BODY = `${SCENE}
void main() { gl_FragColor = vec4(stagePicture(screen()), 1.0); }`;

/** When each cut comes. The rhythm gets faster. */
const BEATS = [0.15, 0.29, 0.39, 0.46, 0.52, 0.57];
const FALL = 0.86;
const NUMBER = 1.98;

/** Stillness, six cuts, one beat of nothing. Then the page knows that it is cut. */
export const levelUp: Scene = (stage, data, options) =>
  run(stage, options, 0.92, (tl) => {
    preload(asset('splash'));
    const root = el('edge-scene');
    stage.append(root);
    const { clientWidth: w, clientHeight: h } = root;
    const phone = w < 700;
    const picture = shader(root, BODY, [asset('splash')], 'edge-fill', phone ? 0.85 : 1);
    const copy = el('edge-copy edge-copy-number');
    const number = el('edge-number');
    const next = el('edge-digit edge-digit-new', String(data.toLevel));
    const old = severed('edge-digit', String(data.fromLevel));
    number.append(next, ...old);
    const result = score(data);
    copy.append(el('edge-kicker', `${data.stat} / Level up`), number, result);
    root.append(copy);

    const cuts: Cut[] = ([[0.5, 0.5, -0.42], [0.42, 0.42, 0.3], [0.7, 0.55, -1.12], [0.28, 0.6, -0.95], [0.55, 0.76, 0.12], [0.6, 0.24, -0.16]] as const)
      .slice(0, phone ? 4 : 5).map(([x, y, a]) => ({ x: x * w, y: y * h, a: phone ? a * 1.15 : a }));
    const beats = BEATS.slice(0, cuts.length);
    const long = Math.hypot(w, h) * 1.15;
    const r = random(12);
    const parts = slice(w, h, cuts).filter((piece) => piece.points.length > 2).slice(0, phone ? 10 : 14);
    // A piece moves with its clip, so it only ever shows the part of the screen inside its corners.
    const copies = pageParts('edge-piece', parts.map((piece) => boxAround(piece.points)));
    const pieces = parts.map((piece, i) => {
      const node = copies[i]!;
      node.style.clipPath = piece.clip;
      node.style.transformOrigin = `${piece.x}px ${piece.y}px`;
      const shade = el('edge-piece-shade');
      node.append(shade);
      root.append(node);
      return { ...piece, node, shade, z: r(250, 1000), spin: r(-70, 70), tilt: r(-60, 60), wait: r(0, 0.14) };
    });
    const sheet = paper(root, 'edge-fill', 1.25);
    const clock = { time: 0 };
    tl.to(clock, { time: 3.5, duration: 3.5, ease: 'none' })
      .fromTo(copy.firstElementChild!, { opacity: 0, x: -40 }, { opacity: 1, x: 0, duration: 0.25, ease: 'power4.out' }, 1.45)
      .fromTo(number, { scale: 1.7, opacity: 0 }, { scale: 1, opacity: 1, duration: 0.2, ease: 'power4.in' }, 1.5)
      .to(old[0]!, { x: 34, y: -18, duration: 0.1, ease: 'power4.out' }, NUMBER + 0.09)
      .to(old[0]!, { x: 330, y: 300, rotation: 38, opacity: 0, duration: 0.5, ease: 'power2.in' }, NUMBER + 0.19)
      .to(old[1]!, { x: -120, y: 260, rotation: -16, opacity: 0, duration: 0.45, ease: 'power2.in' }, NUMBER + 0.21)
      .fromTo(next, { opacity: 0, scale: 0.7 }, { opacity: 1, scale: 1, duration: 0.3, ease: 'back.out(3)' }, NUMBER + 0.2)
      .fromTo(result.children, { opacity: 0, x: -30 }, { opacity: 1, x: 0, duration: 0.25, stagger: 0.07, ease: 'power4.out' }, 2.5);
    const aim: [number, number] = phone ? [0.5, 0.26] : [0.56, 0.3];
    const draw = (time: number) => {
      picture.draw(time, {
        u_look: aim, u_aim: phone ? [0.5, 0.26] : [0.68, 0.33], u_focus: phone ? [0.4, 0] : [0.5, 0.2],
        u_zoom: mix(2.3, phone ? 1 : 1.1, out(phase(time, FALL, 1.1))) + time * 0.008, u_side: phase(time, 1.1, 0.4), u_phone: phone ? 1 : 0,
        u_flash: Math.exp(-Math.abs(time - FALL - 0.06) * 20) * 0.6 + Math.exp(-Math.abs(time - NUMBER - 0.06) * 26) * 0.3,
      });
      const p = phase(time, FALL, 0.62);
      for (const piece of pieces) {
        let [x, y] = [0, 0];
        cuts.forEach((cut, i) => {
          // A cut moves the paper only a little. Then every part slides along it.
          const far = 5 * out(phase(time, beats[i]! + 0.03, 0.05)) + 150 * phase(time, FALL, 0.3) ** 3;
          x += Math.cos(cut.a) * far * piece.sides[i]!;
          y += Math.sin(cut.a) * far * piece.sides[i]!;
        });
        const go = phase(time, FALL + 0.1 + piece.wait, 0.42) ** 2;
        const away = [piece.x - w / 2, piece.y - h / 2] as const;
        piece.node.style.visibility = p < 1 ? 'visible' : 'hidden';
        piece.node.style.transform = `translate3d(${x + away[0] * go * 1.5}px,${y + away[1] * go * 1.5 + go * 120}px,${go * piece.z}px) rotateX(${go * piece.tilt}deg) rotateY(${go * piece.spin}deg)`;
        piece.shade.style.opacity = String(time < 0.02 ? 0 : 0.62 - 0.35 * phase(time, BEATS[0]!, 0.06));
      }
      if (!sheet) return;
      const { ctx } = sheet;
      ctx.clearRect(0, 0, w, h);
      if (time < 0.15) gleam(ctx, cuts[0]!, long, 0, phase(time, 0.06, 0.09), 0.35, 0.9);
      const held = 1 - phase(time, 0.62, 0.1) * 0.75;
      const fire = phase(time, FALL, 0.14) * (1 - phase(time, FALL + 0.3, 0.45));
      cuts.forEach((cut, i) => {
        const at = beats[i]!;
        const drawn = phase(time, at - 0.03, 0.05);
        if (drawn <= 0 || time > FALL + 0.8) return;
        gleam(ctx, cut, long, 0, drawn, mix(5, 0.9, phase(time, at + 0.02, 0.12)) + fire * 6, held * (1 - phase(time, FALL + 0.35, 0.35)));
        flames(ctx, cut, long, h * 0.5 * fire, time, 30 + i);
        sparks(ctx, cut, long * 0.8, time - at, 50 + i, 16);
        sparks(ctx, cut, long * 0.8, time - FALL - 0.05, 70 + i, 26, 1.5);
      });
      // The old number is cut too.
      const box = number.getBoundingClientRect();
      const mark: Cut = { x: box.left + box.width * 0.42, y: box.top + box.height * 0.5, a: -0.5 };
      const stroke = phase(time, NUMBER, 0.07);
      if (stroke > 0) gleam(ctx, mark, w * (phone ? 1.5 : 0.85), phase(time, NUMBER + 0.08, 0.3), stroke, 4.5, 1 - phase(time, NUMBER + 0.14, 0.3));
      sparks(ctx, mark, box.width, time - NUMBER - 0.06, 91, 44, 1.2);
    };
    onFrame(tl, draw);
    draw(0);
    return () => picture.dispose();
  });
