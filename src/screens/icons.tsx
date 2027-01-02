import type { Stat } from '../game/types';

/** One drawn icon set: a 24 px grid, a 2 px stroke and round ends. */
const PATHS = {
  INT: <><path d="M3 5.5c2.5-1 5.5-1 9 1v13c-3.5-2-6.5-2-9-1z" /><path d="M21 5.5c-2.5-1-5.5-1-9 1v13c3.5-2 6.5-2 9-1z" /></>,
  STR: <path d="M6.5 7v10M17.5 7v10M3.5 9.5v5M20.5 9.5v5M6.5 12h11" />,
  CHA: <><path d="M4 4.5h10.5a2 2 0 0 1 2 2V12a2 2 0 0 1-2 2H9l-4 3.5V14H4a2 2 0 0 1-2-2V6.5a2 2 0 0 1 2-2z" /><path d="M19.5 9H20a2 2 0 0 1 2 2v4.5a2 2 0 0 1-2 2v2.5l-3-2.5h-3.5" /></>,
  WIS: <><path d="M2 12s3.6-6.5 10-6.5S22 12 22 12s-3.6 6.5-10 6.5S2 12 2 12z" /><circle cx="12" cy="12" r="3" /></>,
  coin: <><circle cx="12" cy="12" r="9" /><path d="M12 7.5l3.5 4.5-3.5 4.5L8.5 12z" /></>,
  flame: <path d="M12 3c.6 3.2 2.8 4.6 4.4 6.6A7 7 0 1 1 6 12.4c0-2 1-3.6 2.4-4.8-.1 2 .8 3.4 2.2 4 0-3.2.2-6 1.4-8.6z" />,
  sword: <><path d="M21 3l-1.5 5.5L9 19l-4-4L15.5 4.5z" /><path d="M4 14l6 6M3 21l3-3" /></>,
  check: <path d="M4.5 12.5l5 5L19.5 7" />,
  bolt: <path d="M13 2L4.5 13.5H11L10 22l8.5-11.5H12z" />,
  crown: <path d="M3 8l4.5 4L12 5l4.5 7L21 8l-2 10H5z" />,
  arrow: <path d="M5 12h14M13 6l6 6-6 6" />,
  today: <><circle cx="12" cy="12" r="4" /><path d="M12 2.5V5M12 19v2.5M2.5 12H5M19 12h2.5M5.3 5.3l1.8 1.8M16.9 16.9l1.8 1.8M5.3 18.7l1.8-1.8M16.9 7.1l1.8-1.8" /></>,
  quests: <><path d="M10 6h10M10 12h10M10 18h10" /><path d="M3.5 6l1.5 1.5L7.5 5M3.5 12l1.5 1.5 2.5-2.5M3.5 18l1.5 1.5 2.5-2.5" /></>,
  shop: <><path d="M5 8h14l-1.2 12.5H6.2z" /><path d="M9 10V6.5a3 3 0 0 1 6 0V10" /></>,
  story: <path d="M6 21V3.5h12l-3 4.5 3 4.5H6" />,
  settings: <><path d="M4 7h9M17 7h3M4 17h3M11 17h9" /><circle cx="15" cy="7" r="2" /><circle cx="9" cy="17" r="2" /></>,
  close: <path d="M6 6l12 12M18 6L6 18" />,
  plus: <path d="M12 5v14M5 12h14" />,
  lock: <><rect x="5" y="11" width="14" height="10" rx="1.5" /><path d="M8 11V7.5a4 4 0 0 1 8 0V11" /></>,
  calendar: <><rect x="3.5" y="5" width="17" height="15.5" rx="1.5" /><path d="M3.5 10h17M8 3v4M16 3v4" /></>,
  star: <path d="M12 3l2.7 5.6 6.1.8-4.5 4.2 1.1 6.1L12 16.8l-5.4 2.9 1.1-6.1-4.5-4.2 6.1-.8z" />,
  layers: <><path d="M12 3l9 4.5-9 4.5-9-4.5z" /><path d="M3 12l9 4.5 9-4.5M3 16.5L12 21l9-4.5" /></>,
  medal: <><path d="M8 2.5l2.5 6M16 2.5l-2.5 6" /><circle cx="12" cy="15" r="6" /><circle cx="12" cy="15" r="2" /></>,
  page: <><path d="M5 3.5h14v17H5z" /><path d="M8.5 8h7M8.5 12h7M8.5 16h4" /></>,
  moon: <path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z" />,
  cloud: <path d="M6.5 19a4.5 4.5 0 0 1-.5-8.97A6 6 0 0 1 17.6 8.6 5.2 5.2 0 0 1 17.5 19z" />,
  archive: <><path d="M3.5 4.5h17v4h-17z" /><path d="M5 8.5v11h14v-11M10 12.5h4" /></>,
  user: <><circle cx="12" cy="8" r="4" /><path d="M4 21c.8-4 4-6.5 8-6.5s7.2 2.5 8 6.5" /></>,
  file: <><path d="M6 2.5h8l4.5 4.5v14.5H6z" /><path d="M14 2.5V7h4.5M9 12h6M9 16h6" /></>,
  wave: <path d="M2.5 12c2-5 4-5 6 0s4 5 6 0 4-5 6.5 0" />,
  play: <path d="M7 4.5l12 7.5-12 7.5z" />,
} as const;
export type IconName = keyof typeof PATHS;

export function Icon({ name, className }: { name: IconName | Stat; className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" width="1em" height="1em" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {PATHS[name]}
    </svg>
  );
}

export const NAV_ICONS = { Today: 'today', Quests: 'quests', Shop: 'shop', Story: 'story', Settings: 'settings' } as const;
