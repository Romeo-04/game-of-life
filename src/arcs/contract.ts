import type { ArcId } from '../game/levels';
import type { Stat } from '../game/types';

export interface SceneData {
  stat: Stat;
  xp: number;
  coins: number;
  fromLevel: number;
  toLevel: number;
  totalLevel: number;
  title: string;
}

export interface SceneOptions {
  /** Aborted when the player skips. The scene must then clear the stage and end. */
  signal: AbortSignal;
  /** Show one still image and no motion. */
  reduced: boolean;
  /** Stop at this point, 0 to 1, for a screenshot. */
  freezeAt?: number;
}

/** Draws into `stage` and ends with the stage empty. For `questClear` the stage covers the finished panel. */
export type Scene = (stage: HTMLElement, data: SceneData, options: SceneOptions) => Promise<void>;

/**
 * Covers the page, calls `swap` once when nothing of the page can be seen, then shows the new screen.
 * It must call `swap` also when it is skipped. 0.7 s or less. It does not block a tap.
 */
export type Turn = (stage: HTMLElement, swap: () => void, options: SceneOptions) => Promise<void>;

/** The look and the motion of one arc. Its colours and fonts are tokens in `theme.css`. */
export interface ArcPack {
  id: ArcId;
  name: string;
  /** The hero headline, one entry for each line. The last line gets the arc colour. */
  tagline: string[];
  /** `more` has the pictures that only the scenes use. */
  art: { hero: string; splash: string; panels: Record<Stat, string>; more?: string[] };
  /** CSS `object-position` for the phone crop. */
  focus: { hero: string; splash: string };
  scenes: { questClear: Scene; levelUp: Scene; awaken: Scene };
  /** Quiet motion over the scene art. Not called with reduced motion. Ends when the signal aborts; the scene then empties the layer. */
  ambient?: (layer: HTMLElement, signal: AbortSignal) => void;
  /** The change from one screen to another. Not called with reduced motion. */
  turn?: Turn;
  /** Follows the finger or the mouse over the whole page. Not called with reduced motion. */
  trail?: (layer: HTMLElement, signal: AbortSignal) => void;
}

const packs: Partial<Record<ArcId, () => Promise<{ default: ArcPack }>>> = {
  draft: () => import('./draft/index'),
  edge: () => import('./edge/index'),
  violet: () => import('./violet/index'),
  red: () => import('./red/index'),
  colour: () => import('./colour/index'),
};
export const PACK_IDS = Object.keys(packs) as ArcId[];

/** Loads a pack only when it is needed. An arc that has no pack yet uses Blue Edge. */
export async function loadArc(id: ArcId): Promise<ArcPack> {
  const load = packs[id] ?? packs.edge!;
  return (await load()).default;
}

/** All pictures of a pack. */
export const picturesOf = ({ art: { hero, splash, panels, more = [] } }: ArcPack): string[] => [hero, splash, ...Object.values(panels), ...more];

/** The address of a file in `public/arcs/`. */
export const art = (path: string) => `${import.meta.env.BASE_URL}arcs/${path}`;
