import { useEffect, useState } from 'react';

export const SCREENS = ['Today', 'Quests', 'Shop', 'Story', 'Settings'] as const;
export type Screen = (typeof SCREENS)[number];
export const hashOf = (screen: Screen) => `#${screen.toLowerCase()}`;
const read = (): Screen => SCREENS.find((s) => hashOf(s) === window.location.hash) ?? 'Today';

export function useScreen(): Screen {
  const [screen, setScreen] = useState(read);
  useEffect(() => {
    const update = () => {
      setScreen(read());
      window.scrollTo(0, 0);
    };
    window.addEventListener('hashchange', update);
    return () => window.removeEventListener('hashchange', update);
  }, []);
  return screen;
}
