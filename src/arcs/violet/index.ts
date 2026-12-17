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
  id: 'violet',
  name: 'Violet Hour',
  tagline: ['The dark', 'works for me.'],
  art: {
    hero: asset('hero'),
    splash: asset('splash'),
    panels: { INT: asset('panel-int'), STR: asset('panel-str'), CHA: asset('panel-cha'), WIS: asset('panel-wis') },
    more: [asset('lead'), asset('shadow')],
  },
  focus: { hero: '80% 0%', splash: '62% 20%' },
  scenes: { questClear, levelUp, awaken },
  ambient,
  trail,
  turn,
};
export default pack;
