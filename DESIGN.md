# Design

The look of Chapter is a game HUD: system windows that float over the arc's world. The owner chose this
look on 2026-12-25 from three options shown on the real Today screen (option B, "System Window").

Each arc keeps its own colours, fonts and art through the tokens in `src/arcs/{arc}/theme.css`. The layout,
the windows and the button positions are the same in every arc, so the player never relearns the game.

## Mood

The player is the lead of a game. The lead stands in the arc's world; the game speaks to them through
windows that open in front of that world. The windows are calm and readable; the edges glow; the main
buttons are cut like blades.

## Colour roles

The arc theme sets the base tokens on `[data-arc='{arc}']`. `src/styles.css` builds the rest from them, and
works them out again wherever an arc sets its own colours, as on a scene or a copy of the page.

| Token | Role |
|---|---|
| `--page` | The page behind everything. |
| `--ink`, `--muted` | Text and secondary text. |
| `--edge` | The arc colour: window tabs, corner brackets, the active screen, main buttons, focus rings. |
| `--edge-deep` | The dark end of the gradient on a main button. In Full Colour, also the blue words of a big title. |
| `--on-edge` | Text on the edge colour. |
| `--deep` | The page pushed toward black. The base of a window, a dialog and a notice. |
| `--glass` | `--deep` at 84 % (90 % in Red Page). The window fill over the blurred world. |
| `--rule` | `--edge` at 55 %. Window borders and rules. |
| `--shade` | The well behind a chip, a row, a tile or a field. |
| `--hair`, `--well` | Faint lines, and the track of a meter. |
| `--ring`, `--drop`, `--lift` | The outline around a window, its drop shadow, and the shadow and rings under big text. |
| `--plate` | The soft plate under the tagline: `--lift` at 60 % (75 % in Red Page); paper at 75 % in Full Colour. |
| `--arena`, `--arena-ink` | The ground behind a boss and the name on it. Dark in every arc, so the name is always light. |
| `--sheen` | How much white lights the top of a main button: 35 %, and 12 % in Full Colour. |
| `--neon`, `--halo` | The colour of the glow, and how strongly a stat colour glows. |
| `--scene-filter` | How the arc art behind the windows is blurred and darkened. |
| `--si-int`, `--si-str`, `--si-cha`, `--si-wis` | One colour per stat. `--si` is the stat of the element: a quest, a tile and its meter share it. |
| `--gold` | Coins. |
| `--danger` | The boss window replaces `--edge` with it. |

Full Colour is the one light arc. Its theme sets light glass, ink lines, no glow (`--halo: 0%`) and darker
stat colours, so every text keeps a contrast of 4.5:1 or more (3:1 for large text). There is no dark
shadow on paper, so words over the art are ringed with the page colour and the plate under the
tagline is paper. The blue words of a big title take `--edge-deep`, because the tan parts of the art
are too dark for the lighter blue. Red Page has thicker glass and a darker plate, because its red is
bright but thin and its art is warm. First Draft is pencil grey: its stat colours are greyed.

Contrast over art is read from the pixels, not from the nearest background colour: the words are
hidden, the page is shot, and the darkest and lightest 5 % of the pixels behind each text are the
extremes.

## Type

Two families per arc: `--font-display` for titles, tabs, numbers and main buttons, and `--font-body` for
everything else. Lettering rules that belong to one arc go on `[data-look='{arc}']`. Text sizes come
from one scale: 12, 14, 16, 18 and 20 px for text, then display sizes from 22 px up. No two sizes in use
are 1 px apart, and nothing is under 12 px. The scenes (awaken, level up, a cleared quest) keep each
arc's own lettering on the same scale. Sizes on a 1400 px screen, then on a 390 px phone:

| Use | Size |
|---|---|
| Screen headline (`h1`) | `clamp(44px, 5vw, 76px)` / 44 px display |
| Tagline on Today and Welcome | `clamp(40px, 4.2vw, 64px)` / 34 px display |
| Window tab | 26 px / 22 px display |
| Focus clock | `clamp(104px, 30vw, 184px)` display |
| The task: Next step, a question of a new game / in Focus | 32 px / 28 px display; 40 px / 32 px in Focus |
| Player name | 34 px / 28 px display |
| Boss name | 32 px display |
| Big numbers: level, stat level, price | 46, 42 and 60 px / 36, 30 and 52 px display |
| Main button | 20 px display, in every window and on every width |
| Quest title | 20 px / 18 px body, bold |
| Body text and fields | 18 px body |
| Secondary buttons, text buttons, screen links | 16 px body, bold, capitals, 1.2 px tracking (1.6 px on screen links) |
| Labels and meta: fields, switches, check boxes, stat, XP, coins | 14 px body, bold |
| Small print: units under big numbers, part names, chip labels | 12 px body, bold |

## Shape and space

- A window: a 1 px `--rule` border, a `--glass` fill with a faint edge tint at the top, a glow, a deep
  shadow, and four corner brackets of 22 × 3 px that glow in `--edge`. Its head is 46 px high (42 px on
  a phone) with a parallelogram tab; padding is 20 px (12 px at the sides and 16 px at the foot on a
  phone).
- The arc art behind the windows is blurred once, as a still picture. Only its ambient layer moves.
- Main buttons are parallelograms with a 12 px slant. The shape sits on `::before`, so the focus ring
  is never cut. A sheen of white (`--sheen`) lights the top of the fill.
- Two button kinds only: the main button (display face, 20 px) and the secondary button (body face,
  16 px bold capitals, a 1 px rule). A text button is a secondary button without the rule.
