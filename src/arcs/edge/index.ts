import type { ArcPack } from '../contract';
import { ambient } from './ambient';
import { awaken } from './awaken';
import { asset } from './blaze';
import { questClear } from './clear';
import { levelUp } from './levelup';
import { trail } from './trail';
import { turn } from './turn';
import './theme.css';

const pack: ArcPack = {
  id: 'edge',
  name: 'Blue Edge',
  tagline: ['The work', 'becomes', 'the weapon.'],
  art: {
    hero: asset('hero'),
    splash: asset('splash'),
    panels: { INT: asset('panel-int'), STR: asset('panel-str'), CHA: asset('panel-cha'), WIS: asset('panel-wis') },
    more: [asset('lead')],
  },
  focus: { hero: '72% 0%', splash: '30% 20%' },
  scenes: { questClear, levelUp, awaken },
  ambient,
  trail,
  turn,
};
export default pack;
