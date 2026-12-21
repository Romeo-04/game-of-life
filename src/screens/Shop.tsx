import { useState } from 'react';
import { type RewardDraft, rewardDay } from '../game/actions';
import { dayAndMonth, nextMonthStart } from '../game/dates';
import type { GameState, Reward } from '../game/types';
import { RewardsForm } from './RewardsForm';

interface Props {
  state: GameState;
  rewards: Reward[];
  today: string;
  /** True while the rewards are not the player's own yet: the first own rewards can come on any day. */
  firstRewards: boolean;
  onBuy(reward: Reward): void;
  /** Gives the reason when the rewards were not saved. */
  onSave(drafts: RewardDraft[]): string | null;
}

export function Shop({ state, rewards, today, firstRewards, onBuy, onSave }: Props) {
  const [open, setOpen] = useState(false);
  const canChange = firstRewards || rewardDay(today);
  return (
    <section>
      <header className="screen-head">
        <h1>The loot <span>is real.</span></h1>
        <p>You did the work. Take something back. Prices can change only on the first day of a month.</p>
      </header>
      <div className="shop-tools">
        {canChange && <button type="button" className="finish-small" onClick={() => setOpen(true)}>{firstRewards ? 'Set your rewards' : 'Change rewards'}</button>}
        <p className="group-note">
          {firstRewards ? 'Your first own rewards can come on any day. Then they change on the first day of a month.'
            : canChange ? 'Today is the first day of the month. Rewards can change until midnight.'
            : `Next change: ${dayAndMonth(nextMonthStart(today))}.`}
        </p>
      </div>
      {rewards.length === 0 && <p className="empty">No rewards yet.</p>}
      <ul className="rewards">
        {rewards.map((reward) => {
          const missing = reward.price - state.coins;
          return (
            <li key={reward.id} className="reward" data-locked={missing > 0 || undefined}>
              <p className="reward-price">{reward.price}</p>
              <h2>{reward.name}</h2>
              <p className="reward-note">{missing > 0 ? `${missing} more ${missing === 1 ? 'coin' : 'coins'}` : 'Ready when you are'}</p>
              <button type="button" className="finish" disabled={missing > 0} aria-label={`Buy ${reward.name} for ${reward.price} coins`} onClick={() => onBuy(reward)}>
                <span>Buy</span><span aria-hidden="true">{missing > 0 ? '' : '↗'}</span>
              </button>
            </li>
          );
        })}
      </ul>
      {open && <RewardsForm rewards={rewards} today={today} onSave={onSave} onClose={() => setOpen(false)} />}
    </section>
  );
}
