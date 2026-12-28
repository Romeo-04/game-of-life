import { addDays, weekStart } from './dates';
import { arcFor, levelFor } from './levels';
import { type BonusPct, type Boss, type Content, type GameEvent, type GameState, type Quest, type Stat, STATS } from './types';

const BADGE_XP = 50;
const REST_XP = 10;
export const PLAN_SIZE = 3;

function bonusForDay(streakDay: number): BonusPct {
  if (streakDay >= 21) return 30;
  if (streakDay >= 14) return 20;
  return streakDay >= 7 ? 10 : 0;
}

/** The XP, and so the coins, for this base amount on a day with this bonus. */
export function withBonus(amount: number, bonusPct: BonusPct): number {
  return Math.floor((amount * (100 + bonusPct)) / 100);
}

/** Two quests with the same key are the same quest done twice. */
function questKey(quest: Quest, date: string): string {
  if (quest.cadence === 'daily') return `${quest.id}@${date}`;
  return quest.cadence === 'weekly' ? `${quest.id}@${weekStart(date)}` : quest.id;
}

function perStat<T>(value: (stat: Stat) => T): Record<Stat, T> {
  return Object.fromEntries(STATS.map((stat) => [stat, value(stat)])) as Record<Stat, T>;
}

function inOrder(a: GameEvent, b: GameEvent): number {
  const [x, y] = [a, b].map((e) => `${e.localDate} ${e.occurredAt} ${e.id}`) as [string, string];
  return x < y ? -1 : Number(x > y);
}

