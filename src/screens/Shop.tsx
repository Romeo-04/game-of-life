import type { GameState, Reward } from '../game/types';

interface Props { state: GameState; rewards: Reward[]; onBuy(reward: Reward): void }

export function Shop({ state, rewards, onBuy }: Props) {
  return (
    <section>
      <header className="screen-head">
        <h1>The loot <span>is real.</span></h1>
        <p>You did the work. Take something back. Prices can change only on the first day of a month.</p>
      </header>
      {rewards.length === 0 && <p className="empty">Your content has no rewards yet. Add some to your file and import it in Settings.</p>}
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
    </section>
  );
}
