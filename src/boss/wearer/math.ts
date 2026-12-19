export interface Point { x: number; y: number }

export const clamp = (value: number) => Math.max(0, Math.min(1, value));
export const progress = (time: number, start: number, duration: number) => clamp((time - start) / duration);
export const mix = (from: number, to: number, amount: number) => from + (to - from) * amount;
export const out = (value: number) => 1 - (1 - clamp(value)) ** 4;
export const smooth = (value: number) => clamp(value) ** 2 * (3 - 2 * clamp(value));
export const point = (a: Point, b: Point, amount: number): Point => ({ x: mix(a.x, b.x, amount), y: mix(a.y, b.y, amount) });

export function curve(a: Point, control: Point, b: Point, amount: number): Point {
  return point(point(a, control, amount), point(control, b, amount), amount);
}

export function pose(node: HTMLElement, x = 0, y = 0, rotation = 0, scaleX = 1, scaleY = scaleX): void {
  node.style.transform = `translate3d(${x}px,${y}px,0) rotate(${rotation}deg) scale(${scaleX},${scaleY})`;
}

export function alpha(node: HTMLElement, value: number): void {
  node.style.opacity = String(clamp(value));
}
