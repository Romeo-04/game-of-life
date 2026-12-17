import { existsSync, readFileSync, statSync } from 'node:fs';
import { gsap } from 'gsap';
import { describe, expect, test } from 'vitest';
import { type ArcPack, loadArc, PACK_IDS, picturesOf, type Scene, type SceneData } from './contract';

const TOKENS = ['--page', '--ink', '--muted', '--edge', '--edge-strong', '--on-edge', '--panel-clip', '--font-display', '--font-body'];
const DATA: SceneData = { stat: 'INT', xp: 15, coins: 15, fromLevel: 3, toLevel: 4, totalLevel: 9, title: 'Read 20 pages' };
const MAX_IMAGE = 300 * 1024;

// jsdom has no canvas. The scenes must work without one.
HTMLCanvasElement.prototype.getContext = () => null;

const packs = await Promise.all(PACK_IDS.map(loadArc));

function tokensOf(pack: ArcPack): Record<string, string> {
  const css = readFileSync(`src/arcs/${pack.id}/theme.css`, 'utf8');
  const block = css.match(new RegExp(`\\[data-arc=['"]${pack.id}['"]\\]\\s*\\{([^}]*)\\}`))?.[1] ?? '';
  return Object.fromEntries([...block.matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)].map((m) => [m[1]!, m[2]!.trim()]));
}

function luminance(hex: string): number {
  const channels = /^#([\da-f]{2})([\da-f]{2})([\da-f]{2})$/i.exec(hex);
  if (!channels) throw new Error(`${hex} is not a six-digit hex colour`);
  const [r, g, b] = channels.slice(1).map((c) => {
    const v = Number.parseInt(c, 16) / 255;
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: string, b: string): number {
  const [low, high] = [luminance(a), luminance(b)].toSorted((x, y) => x - y) as [number, number];
  return (high + 0.05) / (low + 0.05);
}

const moving = () => gsap.globalTimeline.getChildren(true, true, true).filter((a) => a.isActive());

describe.each(packs)('arc $id', (pack) => {
  test('all images exist and are 300 KB or less', () => {
    expect(picturesOf(pack).length).toBeGreaterThanOrEqual(6);
    for (const url of picturesOf(pack)) {
      const file = `public/${url.slice(import.meta.env.BASE_URL.length)}`;
      expect(existsSync(file), file).toBe(true);
      expect(statSync(file).size, file).toBeLessThanOrEqual(MAX_IMAGE);
    }
  });

  test('the theme has all tokens and readable text', () => {
    const t = tokensOf(pack);
    expect(Object.keys(t)).toEqual(expect.arrayContaining(TOKENS));
    expect(contrast(t['--ink']!, t['--page']!)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(t['--muted']!, t['--page']!)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(t['--on-edge']!, t['--edge']!)).toBeGreaterThanOrEqual(4.5);
  });

  test('the page turn shows the new screen once, also when it is skipped', async () => {
    for (const reduced of [false, true]) {
      const stage = document.createElement('div');
      const skip = new AbortController();
      let swaps = 0;
      const end = pack.turn!(stage, () => { swaps += 1; }, { signal: skip.signal, reduced });
      skip.abort();
      await end;
      expect(swaps).toBe(1);
      expect(stage.childElementCount).toBe(0);
      expect(moving()).toHaveLength(0);
    }
  });

  describe.each(Object.entries(pack.scenes) as [string, Scene][])('%s', (_, scene) => {
    test('stops when it is skipped and leaves nothing behind', async () => {
      const stage = document.createElement('div');
      const skip = new AbortController();
      const end = scene(stage, DATA, { signal: skip.signal, reduced: false });
      expect(stage.childElementCount).toBeGreaterThan(0);
      skip.abort();
      await end;
      expect(stage.childElementCount).toBe(0);
      expect(moving()).toHaveLength(0);
    });

    test('is a still image with reduced motion', async () => {
      const stage = document.createElement('div');
      const skip = new AbortController();
      const end = scene(stage, DATA, { signal: skip.signal, reduced: true });
      expect(stage.childElementCount).toBeGreaterThan(0);
      expect(moving()).toHaveLength(0);
      skip.abort();
      await end;
      expect(stage.childElementCount).toBe(0);
    });
  });
});

test('First Draft, Blue Edge, Violet Hour and Red Page have a pack', () => {
  expect(PACK_IDS).toEqual(['draft', 'edge', 'violet', 'red']);
});

test('an arc without a pack uses Blue Edge', async () => {
  const missing = (['colour'] as const).filter((id) => !PACK_IDS.includes(id));
  for (const id of missing) expect((await loadArc(id)).id).toBe('edge');
});
