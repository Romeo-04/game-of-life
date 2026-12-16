import { addDays } from './dates';
import { derive } from './derive';
import { STATS, type GameEvent } from './types';

/** The game at the end of the week that starts on this Monday, as text to copy. */
export function weeklyRecap(events: GameEvent[], weekStart: string): string {
  const end = addDays(weekStart, 6);
  const s = derive(events, end);
  const badges = events.flatMap((e) => (e.type === 'badge_earned' && s.awards[e.id] && e.localDate >= weekStart ? [e.badge.name] : []));
  const boss = s.content?.boss;
  return [
    `Week: ${weekStart} to ${end}`,
    `Total level: ${s.totalLevel}`,
    STATS.map((stat) => `${stat}: Lv ${s.levels[stat]} (${s.xp[stat]} XP)`).join(', '),
    `Coins: ${s.coins}`,
    `Streak: ${s.streak.days} ${s.streak.days === 1 ? 'day' : 'days'}`,
    `Badges this week: ${badges.join(', ') || 'none'}`,
    `Boss: ${boss ? `${boss.title}, ${s.bossPartsDone.length} / ${boss.parts.length} parts` : 'none'}`,
  ].join('\n');
}
