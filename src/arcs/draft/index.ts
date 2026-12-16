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
  id: 'draft',
  name: 'First Draft',
  tagline: ['Make a mark.', 'Try again.'],
  art: {
    hero: asset('hero'),
    splash: asset('splash'),
    panels: { INT: asset('panel-int'), STR: asset('panel-str'), CHA: asset('panel-cha'), WIS: asset('panel-wis') },
    more: [asset('lead')],
  },
  focus: { hero: '73% 0%', splash: '58% 0%' },
  scenes: { questClear, levelUp, awaken },
  ambient,
  trail,
  turn,
};

export default pack;
