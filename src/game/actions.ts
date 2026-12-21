import { addDays, isDate } from './dates';
import { type Badge, type Boss, type Cadence, type Content, type GameEvent, type GameState, type Quest, type Reward, STATS } from './types';

export type Result = { ok: true; event: GameEvent } | { ok: false; reason: string };
/** The only place where an action gets the time and a new id, so the rules stay testable. */
export interface Clock { now: string; today: string; newId: () => string }

type Payload = GameEvent extends infer E ? (E extends GameEvent ? Omit<E, 'id' | 'occurredAt' | 'localDate'> : never) : never;

const refuse = (reason: string): Result => ({ ok: false, reason });
const accept = (c: Clock, payload: Payload, localDate = c.today): Result => ({
  ok: true,
  event: { id: c.newId(), occurredAt: c.now, localDate, ...payload } as GameEvent,
});

const canLog = (localDate: string, c: Clock) => localDate === c.today || localDate === addDays(c.today, -1);
const WRONG_DAY = 'You can log for today or yesterday.';

export function finishQuest(s: GameState, quest: Quest, localDate: string, c: Clock): Result {
  if (!canLog(localDate, c)) return refuse(WRONG_DAY);
  if (localDate === c.today && s.done.includes(quest.id)) return refuse('This quest is already done.');
  return accept(c, { type: 'quest_done', quest }, localDate);
}

export function finishBossPart(s: GameState, part: number, localDate: string, c: Clock): Result {
  if (!canLog(localDate, c)) return refuse(WRONG_DAY);
  const boss = s.content?.boss;
  if (!boss) return refuse('There is no boss yet.');
  if (s.bossPartsDone.includes(part)) return refuse('This part is already done.');
  return accept(c, { type: 'boss_part_done', boss, part }, localDate);
}

export function buyReward(s: GameState, reward: Reward, c: Clock): Result {
  const missing = reward.price - s.coins;
  if (missing > 0) return refuse(`You need ${missing} more ${missing === 1 ? 'coin' : 'coins'}.`);
  return accept(c, { type: 'reward_bought', reward });
}

export function claimBadge(s: GameState, badge: Badge, c: Clock): Result {
  if (s.badges.includes(badge.id)) return refuse('You have this badge already.');
  return accept(c, { type: 'badge_earned', badge });
}

export function planDay(_s: GameState, questIds: string[], c: Clock): Result {
  if (questIds.length > 3) return refuse('Choose up to 3 quests.');
  return accept(c, { type: 'day_planned', questIds });
}

export function planRestDay(_s: GameState, localDate: string, c: Clock): Result {
  if (!isDate(localDate) || localDate > addDays(c.today, 366)) return refuse('Plan a rest day for the next 12 months.');
  if (localDate < c.today) return refuse('Plan a rest day for today or later.');
  return accept(c, { type: 'rest_day' }, localDate);
}

const rewardList = (rewards: Reward[]) => rewards.map((r) => `${r.id}|${r.name}|${r.price}`).toSorted().join('\n');
const FIRST_DAY_ONLY = 'Rewards can change only on the first day of a month.';
/** Rewards change on the first day of a month. */
export const rewardDay = (today: string) => today.endsWith('-01');

export function setContent(s: GameState, content: Content, c: Clock): Result {
  const changed = s.content !== null && rewardList(s.content.rewards) !== rewardList(content.rewards);
  if (changed && !rewardDay(c.today)) return refuse(FIRST_DAY_ONLY);
  return accept(c, { type: 'content_set', content });
}

export const NAME_MAX = 24;
const clean = (text: string) => text.trim().replace(/\s+/g, ' ');

function nameProblem(name: string): string | null {
  if (!name) return 'Write a player name.';
  return name.length > NAME_MAX ? `Use at most ${NAME_MAX} characters for the name.` : null;
}

/** The player's own game, with this content to begin with. */
export function startGame(name: string, content: Content, c: Clock): Result {
  const playerName = clean(name);
  const problem = nameProblem(playerName);
  return problem ? refuse(problem) : accept(c, { type: 'content_set', content: { ...content, playerName } });
}

