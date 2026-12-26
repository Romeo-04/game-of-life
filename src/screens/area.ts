/** The height of a scene that starts from a low row, as a quest. */
export const ROW_SCENE = 240;

/**
 * The place for a scene that starts from a button: its panel, cut to the part of the screen between the
 * top bar and the menu at the bottom of a phone, so the copy of the page in the scene never shows a menu.
 * With `height`, a low panel gets the width of its window and that much room around it, inside the window.
 */
export function sceneArea(button: Element, height = 0): DOMRect {
  const panel = (button.closest('[data-panel]') ?? button).getBoundingClientRect();
  const room = height ? (button.closest('.win') ?? button).getBoundingClientRect() : panel;
  const tall = Math.max(panel.height, Math.min(height, room.height));
  const from = Math.max(room.top, Math.min(panel.top + panel.height / 2 - tall / 2, room.bottom - tall));
  const top = document.querySelector('.topbar')?.getBoundingClientRect().bottom ?? 0;
  const menu = document.querySelector('.topbar nav')?.getBoundingClientRect();
  const end = menu && menu.top > top ? menu.top : window.innerHeight;
  const start = Math.max(from, top);
  return new DOMRect(room.left, start, room.width, Math.max(0, Math.min(from + tall, end) - start));
}
