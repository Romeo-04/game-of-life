import type { SceneOptions } from './contract';
import { el, run } from './run';

/** Same numbers every time, so that a scene looks the same when it stops at a point. */
export function random(seed: number): (from?: number, to?: number) => number {
  let a = seed >>> 0;
  return (from = 0, to = 1) => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return from + (((t ^ (t >>> 14)) >>> 0) / 4294967296) * (to - from);
  };
}

/** Calls `draw` with the time of the timeline in seconds on every step, also when it stops at a point. */
export function onFrame(tl: gsap.core.Timeline, draw: (time: number) => void): void {
  const before = tl.eventCallback('onUpdate') as (() => void) | null;
  tl.eventCallback('onUpdate', () => {
    before?.();
    draw(tl.time());
  });
}

export function picture(className: string, url: string): HTMLImageElement {
  const node = el(className, '', 'img') as HTMLImageElement;
  node.src = url;
  node.alt = '';
  node.draggable = false;
  return node;
}

const loaded = new Map<string, HTMLImageElement>();
/** Loads images before a scene needs them. */
export function preload(...urls: string[]): HTMLImageElement[] {
  return urls.map((url) => {
    let img = loaded.get(url);
    if (!img) {
      img = new Image();
      img.src = url;
      loaded.set(url, img);
    }
    return img;
  });
}

/** Ends when these images can be shown, or after `limit` ms. An image that fails does not stop the game. */
export function loadedOr(limit: number, urls: string[]): Promise<unknown> {
  return Promise.race([
    Promise.allSettled(preload(...urls).map((img) => img.decode())),
    new Promise((resolve) => { setTimeout(resolve, limit); }),
  ]);
}

/** A copy of the screen as the player sees it now. It fills its parent and cannot be used. */
export function pageCopy(className = ''): HTMLElement {
  const frame = el(`fx-page ${className}`);
  frame.inert = true;
  const page = document.querySelector('[data-page]');
  if (!page) return frame;
  const copy = page.cloneNode(true) as HTMLElement;
  // The scene around it can have the look of another arc.
  if (copy.dataset.look) frame.dataset.arc = copy.dataset.look;
  copy.removeAttribute('data-page');
  copy.style.cssText = `position:absolute;left:0;top:${-window.scrollY}px;width:${document.documentElement.clientWidth}px`;
  for (const node of copy.querySelectorAll('[id], [name]')) {
    node.removeAttribute('id');
    node.removeAttribute('name');
  }
  for (const canvas of copy.querySelectorAll('canvas')) canvas.remove();
  frame.append(copy);
  return frame;
}

/** A part of the screen in CSS pixels. */
export interface Box { left: number; top: number; right: number; bottom: number }

export function boxAround(points: readonly (readonly [number, number])[]): Box {
  const xs = points.map((p) => p[0]);
  const ys = points.map((p) => p[1]);
  return { left: Math.min(...xs), top: Math.min(...ys), right: Math.max(...xs), bottom: Math.max(...ys) };
}

/**
 * A skipped window still draws its own box and shadow, but not its corner marks, which are content. Their
 * glow reaches about 20 px past the border. This leaves room to spare.
 */
const WINDOW_REACH = 64;

/**
 * Copies of the screen for a scene that shows it in parts, one copy for each box. A copy keeps the size of
 * every window, but skips the content of the windows that lie wholly outside its box, so that many copies
 * cost the browser little more than one.
 */
export function pageParts(className: string, boxes: Box[]): HTMLElement[] {
  // Measured before the first copy is in the page, so the page is laid out once for all of them.
  const windows = [...(document.querySelector('[data-page]')?.querySelectorAll<HTMLElement>('.win') ?? [])].map((win) => ({
    rect: win.getBoundingClientRect(),
    height: getComputedStyle(win).height,
    // A copy stands still, so a window that is still opening is not where its copy will be.
    moving: win.getAnimations().length > 0,
  }));
  return boxes.map((box) => {
    const frame = pageCopy(className);
    const copies = frame.querySelectorAll<HTMLElement>('.win');
    windows.forEach(({ rect, height, moving }, i) => {
      const copy = copies[i];
      if (!copy || moving || meets(rect, box, WINDOW_REACH)) return;
      copy.style.height = height;
      copy.style.contentVisibility = 'hidden';
    });
    return frame;
  });
}

const meets = (rect: DOMRect, box: Box, reach: number): boolean =>
  rect.left < box.right + reach && rect.right > box.left - reach && rect.top < box.bottom + reach && rect.bottom > box.top - reach;

export interface Shard {
  /** Corners in percent of the stage. */
  points: [number, number][];
  /** Centre in percent. */
  x: number;
  y: number;
  clip: string;
  /** 0 for the pieces at the point of impact, 1 for the outer pieces. */
  ring: number;
}