export function namePlayer(s: GameState, text: string, c: Clock): Result {
  if (!s.content) return refuse(NO_GAME);
  const name = clean(text);
  const problem = nameProblem(name);
  return problem ? refuse(problem) : accept(c, { type: 'player_named', name });
}

/** The XP sizes for a quest that the player writes. An imported quest can have another size. */
export const QUEST_XP: Record<Cadence, readonly number[]> = { daily: [10, 15, 20, 25], weekly: [150], milestone: [100, 200, 300] };
export const TITLE_MAX = 60;
const NO_GAME = 'Start a game first.';
const QUEST_GONE = 'This quest was removed.';

/** A draft with no id is a new quest. */
export type QuestDraft = Omit<Quest, 'id'> & { id?: string };

export function saveQuest(s: GameState, draft: QuestDraft, c: Clock): Result {
  if (!s.content) return refuse(NO_GAME);
  const old = s.content.quests.find((q) => q.id === draft.id);
  if (draft.id && !old) return refuse(QUEST_GONE);
  const title = clean(draft.title);
  if (!title) return refuse('Write a name for the quest.');
  if (title.length > TITLE_MAX) return refuse(`Use at most ${TITLE_MAX} characters for the name.`);
  const { stat, xp, cadence } = draft;
  const sameSize = old?.xp === xp && old.cadence === cadence;
  if (!sameSize && !QUEST_XP[cadence].includes(xp)) return refuse('Choose one of the XP sizes.');
  return accept(c, { type: 'quest_set', quest: { id: draft.id ?? c.newId(), title, stat, xp, cadence } });
}

export function removeQuest(s: GameState, questId: string, c: Clock): Result {
  if (!s.content?.quests.some((q) => q.id === questId)) return refuse(QUEST_GONE);
  return accept(c, { type: 'quest_removed', questId });
}

/** The XP sizes for a boss that the player writes. An imported boss can have another size. */
export const BOSS_XP: readonly number[] = [500, 600, 800, 1000];
export const BOSS_TITLE_MAX = 40;
export const PART_MAX = 20;
export const MIN_PARTS = 2;
/** The art of the boss has 5 slabs. An imported boss can have more parts. */
export const maxParts = (boss: Boss | null) => Math.max(5, boss?.parts.length ?? 0);

/** A draft with no id is a new boss. */
export type BossDraft = Omit<Boss, 'id'> & { id?: string };

export function saveBoss(s: GameState, draft: BossDraft, c: Clock): Result {
  if (!s.content) return refuse(NO_GAME);
  const now = s.content.boss;
  const done = s.bossPartsDone;
  const beaten = now !== null && done.length >= now.parts.length;
  if (!draft.id && now && !beaten) return refuse('Defeat the boss you have first.');
  if (draft.id && draft.id !== now?.id) return refuse('This boss was replaced.');
  if (draft.id && beaten) return refuse('This boss is defeated. Choose the next one.');
  const old = draft.id ? now : null;

  const title = clean(draft.title);
  if (!title) return refuse('Write a name for the boss.');
  if (title.length > BOSS_TITLE_MAX) return refuse(`Use at most ${BOSS_TITLE_MAX} characters for the name.`);
  const parts = draft.parts.map(clean).filter(Boolean);
  if (old && done.some((i) => parts[i] !== clean(old.parts[i]!))) return refuse('A broken part cannot change.');
  if (parts.length < MIN_PARTS) return refuse(`Write at least ${MIN_PARTS} parts.`);
  if (parts.length > maxParts(old)) return refuse(`Use at most ${maxParts(old)} parts.`);
  if (old && parts.length <= done.length) return refuse('Leave at least one part to break.');
  if (parts.some((part) => part.length > PART_MAX && !old?.parts.includes(part))) return refuse(`Use at most ${PART_MAX} characters for a part.`);
  if (new Set(parts.map((part) => part.toLowerCase())).size < parts.length) return refuse('Give each part its own name.');
  const { stat, xp } = draft;
  if (xp !== old?.xp && !BOSS_XP.includes(xp)) return refuse('Choose one of the XP sizes.');
  return accept(c, { type: 'boss_set', boss: { id: draft.id ?? c.newId(), title, stat, xp, parts } });
}

export function undo(eventId: string, c: Clock): Result {
  return accept(c, { type: 'voided', targetId: eventId });
}

