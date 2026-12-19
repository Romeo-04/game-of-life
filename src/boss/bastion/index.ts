import type { BossPack } from '../contract';
import { arena } from './arena';
import { warm } from './art';
import { fall } from './fall';
import { strike } from './strike';
import './bastion.css';

const pack: BossPack = {
  name: 'The Burden Bastion',
  scenes: { strike, fall },
  arena(layer, state, signal) {
    warm();
    arena(layer, state, signal);
  },
};

export default pack;
