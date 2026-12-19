const KEY = 'life-rpg-seen-arcs';

/** The awakenings that played on this device, as `{player}/{arc}`. */
function read(): string[] {
  try {
    const list: unknown = JSON.parse(localStorage.getItem(KEY) ?? '[]');
    return Array.isArray(list) ? list.filter((item): item is string => typeof item === 'string') : [];
  } catch {
    return [];
  }
}

export function hasSeen(key: string): boolean {
  return read().includes(key);
}

/** With full or blocked storage the awakening can play again after a reload. Nothing else breaks. */
export function markSeen(key: string): void {
  try {
    localStorage.setItem(KEY, JSON.stringify([...new Set([...read(), key])]));
  } catch {
    // Nothing to do: see above.
  }
}
