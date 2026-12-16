const COUNT = 28;

/** Embers that rise behind the hero, and a small shift of the art with the mouse. */
export function ambient(layer: HTMLElement, signal: AbortSignal): void {
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  const hero = layer.parentElement;
  if (!ctx || !hero) return;
  layer.append(canvas);
  const colour = getComputedStyle(layer).getPropertyValue('--edge');
  const embers = Array.from({ length: COUNT }, (_, i) => ({
    x: ((i * 37) % 101) / 100, y: ((i * 23) % 97) / 100, size: i % 5 === 0 ? 2 : 1, speed: 0.012 + (i % 5) * 0.005,
  }));
  const size = { width: 0, height: 0 };
  const fit = () => {
    const ratio = Math.min(window.devicePixelRatio || 1, 1.5);
    Object.assign(size, { width: layer.clientWidth, height: layer.clientHeight });
    canvas.width = size.width * ratio;
    canvas.height = size.height * ratio;
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  };
  let last = 0;
  let frame = 0;
  const draw = (now: number) => {
    const seconds = last ? Math.min((now - last) / 1000, 0.05) : 0;
    last = now;
    ctx.clearRect(0, 0, size.width, size.height);
    ctx.fillStyle = colour;
    for (const e of embers) {
      e.y = (e.y - seconds * e.speed + 1) % 1;
      ctx.globalAlpha = 0.25 + e.size * 0.2;
      ctx.save();
      ctx.translate(e.x * size.width, e.y * size.height);
      ctx.rotate(-0.65);
      ctx.fillRect(0, 0, e.size, e.size * 3);
      ctx.restore();
    }
    frame = requestAnimationFrame(draw);
  };
  const lean = (e: PointerEvent) => {
    if (e.pointerType === 'touch') return;
    const r = hero.getBoundingClientRect();
    hero.style.setProperty('--lean-x', `${((e.clientX - r.left) / r.width - 0.5) * 10}px`);
    hero.style.setProperty('--lean-y', `${((e.clientY - r.top) / r.height - 0.5) * 7}px`);
  };
  const resize = new ResizeObserver(fit);
  resize.observe(layer);
  hero.addEventListener('pointermove', lean, { signal });
  signal.addEventListener('abort', () => {
    cancelAnimationFrame(frame);
    resize.disconnect();
    hero.style.removeProperty('--lean-x');
    hero.style.removeProperty('--lean-y');
    canvas.remove();
  });
  frame = requestAnimationFrame(draw);
}
