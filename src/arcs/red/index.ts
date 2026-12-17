import type { ArcPack } from '../contract';
import { ambient } from './ambient';
import { awaken } from './awaken';
import { questClear } from './clear';
import { levelUp } from './levelup';
import { asset } from './shared';
import { trail } from './trail';
import { turn } from './turn';
import './theme.css';

const pack: ArcPack = {
  id: 'red',
  name: 'Red Page',
  tagline: ['No frame', 'can hold me.'],
  art: {
    hero: asset('hero'),
    splash: asset('splash'),
    panels: { INT: asset('panel-int'), STR: asset('panel-str'), CHA: asset('panel-cha'), WIS: asset('panel-wis') },
    more: [asset('lead')],
  },
  focus: { hero: '78% 0%', splash: '62% 25%' },
  scenes: { questClear, levelUp, awaken },
  ambient,
  trail,
  turn,
};
export default pack;
