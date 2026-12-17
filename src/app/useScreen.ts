import { useEffect, useRef, useState } from 'react';

export const SCREENS = ['Today', 'Quests', 'Shop', 'Story', 'Settings'] as const;
export type Screen = (typeof SCREENS)[number];
export const hashOf = (screen: Screen) => `#${screen.toLowerCase()}`;
const read = (): Screen => SCREENS.find((s) => hashOf(s) === window.location.hash) ?? 'Today';

/** `turn` covers the page, calls the function that it gets, then shows the page again. */
export function useScreen(turn: (swap: () => void) => void): Screen {
  const [screen, setScreen] = useState(read);
  const latest = useRef(turn);
  useEffect(() => { latest.current = turn; });
  useEffect(() => {
    const update = () => latest.current(() => {
      setScreen(read());
      window.scrollTo(0, 0);
    });
    window.addEventListener('hashchange', update);
    return () => window.removeEventListener('hashchange', update);
  }, []);
  return screen;
}
