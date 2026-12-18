import { STATS } from '../../game/types';
import { art, type Scene } from '../contract';
import { onFrame, pageCopy, paper, picture, preload, random, shader } from '../fx';
import { clamp, mix, out, phase, smooth } from '../kit';
import { el, run } from '../run';
import { asset, PICTURE, place } from './paint';
import { bits, burst, flake, petal } from './petals';
import { score } from './shared';

export const BEFORE = ['draft/panel-str', 'edge/panel-int', 'violet/panel-wis', 'red/panel-cha'].map((name) => art(`${name}.webp`));
const FIRST = 0.9;
const GAP = 0.95;
const LAST = FIRST + GAP * 4;

/* Sheets of cut paper stand one behind the other, each with a door in it. The sky is behind the last. */
const BODY = `${PICTURE}
uniform float u_cam, u_sky;
vec3 tint(float i) {
  if (i < 0.5) return vec3(0.99, 0.93, 0.80);
  if (i < 1.5) return vec3(0.97, 0.74, 0.70);
  if (i < 2.5) return vec3(0.98, 0.84, 0.52);
  if (i < 3.5) return vec3(0.62, 0.81, 0.95);
  return vec3(0.30, 0.55, 0.88);
}
void main() {
  vec2 uv = screen();
  float ratio = u_res.x / u_res.y;
  vec2 p = vec2(uv.x * ratio, uv.y);
  float n = fbm(p * 2.6), f = fbm(p * 9.0 + 4.0);
  vec3 col = painting(uv, n, f);
  if (u_sky > 0.0) {
    /* Open sky with the sun behind him. */
    vec2 c = p - vec2(0.5 * ratio + 0.02, 0.4);
    float ray = noise(vec2(atan(c.y, c.x) * 7.0 + u_time * 0.25, 2.0)), far = length(c);
    vec3 sky = mix(vec3(0.42, 0.75, 0.98), vec3(0.09, 0.36, 0.82), smoothstep(0.0, 0.7, far));
    sky += vec3(1.0, 0.86, 0.5) * (0.55 * exp(-far * 5.0) + 0.3 * smoothstep(0.45, 0.8, ray) * exp(-far * 1.6));
    sky = mix(sky, vec3(1.0, 0.99, 0.96), smoothstep(0.5, 0.56, fbm(p * vec2(2.4, 5.0) + vec2(u_time * 0.12, 3.0)) - 0.25 * (0.62 - uv.y)) * 0.9);
    col = mix(col, sky, u_sky);
  }
  for (int k = 4; k >= 0; k--) {
    float i = float(k);
    float z = ${FIRST.toFixed(2)} + i * ${GAP.toFixed(2)} - u_cam;
    if (z < 0.06) continue;
    vec2 q = (p - vec2(0.5 * ratio, 0.5)) * z;
    q += vec2(sin(i * 2.3 + 0.6), cos(i * 1.7)) * 0.07 * min(z, 1.5);
    float wide = 0.30 + 0.05 * sin(i * 4.0);
    q.y += 0.02;
    float deckle = (noise(q * 26.0 + i * 13.0) - 0.5) * 0.016 + (noise(q * 70.0) - 0.5) * 0.006;
    float door = q.y < 0.0 ? length(q) - wide : max(abs(q.x) - wide, q.y - 0.42);
    door += deckle;
    /* The sheet throws its shadow on what is behind it. */
    float hole = smoothstep(0.004, -0.004, door);
    col *= 1.0 - 0.5 * exp(min(door + 0.02, 0.0) / 0.055) * hole;
    vec3 sheet = tint(i);
    /* Clouds that are cut from lighter paper. */
    float cloud = fbm(q * vec2(2.2, 4.4) + vec2(i * 5.0 + u_time * 0.1, i));
    float edge = cloud - 0.53;
    sheet *= 1.0 - 0.16 * exp(-abs(edge + 0.012) / 0.012);
    sheet = mix(sheet, mix(sheet, vec3(1.0, 0.985, 0.95), 0.72), smoothstep(0.0, 0.01, edge));
    sheet *= 0.94 + 0.1 * grain(uv);
    sheet = mix(sheet, vec3(1.0, 0.82, 0.36), exp(-abs(door - 0.022) / 0.0028) * 0.85);
    sheet *= 1.0 - 0.24 * smoothstep(0.35, 1.5, length(q));
    col = mix(sheet, col, hole);
  }
  gl_FragColor = vec4(mix(col, vec3(1.0, 0.988, 0.94), u_light), 1.0);
}`;