/** Computes the whole game. The same events and date always give the same result. */
export function derive(events: GameEvent[], today: string): GameState {
  const undone = new Set(events.flatMap((e) => (e.type === 'voided' ? [e.targetId] : [])));
  const active = events.filter((e) => !undone.has(e.id) && e.localDate <= today).toSorted(inOrder);
  const restDays = new Set(active.flatMap((e) => (e.type === 'rest_day' ? [e.localDate] : [])));

  const xp = perStat(() => 0);
  const awards: GameState['awards'] = {};
  const questKeys = new Set<string>();
  const restPaid = new Set<string>();
  const badges = new Set<string>();
  const bossParts = new Map<string, Set<number>>();
  const beaten = new Set<string>();
  const steps = new Map<string, Set<number>>();
  /** The chapters that their last step finished. */
  const cleared: Quest[] = [];
  /** Since when each quest waits: the last day it was done before today, or the day it came into the game.
   *  `done` after the date puts a quest that nobody did yet before one that was done on the same day. */
  const waits = new Map<string, string>();
  const streak = { days: 0, last: '', bonusPct: 0 as BonusPct };
  let content: Content | null = null;
  let planned: string[] | null = null;
  let spent = 0;

  /** The bonus for a quest on this date, before the date is counted as active. */
  const bonusOn = (date: string): BonusPct => {
    if (date === streak.last) return streak.bonusPct;
    for (let d = streak.last && addDays(streak.last, 1); d && d < date; d = addDays(d, 1)) {
      if (!restDays.has(d)) return 0;
    }
    return bonusForDay(streak.days + 1);
  };
  const countDay = (date: string) => {
    if (date === streak.last) return;
    streak.bonusPct = bonusOn(date);
    streak.days += 1;
    streak.last = date;
  };
  const award = (event: GameEvent, stat: Stat, amount: number) => {
    xp[stat] += amount;
    awards[event.id] = { xp: amount, stat };
  };
  /** Each boss pays once. A later edit of its parts cannot pay again. */
  const payBoss = (event: GameEvent, boss: Boss) => {
    const parts = bossParts.get(boss.id);
    if (beaten.has(boss.id) || !boss.parts.every((_, i) => parts?.has(i))) return;
    beaten.add(boss.id);
    award(event, boss.stat, withBonus(boss.xp, bonusOn(event.localDate)));
  };

  /** Each chapter pays once, also when a later edit removed its last open steps. */
  const payChapter = (event: GameEvent, quest: Quest) => {
    const done = steps.get(quest.id);
    if (quest.cadence !== 'milestone' || !quest.steps?.length || questKeys.has(quest.id)) return;
    if (!quest.steps.every((_, i) => done?.has(i))) return;
    questKeys.add(quest.id);
    cleared.push(quest);
    award(event, quest.stat, withBonus(quest.xp, bonusOn(event.localDate)));
  };
  const arrive = (quest: Quest, date: string) => {
    if (!waits.has(quest.id)) waits.set(quest.id, date);
  };

  const edit = (change: (old: Content) => Partial<Content>) => {
    if (content) content = { ...content, ...change(content) };
  };

  for (const e of active) {
    switch (e.type) {
      case 'quest_done': {
        const key = questKey(e.quest, e.localDate);
        if (questKeys.has(key)) break;
        questKeys.add(key);
        countDay(e.localDate);
        award(e, e.quest.stat, withBonus(e.quest.xp, streak.bonusPct));
        // What the player logs today does not count yet, so the pick stays the same during the day.
        if (addDays(e.localDate, e.late ? 1 : 0) < today) waits.set(e.quest.id, `${e.localDate} done`);
        break;
      }
      case 'step_done': {
        const done = steps.get(e.quest.id) ?? new Set();
        if (done.has(e.step) || questKeys.has(e.quest.id)) break;
        steps.set(e.quest.id, done.add(e.step));
        countDay(e.localDate);
        payChapter(e, e.quest);
        break;
      }
      case 'boss_part_done': {
        const parts = bossParts.get(e.boss.id) ?? new Set();
        if (parts.has(e.part)) break;
        bossParts.set(e.boss.id, parts.add(e.part));
        countDay(e.localDate);
        payBoss(e, e.boss);
        break;
      }
      case 'rest_day':
        if (restPaid.has(e.localDate)) break;
        restPaid.add(e.localDate);
        award(e, 'WIS', REST_XP);
        break;
      case 'badge_earned':
        if (badges.has(e.badge.id)) break;
        badges.add(e.badge.id);
        award(e, e.badge.stat, BADGE_XP);
        break;
      case 'reward_bought':
        spent += e.reward.price;
        break;
      case 'content_set':
        content = e.content;
        // An edit can remove the last open parts.
        if (content.boss) payBoss(e, content.boss);
        for (const quest of content.quests) {
          arrive(quest, e.localDate);
          payChapter(e, quest);
        }
        break;
      case 'quest_set':
        edit(({ quests }) => {
          const i = quests.findIndex((q) => q.id === e.quest.id);
          return { quests: i < 0 ? [...quests, e.quest] : quests.with(i, e.quest) };
        });
        arrive(e.quest, e.localDate);
        if (content) payChapter(e, e.quest);
        break;
      case 'quest_first':
        edit(({ quests }) => ({ quests: [...quests.filter((q) => q.id === e.questId), ...quests.filter((q) => q.id !== e.questId)] }));
        break;
      case 'quest_removed':
        edit(({ quests }) => ({ quests: quests.filter((q) => q.id !== e.questId) }));
        break;
      case 'boss_set':
        edit(() => ({ boss: e.boss }));
        // A part that was broken on another device can be the last open one.
        if (content) payBoss(e, e.boss);
        break;
      case 'badges_set':
        edit(() => ({ badges: e.badges }));
        break;
      case 'rewards_set':
        edit(() => ({ rewards: e.rewards }));
        break;
      case 'player_named':
        edit(() => ({ playerName: e.name }));
        break;
      case 'day_planned':
        // A choice counts for its own day. The next day the game picks again.
        if (e.localDate === today) planned = e.questIds;
        break;
    }
  }

  const { quests, boss } = (content as Content | null) ?? { quests: [], boss: null };
  const dailyIds = quests.filter((q) => q.cadence === 'daily').map((q) => q.id);
  const since = (id: string) => waits.get(id) ?? '';
  const waitedLongest = new Set(dailyIds.toSorted((a, b) => (since(a) < since(b) ? -1 : Number(since(a) > since(b)))).slice(0, PLAN_SIZE));
  /** A quest can repeat in another way since it was done, so the quest of today decides. */
  const isDone = (quest: Quest, date: string) =>
    date === today || questKeys.has(questKey(quests.find((q) => q.id === quest.id) ?? quest, today));
  const levels = perStat((stat) => levelFor(xp[stat]));
  const totalLevel = STATS.reduce((sum, stat) => sum + levels[stat], 0);
  return {
    content,
    xp,
    levels,
    totalLevel,
    arc: arcFor(totalLevel),
    coins: STATS.reduce((sum, stat) => sum + xp[stat], 0) - spent,
    streak: { days: streak.days, bonusPct: bonusOn(today) },
    done: [...new Set([
      ...active.flatMap((e) => (e.type === 'quest_done' && isDone(e.quest, e.localDate) ? [e.quest.id] : [])),
      ...cleared.flatMap((quest) => (isDone(quest, '') ? [quest.id] : [])),
    ])],
    stepsDone: Object.fromEntries(quests.flatMap((q) => (q.steps ? [[q.id, q.steps.flatMap((_, i) => (steps.get(q.id)?.has(i) ? [i] : []))]] : []))),
    plan: ((planned as string[] | null) ?? dailyIds.filter((id) => waitedLongest.has(id))).filter((id) => dailyIds.includes(id)).slice(0, PLAN_SIZE),
    bossPartsDone: boss ? boss.parts.flatMap((_, i) => (beaten.has(boss.id) || bossParts.get(boss.id)?.has(i) ? [i] : [])) : [],
    badges: [...badges],
    awards,
  };
}
