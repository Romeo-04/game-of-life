# Boss design candidates

Three original alternatives for Plan 3, Task 2, Step 1. These are intact concept images only; the player chooses one later. The existing lead character sheet and app are unchanged.

Each finished project part removes one of the five listed pieces. Left and right below always mean the viewer's left and right.

## Burden Bastion

Image: [boss-1.webp](boss-1.webp)  
Chosen by the owner on 2026-12-19.  
Exact prompt: [boss-1.md](../prompts/boss-1.md)

A low stone carrier bears five enormous slabs, turning the weight of an unfinished project into a visible burden. Completing each part removes a slab until the project can no longer loom over the player.

Break order:

1. Low outer-left back slab.
2. Low outer-right back slab.
3. Tall inner-left back slab.
4. Tall inner-right back slab.
5. Largest central back slab.

Final fall: the central slab breaks through its mounting neck, the four supporting legs fold, and the carrier sinks flat into an inert heap of stone.

Silhouette: broad, grounded quadruped with a five-slab fan.

## Deferred Engine

Image: [boss-2.webp](boss-2.webp)  
Exact prompt: [boss-2.md](../prompts/boss-2.md)

Five heavy flywheel drums turn around a single spindle, embodying a big project that consumes effort without reaching completion. Finishing each part breaks one wheel and strips away the machinery of endless preparation.

Break order:

1. Smallest, topmost flywheel drum.
2. Second flywheel drum from the top.
3. Middle flywheel drum.
4. Fourth flywheel drum from the top.
5. Widest, bottommost flywheel drum.

Final fall: the last drum breaks, the exposed axle buckles above the feet, and the remaining spindle topples sideways.

Silhouette: tall stepped machine on two short splayed feet.

## Folded Eclipse

Image: [boss-3.webp](boss-3.webp)  
Exact prompt: [boss-3.md](../prompts/boss-3.md)

Five hollow shells protect a small suspended core, representing a project kept safe inside planning instead of released into the world. Completing each part opens that enclosure until there is nothing left to hide behind.

Break order:

1. Upper-left shell lobe.
2. Lower-left shell lobe.
3. Upper-right shell lobe.
4. Lower-right shell lobe.
5. Tall top shell lobe.

Final fall: the final shell breaks from its stalk, the core loses its suspension, and it drops to the floor, empty and inert.

Silhouette: airy, vertically stretched shell organism with five separated lobes.

## Generation record

- Image generation succeeded once per design; no retries or subsequent image edits.
- The supplied lead character sheet was the style reference.
- Requested and generated format: portrait PNG, 1024 x 1536. Saved here as WebP (about 170 KB each), converted after the run.
- Five large target pieces are visible in each generated image.
- No app integration, damage-state assets, animation, game-rule changes, commits, pushes or installations were performed.
- The run used 58,134 tokens on the owner's ChatGPT login. The account cost was not reported.

## In the game (2026-12-19)

The Burden Bastion replaces the Unfinished Wearer. The code is in `src/boss/bastion/`.

- `public/boss/bastion-body.webp`: the carrier with five empty necks. Prompt: [bastion-body.md](../prompts/bastion-body.md).
- `public/boss/bastion-slab.webp`: one whole slab, used on all five necks at three sizes. Prompt: [bastion-slab.md](../prompts/bastion-slab.md).
- A broken slab is the whole slab cut into three pieces in code, so the pieces line up with it.
- One Codex run made both images on a green background, on the owner's ChatGPT login, in a worktree
  without `private/`. It used 76,002 tokens. The workspace allows only a read-only sandbox, so the
  images were copied from the tool's output folder. The green was removed and the images converted to WebP.
- The hall and the three pictures of the lead are the same as before.