/** Pieces of a broken pane around the point of impact (percent). Together they fill the stage. */
export function shards(seed: number, x = 50, y = 50, spokes = 9, rings = 3): Shard[] {
  const r = random(seed);
  const angles = Array.from({ length: spokes }, (_, i) => ((i + r(-0.3, 0.3)) / spokes) * Math.PI * 2);
  const radii = Array.from({ length: rings + 1 }, (_, i) => (i === rings ? 240 : 9 * 2.3 ** i));
  const grid = radii.map((radius, ring) => angles.map((a): [number, number] => {
    const far = ring === rings ? radius : radius * r(0.75, 1.3);
    return [x + Math.cos(a) * far, y + Math.sin(a) * far];
  }));
  const out: Shard[] = [];
  const add = (points: [number, number][], ring: number) => {
    const seen = points.map(([px, py]): [number, number] => [Math.min(100, Math.max(0, px)), Math.min(100, Math.max(0, py))]);
    const cx = seen.reduce((s, p) => s + p[0], 0) / seen.length;
    const cy = seen.reduce((s, p) => s + p[1], 0) / seen.length;
    out.push({ points, x: cx, y: cy, ring: ring / rings, clip: `polygon(${points.map((p) => `${p[0].toFixed(2)}% ${p[1].toFixed(2)}%`).join(',')})` });
  };
  for (let s = 0; s < spokes; s++) {
    const n = (s + 1) % spokes;
    add([[x, y], grid[0]![s]!, grid[0]![n]!], 0);
    for (let ring = 0; ring < rings; ring++) add([grid[ring]![s]!, grid[ring + 1]![s]!, grid[ring + 1]![n]!, grid[ring]![n]!], ring + 1);
  }
  return out;
}

export interface Paper { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D; width: number; height: number }

/** A 2D canvas that fills `host`. Draw in CSS pixels. Null when the browser has no canvas. */
export function paper(host: HTMLElement, className = 'fx-canvas', ratio = 1.5): Paper | null {
  const canvas = document.createElement('canvas');
  canvas.className = className;
  const ctx = canvas.getContext('2d');
  host.append(canvas);
  if (!ctx) return null;
  const scale = Math.min(window.devicePixelRatio || 1, ratio);
  const width = host.clientWidth || window.innerWidth;
  const height = host.clientHeight || window.innerHeight;
  canvas.width = Math.round(width * scale);
  canvas.height = Math.round(height * scale);
  ctx.scale(scale, scale);
  return { canvas, ctx, width, height };
}

const VERTEX = 'attribute vec2 p; void main() { gl_Position = vec4(p, 0.0, 1.0); }';
const PRELUDE = `
precision highp float;
uniform vec2 u_res;
uniform float u_time;
float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0)), f.x), f.y);
}
float fbm(vec2 p) { float v = 0.0, a = 0.5; for (int i = 0; i < 5; i++) { v += a * noise(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p; a *= 0.5; } return v; }
/* uv is 0..1 with y down. focus is the part of the picture to keep, like object-position 0..1. */
vec2 cover(vec2 uv, vec2 size, vec2 focus) {
  float s = max(u_res.x / size.x, u_res.y / size.y);
  vec2 span = u_res / (size * s);
  return uv * span + (1.0 - span) * focus;
}
vec2 screen() { return vec2(gl_FragCoord.x / u_res.x, 1.0 - gl_FragCoord.y / u_res.y); }
`;

export type Uniforms = Record<string, number | [number, number] | [number, number, number]>;
export interface Shader { canvas: HTMLCanvasElement; draw(time: number, uniforms?: Uniforms): void; dispose(): void }

/**
 * One full-screen fragment shader. `body` declares its own uniforms and has `main()`. It can use u_res,
 * u_time, noise(), fbm(), cover(), screen(). Image n is `u_img{n}` with its size in `u_size{n}`.
 * Write premultiplied alpha. It draws again when an image arrives. Does nothing without WebGL.
 */
