import { useEffect, useState } from 'react';

const KEY = 'life-rpg-still';
const query = () => window.matchMedia('(prefers-reduced-motion: reduce)');

/** True when the device or the player asks for no motion. */
export function useStill(): { still: boolean; chosen: boolean; choose: (on: boolean) => void } {
  const [device, setDevice] = useState(() => query().matches);
  const [chosen, setChosen] = useState(() => localStorage.getItem(KEY) === 'on');
  const still = device || chosen;
  useEffect(() => {
    const media = query();
    const update = () => setDevice(media.matches);
    media.addEventListener('change', update);
    return () => media.removeEventListener('change', update);
  }, []);
  useEffect(() => {
    document.documentElement.toggleAttribute('data-still', still);
  }, [still]);
  const choose = (on: boolean) => {
    localStorage.setItem(KEY, on ? 'on' : 'off');
    setChosen(on);
  };
  return { still, chosen, choose };
}
