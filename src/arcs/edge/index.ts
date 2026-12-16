import { type ArcPack, art } from '../contract';
import { ambient } from './ambient';
import { awaken, levelUp, questClear } from './scenes';
import './theme.css';

const pack: ArcPack = {
  id: 'edge',
  name: 'Blue Edge',
  tagline: ['The work', 'becomes', 'the weapon.'],
  art: {
    hero: art('edge/hero.webp'),
    splash: art('edge/splash.webp'),
    panels: {
      INT: art('edge/panel-int.webp'),
      STR: art('edge/panel-str.webp'),
      CHA: art('edge/panel-cha.webp'),
      WIS: art('edge/panel-wis.webp'),
    },
  },
  focus: { hero: '72% 0%', splash: '30% 20%' },
  scenes: { questClear, levelUp, awaken },
  ambient,
};
export default pack;
