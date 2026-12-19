import type { SceneOptions } from '../arcs/contract';

export interface BossData {
  title: string;
  parts: string[];
  /** The part that breaks now, from 0. */
  part: number;
  /** The parts that are broken after this hit. */
  done: number[];
  xp: number;
}

/** Draws into `stage` and ends with the stage empty, like an arc scene. */
export type BossScene = (stage: HTMLElement, data: BossData, options: SceneOptions) => Promise<void>;

export interface BossPack {
  name: string;
  scenes: {
    /** The lead breaks one part. 3 s. */
    strike: BossScene;
    /** The last part breaks and the boss falls. 9 s. */
    fall: BossScene;
  };
  /** Draws the living boss on the Today screen. `still` means one picture and no motion. Empties the layer when the signal aborts. */
  arena(layer: HTMLElement, state: { done: number[]; total: number; still: boolean }, signal: AbortSignal): void;
}

const files = import.meta.glob<{ default: BossPack }>('./bastion/index.ts');

export async function loadBoss(): Promise<BossPack | null> {
  const load = files['./bastion/index.ts'];
  return load ? (await load()).default : null;
}