export function shader(host: HTMLElement, body: string, images: string[] = [], className = 'fx-canvas', ratio = 1): Shader {
  const canvas = document.createElement('canvas');
  canvas.className = className;
  host.append(canvas);
  const gl = canvas.getContext('webgl', { premultipliedAlpha: true, antialias: false, preserveDrawingBuffer: true }) as WebGLRenderingContext | null;
  if (!gl) return { canvas, draw() {}, dispose() {} };
  const scale = Math.min(window.devicePixelRatio || 1, ratio);
  canvas.width = Math.round((host.clientWidth || window.innerWidth) * scale);
  canvas.height = Math.round((host.clientHeight || window.innerHeight) * scale);
  const program = gl.createProgram();
  const names = images.map((_, i) => `uniform sampler2D u_img${i};\nuniform vec2 u_size${i};\n`).join('');
  const parts = ([[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, PRELUDE + names + body]] as const).map(([type, source]) => {
    const part = gl.createShader(type)!;
    gl.shaderSource(part, source);
    gl.compileShader(part);
    gl.attachShader(program, part);
    return part;
  });
  gl.linkProgram(program);
  const places = new Map<string, WebGLUniformLocation | null>();
  const set = (name: string, value: Uniforms[string]) => {
    if (!places.has(name)) places.set(name, gl.getUniformLocation(program, name));
    const place = places.get(name)!;
    if (typeof value === 'number') gl.uniform1f(place, value);
    else if (value.length === 2) gl.uniform2f(place, ...value);
    else gl.uniform3f(place, ...value);
  };
  /** Until the program is linked, a draw only keeps its time. A question about the program before that blocks the page. */
  let ready = false;
  let last: [number, Uniforms] | null = null;
  let gone = false;
  const sizes: [number, number][] = images.map(() => [1, 1]);
  const draw = (time: number, uniforms: Uniforms = {}) => {
    if (gone) return;
    last = [time, uniforms];
    if (!ready) return;
    set('u_res', [canvas.width, canvas.height]);
    set('u_time', time);
    for (const [name, value] of Object.entries(uniforms)) set(name, value);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
  const start = () => {
    if (gone) return;
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      for (const part of parts) if (!gl.getShaderParameter(part, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(part));
    }
    gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(gl.getAttribLocation(program, 'p'));
    gl.vertexAttribPointer(gl.getAttribLocation(program, 'p'), 2, gl.FLOAT, false, 0, 0);
    gl.viewport(0, 0, canvas.width, canvas.height);
    sizes.forEach((size, i) => {
      gl.uniform1i(gl.getUniformLocation(program, `u_img${i}`), i);
      set(`u_size${i}`, size);
    });
    ready = true;
    if (last) draw(...last);
  };
  // With this extension the browser compiles away from the page, and the scene keeps moving meanwhile.
  const parallel = gl.getExtension('KHR_parallel_shader_compile') as { COMPLETION_STATUS_KHR: number } | null;
  if (parallel) {
    const wait = () => {
      if (gone) return;
      if (gl.getProgramParameter(program, parallel.COMPLETION_STATUS_KHR)) start();
      else requestAnimationFrame(wait);
    };
    wait();
  } else {
    start();
  }
  images.forEach((url, i) => {
    const texture = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0 + i);
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
    // The browser decodes the file into a bitmap away from the page, so the upload does not hold it.
    void fetch(url).then((answer) => answer.blob()).then((file) => createImageBitmap(file, { premultiplyAlpha: 'premultiply' })).then((bitmap) => {
      if (gone) return bitmap.close();
      gl.activeTexture(gl.TEXTURE0 + i);
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, bitmap);
      sizes[i] = [bitmap.width, bitmap.height];
      bitmap.close();
      for (const wrap of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, wrap, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      if (!ready) return;
      set(`u_size${i}`, sizes[i]);
      if (last) draw(...last);
    }).catch(() => {});
  });
  return {
    canvas,
    draw,
    dispose() {
      gone = true;
      gl.getExtension('WEBGL_lose_context')?.loseContext();
    },
  };
}

/** Calls `draw` for every frame while the layer can be seen. `step` is in seconds. Ends with the signal. */
export function live(layer: HTMLElement, signal: AbortSignal, draw: (time: number, step: number) => void, fps = 60): void {
  let frame = 0;
  let last = 0;
  let time = 0;
  let seen = true;
  const tick = (now: number) => {
    frame = requestAnimationFrame(tick);
    if (!seen || now - last < 1000 / fps - 3) return;
    const step = Math.min((now - last) / 1000, 0.05);
    last = now;
    time += step;
    draw(time, step);
  };
  const watch = new IntersectionObserver(([entry]) => { seen = entry!.isIntersecting; });
  watch.observe(layer);
  signal.addEventListener('abort', () => {
    cancelAnimationFrame(frame);
    watch.disconnect();
  });
  frame = requestAnimationFrame(tick);
}

/** True at the widths where src/styles.css moves .scene-lead to its phone place, at the right and higher up. */
export const phoneLayout = (): boolean => window.matchMedia('(max-width: 760px)').matches;

/** How far .scene-art in src/styles.css reaches past each side of the screen, in pixels. */
const BLEED = 20;