- Rows and tiles have 1 px borders tinted with their stat colour; radius 0. Chips have a 3 px radius.
- Every control is 46 px high: fields, buttons, text buttons, check boxes and switches. A line of text
  beside a control (a quest line, a badge name, a check label) is at least 46 px high too, so it
  centres on the control.
- Space is on a 4 px grid: every padding, gap and margin is a multiple of 4. Gaps between windows are
  20 px (16 px on a phone).
- Big words over the art (the tagline, a screen headline) are ringed in `--lift`. The tagline also sits
  on a soft plate (`--plate`), because the lead moves with the width and any part of it can be behind
  the words.

## Layout

- **HUD.** A fixed bar of 60 px: brand, screens with icons, streak and coins. Below 1100 px the streak
  label hides. Below 900 px the bar is 56 px and the screens move to a fixed bottom bar of 66 px plus
  the safe area. Below 375 px the brand word drops to 20 px, and below 360 px only the mark is left (the
  word stays for screen readers), so the streak and the coins always fit.
- **Today.** Above 1320 px, three columns: the lead in the arc's world (`1fr`), Status and Boss (350 px),
  and Quests (480 px). The tagline and the Next step window stay at the foot of the lead while the page
  scrolls. At 1400 × 900 every button of Today shows without scrolling. From 761 to 1320 px, two
  columns: the world, then Status, Quests and Boss; where the bottom bar shows (761 to 900 px), the
  Next step sits 98 px above the foot, clear of it. On a phone, one column: Status, Next step, Quests,
  Boss, with the lead behind the Status window on the right and the Next step without scrolling.
  The tagline is hidden on a phone; it stays in the page for screen readers.
- **Other screens.** A headline over windows. Quests: from 1044 px the short Boss, Weekly and Story
  path windows stack beside the long Daily window. Settings: two columns that fill in reading order. Shop:
  one Rewards window of item cards. Story: the Arcs window over Badges and the Weekly recap.
- **Welcome.** The lead and the tagline on the left, one window on the right. One column on a phone. The
  window is a menu: Continue my game, New game, Play with the sample. A new game asks one question at a
  time in that same window. It shows until the game has quests, so a new player sees it in First Draft.
- **Focus.** The whole screen: the lead on the left, one window with the task and the clock on the right.
  On a phone the window sits at the foot, at the thumb. Nothing else shows.
- **Messages.** Loading and the torn page show before any arc, so they use the default tokens on
  `:root:not([data-arc])`. The torn page is one window in the middle of the page; Loading is one line
  in capitals there.

## Components

Every component has a rest, hover, focus, pressed and disabled state where it applies.

- **HUD**: brand mark, screen links (icon and name; the active one glows and is underlined), streak
  chip and coin chip. The coin chip keeps the class `coins` and an `i`, because coins fly to it.
- **Window** (`src/screens/Window.tsx`): tab head with an icon and the title, an optional note, then
  content.
- **Scene** (`src/screens/Scene.tsx`): the arc art, its ambient layer and, on Today and Welcome, the lead.
- **Next step** (Today): the goal in its stat colour, the task as the title, one segment for each step (the
  next one has an outline, a done one is full), what it pays, then Start and Finish. It is the only
  place on Today with a big Start, so it leads.
- **Later on your path** (Today): a closed list of the chapters after this one, each with "Do this now".
- **Focus window**: the goal, the task, the clock, one segment for each minute, the length, Finish and
  Stop. When the time is up the clock turns `--gold` and the window asks what happened.
- **Lines** (`src/screens/Lines.tsx`): a list of short texts in order: chapters, steps, boss parts. A new
  empty field comes when the last one has text.
- **Quest row** (Today): stat box, which starts a focus while the quest is open, title, stat, XP and coins, Finish button. Done shows a filled
  box, a muted title and "Done" in the stat colour.
- **Quest line** (Quests): the stat panel art, grey until the quest is on Today, then the title, stat
  and XP, the On Today check box, Edit and Remove.
- **Stat tile**: icon, name, level, meter, XP. On a phone: icon, level, name and meter.
- **Boss window**: the living boss with its name over it, the parts as health segments with each name
  under its segment on up to two lines (the full name is the hover title), the Break button. It always
  uses `--danger`.
- **Item card** (Shop): price, name, what is missing, Buy.
- **Chapter card** (Story): arc art or a locked panel, number, name, Replay.
- **Switch**: segmented control; the chosen part gets an edge tint and an underline.
- **Dialog**: a window in the middle of the screen over a dark backdrop, with the title in an edge tab.
- **Notice**: a small window with Undo and a close button, for 10 s. A swipe to the left or the right
  removes it: it moves with the finger, leaves past a third of its width (120 px at most) or on a
  flick, and slides back (0.26 s) after less. Its time stops while it is held. On a wide screen it
  comes in under the HUD, where it covers only a title and the start of an intro line, never a
  control. On a phone it sits just above the bottom bar, at the thumb, and covers the row behind it
  until it goes.

## Motion

- A window opens like a system message: a line that widens, then unfolds (0.6 s). Windows on one
  screen open 0.1 s apart. The lead slides in (0.9 s).
- On a new screen, rows, tiles, cards and badges come in from the side one after the other once their
  window opens (0.42 s, 35 ms apart). They lean toward a mouse, and a lean stops the coming-in of its
  panel. A touch screen has no lean.
- Hover brightens a main button; a press moves it down 2 px.
- With reduced motion, or with "Reduce motion" in Settings, nothing moves.

## Do not

- No emoji and no icon font: icons are drawn SVG in `src/screens/icons.tsx`.
- No gradient text, no text in images, no copy of a known game's window.
- Never key a style on `[data-page]`: the copy of the page inside a scene drops that attribute.
