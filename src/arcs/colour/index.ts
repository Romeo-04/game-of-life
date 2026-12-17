import type { ArcPack } from '../contract';
import { ambient } from './ambient';
import { awaken, BEFORE } from './awaken';
import { questClear } from './clear';
import { levelUp } from './levelup';
import { asset } from './paint';
import { trail } from './trail';
import { turn } from './turn';
import './theme.css';

const pack: ArcPack = {
  id: 'colour',
  name: 'Full Colour',
  tagline: ['I drew', 'this life.'],
  art: {
    hero: asset('hero'),
    splash: asset('splash'),
    panels: { INT: asset('panel-int'), STR: asset('panel-str'), CHA: asset('panel-cha'), WIS: asset('panel-wis') },
    more: [asset('lead'), ...BEFORE],
  },
  focus: { hero: '82% 0%', splash: '64% 10%' },
  scenes: { questClear, levelUp, awaken },
  ambient,
  trail,
  turn,
};
export default pack;
