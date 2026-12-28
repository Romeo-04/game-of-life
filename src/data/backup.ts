import { isDate } from '../game/dates';
import { type Badge, type Boss, type Content, type GameEvent, type Quest, type Reward, STATS } from '../game/types';

/** Its message is written for the player. */
export class BackupError extends Error {}

const FORMAT = 'life-rpg-backup';

type Fields = Record<string, unknown>;
type Check = (value: unknown) => boolean;
const text: Check = (v) => typeof v === 'string' && v.length > 0;
const amount: Check = (v) => Number.isInteger(v) && (v as number) >= 0;
const date: Check = (v) => typeof v === 'string' && isDate(v);
const time: Check = (v) => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}T[\d:.]+Z$/.test(v) && !Number.isNaN(Date.parse(v));
const oneOf = (...values: readonly string[]): Check => (v) => values.includes(v as string);
const list = (item: Check): Check => (v) => Array.isArray(v) && v.every(item);
const shape = <T>(checks: Record<keyof T & string, Check>): Check => (v) =>
  typeof v === 'object' && v !== null && Object.entries<Check>(checks).every(([key, ok]) => ok((v as Fields)[key]));
const uniqueIds = (item: Check): Check => (v) => list(item)(v) && new Set((v as { id: string }[]).map((x) => x.id)).size === (v as unknown[]).length;

const stat = oneOf(...STATS);
const quest = shape<Quest>({
  id: text, title: text, stat, xp: amount, cadence: oneOf('daily', 'weekly', 'milestone'),
  steps: (v) => v === undefined || (list(text)(v) && (v as []).length > 0),
});
const boss = shape<Boss>({ id: text, title: text, stat, xp: amount, parts: (v) => list(text)(v) && (v as []).length > 0 });
const reward = shape<Reward>({ id: text, name: text, price: amount });
const badge = shape<Badge>({ id: text, name: text, stat });
const content = shape<Content>({
  playerName: text,
  quests: uniqueIds(quest),
  boss: (v) => v === null || boss(v),
  rewards: uniqueIds(reward),
  badges: uniqueIds(badge),
});

const payloads: Record<GameEvent['type'], Check> = {
  quest_done: shape<{ quest: Quest; late?: true }>({ quest, late: (v) => v === undefined || v === true }),
  step_done: shape<{ quest: Quest; step: number }>({ quest, step: amount }),
  boss_part_done: shape<{ boss: Boss; part: number }>({ boss, part: amount }),
  reward_bought: shape<{ reward: Reward }>({ reward }),
  rest_day: () => true,
  badge_earned: shape<{ badge: Badge }>({ badge }),
  day_planned: shape<{ questIds: string[] }>({ questIds: list(text) }),
  content_set: shape<{ content: Content }>({ content }),
  quest_set: shape<{ quest: Quest }>({ quest }),
  quest_removed: shape<{ questId: string }>({ questId: text }),
  quest_first: shape<{ questId: string }>({ questId: text }),
  boss_set: shape<{ boss: Boss }>({ boss }),
  badges_set: shape<{ badges: Badge[] }>({ badges: uniqueIds(badge) }),
  rewards_set: shape<{ rewards: Reward[] }>({ rewards: uniqueIds(reward) }),
  player_named: shape<{ name: string }>({ name: text }),
  voided: shape<{ targetId: string }>({ targetId: text }),
};
const base = shape<{ id: string; occurredAt: string; localDate: string }>({ id: text, occurredAt: time, localDate: date });
const event: Check = (v) => {
  if (!base(v)) return false;
  const { type } = v as { type: string };
  return Object.hasOwn(payloads, type) && payloads[type as GameEvent['type']](v);
};

function parse(json: string): unknown {
  try {
    return JSON.parse(json);
  } catch {
    return null;
  }
}

export function exportBackup(events: GameEvent[]): string {
  return JSON.stringify({ format: FORMAT, version: 1, events }, null, 1);
}

export function readBackup(json: string): GameEvent[] {
  const file = parse(json);
  if (!shape<{ format: string; version: number; events: GameEvent[] }>({ format: oneOf(FORMAT), version: (v) => v === 1, events: list(event) })(file)) {
    throw new BackupError('This file is not a complete Life RPG backup. Nothing was changed.');
  }
  return (file as { events: GameEvent[] }).events;
}

export function readContent(json: string): Content {
  const file = parse(json);
  if (!content(file)) throw new BackupError('This file is not valid game content. Nothing was changed.');
  return file as Content;
}
