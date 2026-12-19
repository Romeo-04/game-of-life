import { picture, preload } from '../../arcs/fx';

/** The boss has all its own art, so it never loads the art of an arc. */
export const bossArt = (name: string) => `${import.meta.env.BASE_URL}boss/${name}.webp`;

export function warm(): void {
  preload(...['hall', 'coat', 'spool', 'spool-broken', 'lead', 'lead-back', 'lead-strike'].map(bossArt));
}

export function lead(className: string, kind: 'back' | 'strike'): { image: HTMLImageElement; dispose(): void } {
  return { image: picture(className, bossArt(`lead-${kind}`)), dispose() {} };
}
