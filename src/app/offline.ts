import { registerSW } from 'virtual:pwa-register';
import { type ArcPack, picturesOf } from '../arcs/contract';

export function workOffline(): void {
  registerSW({ immediate: true });
}

/** Keeps the art of this arc on the device and removes the art of other arcs. */
export async function keepArt(pack: ArcPack): Promise<void> {
  if (!('caches' in window)) return;
  const wanted = new Set(picturesOf(pack).map((path) => new URL(path, location.href).href));
  // The service worker reads the same cache, see vite.config.ts.
  const cache = await caches.open('arc-art');
  for (const { url } of await cache.keys()) if (!wanted.delete(url)) await cache.delete(url);
  await cache.addAll([...wanted]);
}
