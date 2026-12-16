/** Total XP at which levels 1 to 5 start. Each later level needs 300 more. */
const LEVEL_START = [0, 100, 250, 450, 700];
const LAST_START = 700;
const LATER_STEP = 300;

function startOf(level: number): number {
  return LEVEL_START[level - 1] ?? LAST_START + (level - LEVEL_START.length) * LATER_STEP;
}

export function levelFor(xp: number): number {
  let level = 1;
  while (xp >= startOf(level + 1)) level += 1;
  return level;
}

export function levelProgress(xp: number): { level: number; from: number; to: number } {
  const level = levelFor(xp);
  return { level, from: startOf(level), to: startOf(level + 1) };
}

/** The total level at which each arc starts, lowest first. */
export const ARC_FROM_LEVEL = [
  { id: 'draft', name: 'First Draft', from: 4 },
  { id: 'edge', name: 'Blue Edge', from: 8 },
  { id: 'violet', name: 'Violet Hour', from: 13 },
  { id: 'red', name: 'Red Page', from: 20 },
  { id: 'colour', name: 'Full Colour', from: 30 },
] as const;

export type ArcId = (typeof ARC_FROM_LEVEL)[number]['id'];

export function arcFor(totalLevel: number): ArcId {
  return ARC_FROM_LEVEL.findLast((arc) => totalLevel >= arc.from)?.id ?? 'draft';
}