/**
 * Where the scene picture lies in an ambient layer that fills the screen, for a shader: the corner and
 * the size of its box in 0..1 of the layer, and the part of the picture it keeps, like object-position.
 */
export function sceneBox(layer: HTMLElement): { u_from: [number, number]; u_box: [number, number]; u_spot: [number, number] } {
  const w = layer.clientWidth || window.innerWidth;
  const h = layer.clientHeight || window.innerHeight;
  const [x, y] = (layer.parentElement?.style.getPropertyValue('--focus-hero') || '50% 0%').split(' ').map((v) => parseFloat(v) / 100);
  return { u_from: [-BLEED / w, -BLEED / h], u_box: [1 + (2 * BLEED) / w, 1 + (2 * BLEED) / h], u_spot: [x ?? 0.5, y ?? 0] };
}

/** Puts the place of the mouse on .scene as --lean-x and --lean-y, for the parts of a scene that move against it. */
export function lean(layer: HTMLElement, signal: AbortSignal): void {
  const hero = layer.parentElement;
  if (!hero) return;
  // The scene lies behind the windows and gets no pointer of its own, so it listens to the whole window.
  window.addEventListener('pointermove', (e) => {
    if (e.pointerType === 'touch') return;
    const r = hero.getBoundingClientRect();
    hero.style.setProperty('--lean-x', `${((e.clientX - r.left) / r.width - 0.5) * 10}px`);
    hero.style.setProperty('--lean-y', `${((e.clientY - r.top) / r.height - 0.5) * 7}px`);
  }, { signal, passive: true });
  signal.addEventListener('abort', () => {
    hero.style.removeProperty('--lean-x');
    hero.style.removeProperty('--lean-y');
  });
}

/** A place where the pointer was. `seed` is different for each one. */
export interface Mark { x: number; y: number; dx: number; dy: number; age: number; seed: number }

/**
 * Draws behind the pointer. `marks` are the last places, the oldest first, for `life` seconds. `taps`
 * live for one second. It draws only while something can be seen.
 */
export function follow(layer: HTMLElement, signal: AbortSignal, life: number, draw: (ctx: CanvasRenderingContext2D, marks: Mark[], taps: Mark[]) => void): void {
  let sheet: Paper | null = null;
  let marks: Mark[] = [];
  let taps: Mark[] = [];
  let frame = 0;
  let last = 0;
  let seed = 1;
  let before: { x: number; y: number } | null = null;
  const clear = () => { sheet?.canvas.remove(); sheet = null; };
  const tick = (now: number) => {
    const step = Math.min((now - last) / 1000, 0.05);
    last = now;
    for (const mark of [...marks, ...taps]) mark.age += step;
    marks = marks.filter((m) => m.age < life);
    taps = taps.filter((m) => m.age < 1);
    if (!sheet) return;
    sheet.ctx.clearRect(0, 0, sheet.width, sheet.height);
    if (marks.length + taps.length === 0) { frame = 0; before = null; return clear(); }
    sheet.ctx.save();
    draw(sheet.ctx, marks, taps);
    sheet.ctx.restore();
    frame = requestAnimationFrame(tick);
  };
  const add = (e: PointerEvent, list: Mark[]) => {
    list.push({ x: e.clientX, y: e.clientY, dx: e.clientX - (before?.x ?? e.clientX), dy: e.clientY - (before?.y ?? e.clientY), age: 0, seed: (seed += 1) });
    before = { x: e.clientX, y: e.clientY };
    if (frame) return;
    sheet = paper(layer, 'fx-canvas', 1.25);
    last = performance.now();
    frame = requestAnimationFrame(tick);
  };
  window.addEventListener('pointermove', (e) => add(e, marks), { signal, passive: true });
  window.addEventListener('pointerdown', (e) => add(e, taps), { signal, passive: true });
  window.addEventListener('resize', clear, { signal });
  signal.addEventListener('abort', () => { cancelAnimationFrame(frame); clear(); });
}

/**
 * Plays a page turn. `build` draws the cover and returns a function of the time. `at` is the moment in
 * seconds when the new screen can come in. The new screen comes also when the turn is skipped.
 */
export function pageTurn(stage: HTMLElement, swap: () => void, options: SceneOptions, at: number, build: () => { draw(time: number): void; free?(): void }, length = 0.7): Promise<void> {
  let done = false;
  const once = () => { if (!done) { done = true; swap(); } };
  return run(stage, options, at / length, (tl) => {
    const { draw, free } = build();
    const clock = { time: 0 };
    tl.to(clock, { time: length, duration: length, ease: 'none' });
    onFrame(tl, (time) => { draw(time); if (time >= at) once(); });
    draw(0);
    if (at === 0) once();
    return free;
  }).then(once);
}