const between = (a: [number, number], b: [number, number], amount: number): [number, number] => [mix(a[0], b[0], amount), mix(a[1], b[1], amount)];

const CRACK = 1.62;
const OPEN = 1.95;
const SKY = 5.05;
const WHITE = 6.35;

/** The old looks are the doors. Behind them is a world of coloured paper, and behind that the sky. */
export const awaken: Scene = (stage, data, options) =>
  run(stage, options, 0.97, (tl) => {
    preload(asset('splash'), asset('lead'), ...BEFORE);
    const root = el('colour-scene');
    stage.append(root);
    const { clientWidth: w, clientHeight: h } = root;
    const phone = w < 700;
    const world = shader(root, BODY, [asset('splash')], 'colour-fill', phone ? 0.75 : 0.8);
    const planes = STATS.map((stat, i) => {
      const plane = el('colour-plane');
      plane.append(picture('', asset(`panel-${stat.toLowerCase()}`)), el('colour-plane-name', stat));
      root.append(plane);
      return { plane, x: (i % 2 ? 1 : -1) * (phone ? 0.16 : 0.5), y: [-0.06, 0.08, -0.1, 0.05][i]!, z: FIRST + GAP * (i + 0.45) };
    });
    const lead = el('colour-lead');
    lead.append(picture('', asset('lead')));
    root.append(lead);
    const air = paper(root, 'colour-fill colour-fx', 1.25);
    const ribbon = el('colour-ribbon');
    ribbon.append(el('colour-line', 'Now in full colour.'));
    const copy = el('colour-copy colour-copy-arc');
    const words = ['Full', 'Colour.'].map((word, i) => el(`colour-word colour-word-${i + 1}`, word));
    const title = el('colour-title');
    title.append(...words);
    const result = score(data);
    copy.append(el('colour-kicker', 'Arc 5'), title, result);
    const page = pageCopy();
    const doors = [0, 1].map((side) => {
      const door = el(`colour-door colour-door-${side ? 'right' : 'left'}`);
      for (const url of BEFORE.slice(side * 2, side * 2 + 2)) {
        const strip = el('colour-strip');
        strip.append(picture('', url));
        door.append(strip);
      }
      return door;
    });
    const theatre = el('colour-theatre');
    theatre.append(...doors);
    const glow = el('colour-crack');
    root.append(ribbon, copy, page, theatre, glow);

    const strips = doors.flatMap((door) => [...door.children]);
    const clock = { time: 0 };
    tl.to(clock, { time: 8, duration: 8, ease: 'none' })
      // The doors of the dark years shut.
      .fromTo(doors, { xPercent: (i: number) => (i ? 101 : -101) }, { xPercent: 0, duration: 0.14, ease: 'power4.in' }, 0)
      .set(page, { visibility: 'hidden' }, 0.15)
      .fromTo(theatre, { x: 0, y: 0 }, { keyframes: { x: [0, -12, 9, -4, 0], y: [0, 10, -7, 3, 0] }, duration: 0.3 }, 0.14)
      .fromTo(strips, { clipPath: 'inset(0% 49.6% 100% 49.6%)' }, { clipPath: 'inset(0% 49.2% 0% 49.2%)', duration: 0.16, stagger: 0.2, ease: 'power3.in' }, 0.3)
      .to(strips, { clipPath: 'inset(0% 7% 0% 7%)', duration: 0.32, stagger: 0.2, ease: 'expo.out' }, 0.46)
      .fromTo(strips.map((s) => s.firstElementChild!), { scale: 1.5 }, { scale: 1.04, duration: 1.4, stagger: 0.2, ease: 'power3.out' }, 0.46)
      .fromTo(glow, { scaleX: 0.15, scaleY: 0, opacity: 1 }, { scaleY: 1, duration: 0.16, ease: 'power4.in' }, CRACK)
      .to(glow, { scaleX: 1, duration: 0.2, ease: 'power2.in' }, CRACK + 0.14)
      .to(glow, { scaleX: 9, opacity: 0, duration: 0.6, ease: 'power2.out' }, OPEN)
      .to(doors, { rotationY: (i: number) => (i ? 112 : -112), duration: 0.95, ease: 'power2.inOut' }, OPEN - 0.02)
      .set(theatre, { visibility: 'hidden' }, OPEN + 0.95)
      .fromTo(ribbon, { clipPath: 'inset(0% 100% 0% 0%)', rotation: 3 }, { clipPath: 'inset(0% 0% 0% 0%)', rotation: -2, duration: 0.5, ease: 'power3.inOut' }, SKY + 0.12)
      .to(ribbon, { clipPath: 'inset(0% 0% 0% 100%)', rotation: -5, duration: 0.36, ease: 'power3.in' }, WHITE - 0.34)
      .fromTo(copy.firstElementChild!, { opacity: 0, x: -30 }, { opacity: 1, x: 0, duration: 0.3 }, WHITE + 0.25)
      .fromTo(words, { clipPath: 'inset(-20% 100% -25% -5%)', x: -50 }, { clipPath: 'inset(-20% -8% -25% -5%)', x: 0, duration: 0.6, stagger: 0.2, ease: 'power3.out' }, WHITE + 0.25)
      .fromTo(words, { backgroundPosition: '100% 0' }, { backgroundPosition: '0% 0', duration: 1.3, ease: 'power2.out' }, WHITE + 0.3)
      // The stats come in with the title, so they stay on screen for most of the last second.
      .fromTo(result.children, { opacity: 0, y: 26 }, { opacity: 1, y: 0, duration: 0.3, stagger: 0.06 }, WHITE + 0.3);

    const r = random(90);
    const deep = LAST + 1.6;
    const flying = Array.from({ length: phone ? 110 : 190 }, (_, i) => ({ x: r(-1.5, 1.5), y: r(-0.9, 0.9), z: r(0.2, deep), size: r(0.008, 0.026), turn: r(0, 6), flip: r(2, 7), gold: i % 3 === 0, kind: i }));
    const birds = Array.from({ length: 22 }, () => ({ x: r(-0.9, 0.9), y: r(-0.5, 0.1), z: r(1.6, deep), speed: r(0.2, 0.5), beat: r(7, 11), size: r(0.03, 0.055) }));
    const silks = Array.from({ length: 5 }, (_, i) => ({ y: [-0.3, 0.32, -0.42, 0.28, 0.34][i]!, z: FIRST + GAP * (i + 0.2), ink: ['#fffaf0', '#e5b23c', '#d9416f', '#fffaf0', '#2a62d6'][i]!, phase: r(0, 6) }));
    const end = bits(71, phone ? 60 : 120, 0.55);
    const where = place(w, 0.43);
    // Through the doors we see his face. When he jumps we see all of him.
    const face: [number, number] = phone ? [0.53, 0.17] : [0.62, 0.22];
    const sky: [number, number] = phone ? [0.66, 0] : [0.5, 0.2];
    const calm: [number, number] = phone ? [0.5, 0.3] : [0.6, 0.34];

    const draw = (time: number) => {
      const fly = phase(time, OPEN - 0.1, SKY - OPEN + 0.1);
      const cam = mix(-0.12, LAST + 0.02, fly * 0.45 + fly ** 2.2 * 0.55);
      const jump = phase(time, SKY - 0.25, 1.5);
      const landed = time >= WHITE;
      if (time > CRACK) {
        world.draw(time, {
          ...where, ...(landed ? {} : { u_look: between(face, calm, smooth(jump * 2)), u_aim: between([0.5, 0.5], calm, smooth(jump)), u_focus: sky }),
          u_cam: landed ? 99 : cam, u_sky: landed ? 0 : 1 - phase(time, SKY - 0.4, 0.4), u_full: landed ? 0 : 1,
          u_roll: landed ? 0 : smooth(jump) * Math.PI * 2, u_zoom: landed ? 1 + 0.22 * (1 - out((time - WHITE) / 1.3)) : mix(1.9, 1.04, smooth(jump)) + Math.sin(jump * Math.PI) * 0.75,
          u_rays: landed ? 1.2 : 0.8, u_light: landed ? Math.exp(-(time - WHITE) * 4.2) : phase(time, WHITE - 0.24, 0.24) ** 2,
        });
      }
      for (const { plane, x, y, z } of planes) {
        const near = z - cam;
        const seen = time > OPEN - 0.1 && near > 0.14 && near < 2.6 && !landed;
        plane.style.visibility = seen ? 'visible' : 'hidden';
        if (!seen) continue;
        const lift = Math.sin(time * 1.7 + z * 3) * 0.02;
        plane.style.opacity = String(clamp((near - 0.14) * 9) * clamp((2.6 - near) * 2));
        plane.style.transform = `translate3d(${(x * h) / near}px,${((y + lift) * h) / near}px,0) scale(${0.5 / near}) rotate(${Math.sign(x) * (3 + (1 / near) * 2)}deg)`;
        plane.style.zIndex = String(Math.round(40 - near * 10));
      }
      // He stands in the last door. When we reach him, he jumps and we follow.
      const near = Math.max(phone ? 0.95 : 0.66, LAST - 0.2 - cam);
      const leap = phase(time, SKY - 0.42, 0.55);
      const there = time > OPEN - 0.1 && near < 3 && leap < 1;
      lead.style.visibility = there ? 'visible' : 'hidden';
      if (there) {
        const crouch = Math.sin(clamp(leap * 3) * Math.PI) * 0.05;
        const y = mix(0.09, -0.05, clamp((near - 0.6) / 1.2)) + crouch - leap ** 2 * 1.6;
        lead.style.opacity = String(clamp((3 - near) * 2.5));
        lead.style.transform = `translate3d(${(0.026 * h) / near}px,${(y * h) / near}px,0) scale(${1 / near}) rotate(${-leap * 14}deg)`;
        lead.style.zIndex = String(Math.round(40 - near * 10));
      }
      if (!air) return;
      const { ctx } = air;
      ctx.clearRect(0, 0, w, h);
      if (time > OPEN - 0.1 && !landed) {
        const roll = smooth(jump) * Math.PI * 2;
        ctx.save();
        ctx.translate(w / 2, h / 2);
        ctx.rotate(roll);
        // After the last sheet the wind is still there.
        const eye = cam + jump * 1.4;
        for (const silk of silks) {
          const near = silk.z - eye;
          if (near < 0.12 || near > 2.4) continue;
          const size = h / near;
          ctx.globalAlpha = clamp((near - 0.12) * 5) * clamp((2.4 - near) * 2) * 0.94;
          for (const [side, shade] of [[0, 1], [1, 0.8]] as const) {
            ctx.fillStyle = silk.ink;
            ctx.beginPath();
            const edge = (t: number, low: number) => (silk.y + Math.sin(t * 5 + silk.phase + time * 2.6) * 0.07 + low * (0.045 + 0.04 * Math.sin(t * 7 - time * 3 + silk.phase)) + side * 0.035) * size;
            for (let i = 0; i <= 24; i++) ctx.lineTo((i / 12 - 1) * 1.7 * size, edge(i / 12, 0));
            for (let i = 24; i >= 0; i--) ctx.lineTo((i / 12 - 1) * 1.7 * size, edge(i / 12, shade));
            ctx.fill();
            ctx.globalAlpha *= 0.45;
          }
        }
        for (const bird of birds) {
          const near = bird.z - eye * 0.92 - (time - OPEN) * 0.06;
          if (near < 0.15) continue;
          const size = (bird.size * h) / near;
          const x = ((bird.x + (time - OPEN) * bird.speed * 0.3) * h) / near;
          const y = ((bird.y - (time - OPEN) * 0.03) * h) / near;
          const wing = Math.sin(time * bird.beat) * 0.75;
          ctx.globalAlpha = clamp((near - 0.15) * 5) * clamp((3 - near) * 1.5);
          for (const side of [-1, 1]) {
            ctx.fillStyle = side > 0 ? '#ffffff' : '#d8e2f0';
            ctx.beginPath();
            ctx.moveTo(x - size * 0.5, y + size * 0.1);
            ctx.lineTo(x + size * 0.15, y - size * wing * 0.9 + side * size * 0.12);
            ctx.lineTo(x + size * 0.2, y + size * 0.06);
            ctx.lineTo(x + size * 0.62, y);
            ctx.fill();
          }
        }
        for (const one of flying) {
          const near = ((one.z - eye) % 2.4 + 2.4) % 2.4 + 0.1;
          if (near > 2.2) continue;
          const x = ((one.x + Math.sin(time + one.turn) * 0.05) * h) / near;
          const y = ((one.y + Math.cos(time * 0.8 + one.turn) * 0.04) * h) / near;
          if (Math.abs(x) > w || Math.abs(y) > w) continue;
          ctx.globalAlpha = clamp((2.2 - near) * 2) * clamp((near - 0.1) * 12);
          const size = (one.size * h) / near;
          if (one.gold) flake(ctx, x, y, size * 0.55, one.turn, one.turn + time * one.flip);
          else petal(ctx, x, y, size, one.turn + time * 0.7, one.turn + time * one.flip * 0.6, one.kind);
        }
        ctx.restore();
        ctx.globalAlpha = 1;
      }
      if (landed) burst(ctx, end, w * (phone ? 0.5 : 0.68), h * (phone ? 0.3 : 0.4), Math.max(w, h) * 0.9, time - WHITE, 2.4, phone ? 0.7 : 1.1);
    };
    onFrame(tl, draw);
    draw(0);
    return () => world.dispose();
  });