/** Undoes every event that is not in `keep`. The history stays. */
export function undoAll(events: GameEvent[], keep: GameEvent[], c: Clock): GameEvent[] {
  const skip = new Set(keep.map((e) => e.id));
  for (const e of events) if (e.type === 'voided') skip.add(e.id).add(e.targetId);
  return events.flatMap((e) => {
    const result = undo(e.id, c);
    return skip.has(e.id) || !result.ok ? [] : [result.event];
  });
}

export const REWARD_NAME_MAX = 40;
export const PRICE_MAX = 99_999;
export const MAX_REWARDS = 10;

/** A draft with no id is a new reward. A price that is not a number is `NaN`. */
export type RewardDraft = Omit<Reward, 'id'> & { id?: string };

/**
 * Replaces all rewards in one event. `anyDay` is true while the rewards are not the player's own yet: the
 * first own rewards can come on any day, as with an import.
 */
export function saveRewards(s: GameState, drafts: RewardDraft[], anyDay: boolean, c: Clock): Result {
  if (!s.content) return refuse(NO_GAME);
  if (!anyDay && !rewardDay(c.today)) return refuse(FIRST_DAY_ONLY);
  const rows = drafts.map((d) => ({ ...d, name: clean(d.name) })).filter((d) => d.name || (Number.isFinite(d.price) && d.price !== 0));
  if (rows.some((d) => !d.name)) return refuse('Write a name for each reward.');
  if (rows.some((d) => !Number.isInteger(d.price) || d.price < 1 || d.price > PRICE_MAX)) return refuse(`Give each reward a whole price from 1 to ${PRICE_MAX.toLocaleString('en-US')} coins.`);
  if (rows.some((d) => d.name.length > REWARD_NAME_MAX)) return refuse(`Use at most ${REWARD_NAME_MAX} characters for a reward.`);
  if (new Set(rows.map((d) => d.name.toLowerCase())).size < rows.length) return refuse('Each reward needs its own name.');
  if (rows.length > MAX_REWARDS) return refuse(`Use at most ${MAX_REWARDS} rewards.`);
  const known = new Set(s.content.rewards.map((r) => r.id));
  const rewards = rows.map(({ id, name, price }) => ({ id: id && known.has(id) ? id : c.newId(), name, price }));
  if (rewardList(rewards) === rewardList(s.content.rewards)) return refuse('Nothing changed.');
  return accept(c, { type: 'rewards_set', rewards });
}

export const BADGE_NAME_MAX = 40;
export const MAX_BADGES = 12;

/** A draft with no id is a new badge. */
export type BadgeDraft = Omit<Badge, 'id'> & { id?: string };

const badgeList = (badges: Badge[]) => badges.map((b) => `${b.id}|${b.name}|${b.stat}`).join('\n');

/** Replaces all badges in one event. An earned badge stays as it is, so its XP cannot come twice. */
export function saveBadges(s: GameState, drafts: BadgeDraft[], c: Clock): Result {
  if (!s.content) return refuse(NO_GAME);
  const rows = drafts.map((d) => ({ ...d, name: clean(d.name) })).filter((d) => d.name);
  const earned = s.content.badges.filter((b) => s.badges.includes(b.id));
  if (earned.some((b) => !rows.some((d) => d.id === b.id && d.name === b.name && d.stat === b.stat))) return refuse('An earned badge cannot change.');
  if (rows.some((d) => d.name.length > BADGE_NAME_MAX)) return refuse(`Use at most ${BADGE_NAME_MAX} characters for a badge.`);
  if (rows.some((d) => !STATS.includes(d.stat))) return refuse('Choose a stat for each badge.');
  if (new Set(rows.map((d) => d.name.toLowerCase())).size < rows.length) return refuse('Each badge needs its own name.');
  if (rows.length > MAX_BADGES) return refuse(`Use at most ${MAX_BADGES} badges.`);
  const known = new Set(s.content.badges.map((b) => b.id));
  const badges = rows.map(({ id, name, stat }) => ({ id: id && known.has(id) ? id : c.newId(), name, stat }));
  if (badgeList(badges) === badgeList(s.content.badges)) return refuse('Nothing changed.');
  return accept(c, { type: 'badges_set', badges });
}
