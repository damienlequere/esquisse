# Esquisse

Clickable illustrated scenes: a web site and mobile apps (iOS, Android).

```
apps/
  web/       Next.js 16 (App Router) + TypeScript + Tailwind CSS 4
  mobile/    Expo SDK 58 (React Native 0.88) + Expo Router + NativeWind 4
  studio/    Next.js 16: the studio, to build games and scenes in the browser, on this machine (see The studio)
packages/
  engine/    Plain TypeScript shared by both apps: how a scene and a game are played (@esquisse/engine)
  generator/ Node scripts that write and paint the scenes, and check the games (@esquisse/generator)
content/     The games (@esquisse/content)
  games/<game>/
    world.json      its title, its first scene, where each scene's exits lead
    scenes/<id>/   a scene: its JSON, its images, their originals in sources/
```

The code never names a game nor a scene: the content is data that the apps
import and the generator writes. A game is one folder, all it needs in it.

Tooling: pnpm workspaces (versions in the `catalog:` of `pnpm-workspace.yaml`),
Turborepo for tasks, Biome for lint and format.

## Setup

```bash
pnpm install
vercel link   # see below
pnpm mobile:login  # an Expo account, for the builds and updates on Expo's servers (see Testing the mobile app)
```

## Commands

```bash
pnpm install
pnpm dev             # web site: http://localhost:3000 (a game: /game/tristram, a scene alone: /game/tristram/scene/auberge)
pnpm dev:mobile      # Expo dev server: scan the QR code with Expo Go
pnpm dev:studio      # the studio: http://localhost:3100 (see The studio)
pnpm dev:all         # all three, through Turborepo
pnpm build           # production builds
pnpm typecheck
pnpm lint            # pnpm format to fix
pnpm generate-world <game> "brief" [--model <id>] [--art <id>|"direction"] [--scenes <n>]  # a new game, step by step: its world and first scene, then its map with n scenes in all (2 to 12; four to six without it) (see A new game)
pnpm generate-map <game> [--model <id>]  # a game's map, drawn from its first scene, with its other scenes as places on it (see A game's map)
pnpm generate-travel-map <game> [--style "…"]  # a game's travel map, the one the game shows: its map as a traveller's paper map, without text (see A game's travel map)
pnpm generate-scene <game> <id> portrait|landscape "brief" [--art <id>|"direction"]  # a new scene of a game, its background only (see Generating a scene)
pnpm link-world <game>  # links a game made by pnpm generate-world, from its plan: its exits found in its scenes, its links (see Linking a game)
pnpm generate-night <game> [<scene>…]  # each scene's night, painted from its background (see A game's night)
pnpm animate-scene <game> <id> "request" ["change"…] [--from <file>]  # a custom animation of a scene, written by Claude, printed (see Animating a scene)
pnpm remove-scene <game> <id> # removes a scene, its texts, its images, its links and its place in the plan
pnpm remove-world <game> # removes a game and all its scenes
pnpm show-scene <game> <id> # the scene's background with what is clickable outlined, in the image viewer
pnpm check-world [<id>] # checks a game's links, exits and flags against its scenes (every game without an id)
pnpm loc             # lines of code per app and package (source / tests)
pnpm deploy:preview  # lint, typecheck, check the games, then deploy the web site to a Vercel preview URL
pnpm deploy:prod     # same, to production
```

The mobile app's commands, on Expo's servers (EAS), from the root (see Testing
the mobile app):

```bash
pnpm mobile:login    # logs in to your Expo account, once
pnpm mobile:whoami   # the Expo account you are logged in to
pnpm mobile:apk      # an Android preview build (.apk), to install on testers' phones
pnpm mobile:ios      # an iOS preview build, for the registered devices
pnpm mobile:device   # registers a tester's iPhone, for the iOS preview builds
pnpm mobile:builds   # the last 5 builds, their status and their links
pnpm mobile:update   # lint, typecheck, check the games, then send the app's JS and images to the preview builds
pnpm mobile:updates  # the last 5 updates sent to the preview builds
pnpm mobile:doctor   # checks the app's dependencies and config against its Expo SDK
pnpm eas <command>   # any other EAS command, e.g. pnpm eas build:cancel
```

## The studio

`pnpm dev:studio`, then http://localhost:3100: the games of `content/worlds`,
built in the browser. It runs only on this machine and is never deployed: it
reads and writes the same files as the generator, formatted by Biome, and writes
the lists of both apps again (`content/worlds/index.ts`, `images.ts`) after it
saves a scene. Commit as usual once done (see Committing).

- **The worlds** (`/`): dark, as the apps' home screen: each world a card, its
  first scene's background as its cover, shaded to black below, with its
  title, the start of that scene's intro, its id and its scenes' count, and
  Open →; the header over the first world's cover, blurred; **Generate a
  world**: its id, its model, its brief and its art direction, then, step by
  step in its console, the world and its first scene, that scene painted, and
  the map proposed from it (see A new game).
- **A game** (`/worlds/<game>`): its title and its first scene; its **map**,
  for a game with its world: the map (`carte.webp`) with the places of its plan
  on it and the paths between them, each painted scene a white dot (a click
  selects it), each place the player can go to next, an exit of a painted scene
  leading to it, a green ring (a click paints it, as Paint beside it in the list
  of those places), the others greyed until then; Draw the map from its first
  scene while it is the only one painted (`generate-map`); its **scenes**,
  each a card in a grid, the start first, then in the order the links reach
  them, then the plan's scenes not painted yet (Paint, on a game with its map
  only those the player can go to); each exit on a card led
  by its select to a scene or left closed, the scenes leading to it written
  below its title (from …); a scene **selected** by a click on its card's
  picture (again, or Escape, lets it go), its card half as large again,
  its image cropped as the others, outlined in light grey,
  with Edit the scene below its exits;
  in a panel on the right, kept in view, the game **checked** as
  `pnpm check-world` checks it, on what is being edited, and below it what the
  game was generated from (Prompts: only the game's own, its brief, art
  direction, world and landmarks); and the game
  **played** in its own window (▶ Play the game, or ▶ on a card for a scene
  alone), the size of a phone, following the edits. Save writes `world.json`
  (Ctrl+S); Remove game asks first.
- **A scene** (`/worlds/<game>/scenes/<id>`): its image, with the safe zone and
  what a phone and a tablet crop; its objects' boxes (`objects.json`) drawn
  (O), moved, resized, nudged with the arrows, or made polygons (Shape, in its
  fields: their corners dragged one by one, the dot in the middle of an edge
  adds one, a double click on a corner removes it), for oblique edges to follow
  the image: `points` beside the box, which the apps cut the object to (a click
  outside goes through); its characters placed by their
  feet (C), their height dragged, their layer uploaded (a PNG with its
  transparency: `<id>.webp`, its original in `sources/`, its proportions in
  `characters.json`); and in fields, each object's label, actions (`exit`,
  `sets`, `requires`), each character's dialogue, and the scene's title, intro, opening and back button.
  Its **animations** too (see Animating a scene): + Animation lists them.
  ▶ Play scene, before Remove, plays it alone in its own window, the size of
  a phone, as it is edited, saved or not (↺ Play again once it plays). Remove
  asks « Are you sure? », with Cancel and Yes, remove it. Ctrl+Z undoes, Ctrl+S
  saves `scene.json`, `objects.json` and `characters.json`.
- **The generator's commands**, run by the studio as in the terminal, with the
  same API keys (`packages/generator/.env.local`): a new game from a brief
  (`generate-world`), its map (`generate-map`), a scene added to a game or painted again
  (`generate-scene`), the exits linked from the plan (`link-world`), the nights
  (`generate-night`), a scene or a game removed. Each one opens its console in
  a window of its own, on the right of the screen (`/jobs/<id>`): what it
  prints, its renders, its questions as buttons (« valider », « repeindre »…)
  or a text field, and Stop while it runs. The dock, in the bottom right
  corner, lists those running, a press bringing its window to the front; one
  at a time per game.

The studio runs each command as a child process with `ESQUISSE_STUDIO=1`: its
questions and its renders are then lines of JSON after `@studio `
(`packages/generator/src/studio.ts`), answered on its stdin, instead of the
terminal's prompts and the image viewer. The preview plays a scene with the web
site's own components (`apps/web/components`), in a window the studio opens
(`app/(preview)`), to which the page sends the game as it is
being edited; the window stays open from page to page.

| File | Role |
| --- | --- |
| `apps/studio/lib/server/content.ts` | The games read from disk, and written: world.json, a scene's three files, a character's layer |
| `apps/studio/lib/server/jobs.ts` | The generator's commands, run as child processes, their events streamed to the page |
| `apps/studio/components/game/` | A game's page: its map, its scenes' cards, its check |
| `apps/studio/components/scene/` | A scene's page: the image and what is placed on it, the fields, the history |
| `apps/studio/components/Preview.tsx`, `app/(preview)/preview/Player.tsx` | The game played as it is being edited |
| `packages/engine/src/worlds/check.ts` | The checks of a game (`checkGame`), shared by `pnpm check-world` and the studio |

## Deploying the web site (Vercel)

Once, from the repository root: `vercel link`, to create or pick the Vercel
project, then in its settings set **Root Directory** to `apps/web` (Vercel
installs the whole pnpm workspace, so `@esquisse/engine` is found). The deploy
scripts then upload from the root. The region is set in `apps/web/vercel.json`
(`fra1`, Paris).

The scripts are not named `deploy`: `pnpm deploy` is a built-in pnpm command.

## Testing the mobile app (EAS Update)

Testers install a preview build once. Each `pnpm mobile:update` then sends them
the new JS and images, without a new build: the app downloads the update when
it starts and shows it the next time it is opened (close it and open it again).

The project is on Expo as `@damienlequere/esquisse`; its ID and its updates' URL
are in `apps/mobile/app.json` (`extra.eas.projectId`, `updates.url`). The build
profiles are in `apps/mobile/eas.json`: `preview` (internal distribution, an
`.apk` on Android, channel `preview`) and `production` (the stores, channel
`production`).

1. `pnpm mobile:login`, once, with your Expo account.
2. `pnpm mobile:apk` builds the Android preview, in 10 to 20 minutes. The first
   time, answer yes to generating a keystore: Expo keeps it. `pnpm mobile:builds`
   gives the build's link: send it to the testers, who open it on their phone
   and install the app (allowing their browser to install apps).
3. After each change, `pnpm mobile:update` publishes it on the `preview`
   channel, with the last commit's message; `pnpm mobile:updates` lists what
   was sent.

A new build is needed only when the native side changes: a library with native
code, an SDK upgrade, the icon or `app.json`'s native settings. Raise `version`
in `app.json` when you do: `runtimeVersion` follows it (`appVersion` policy), so
older builds do not receive JS they cannot run.

On iOS, a preview build needs an Apple Developer account. Each tester's iPhone
is registered with `pnpm mobile:device` (they open the link it gives), then
`pnpm mobile:ios` builds for the registered devices; or use TestFlight.

The scripts are in `apps/mobile/package.json` (`pnpm build:apk`, `pnpm
update:preview`… from `apps/mobile`), the root's `mobile:` scripts call them.
None is named like a pnpm command: `pnpm login`, `pnpm whoami`, `pnpm doctor`
and `pnpm update` are pnpm's own, and would run instead of the script.

## Capsules

A scene can be shown on another site, where this line is put:

```html
<script
  src="https://<the site>/capsule.js"
  data-scene="tristram/rue"
  data-title="Tristram, à la tombée du soir"
  async
></script>
```

`data-scene` is `<game>/<id>`; `data-size`, the square's side in px, is 350 unless
said; `data-title` names the iframe for screen readers.

It first shows as a square, in the page, with rounded corners, the
scene cropped to fill it. The icon in its corner spreads it over the whole page,
above its menus and whatever contains the square, framed in the middle as on this
site, with the same sizes (`#device` in `globals.css`): on a phone, the whole
screen. The square grows into the frame, from where it is, as the site's background color
(its `body`'s, or its `html`'s) fades in over the page, around the frame (at once
for whom asks for less motion). The same icon, Escape, or a press
around the frame takes it back. The scene is not loaded again.

`public/capsule.js` makes this: an iframe of `/embed/<game>/<id>`, in a dialog
shown as modal, which goes above the page without moving in it, and which tells
`components/Capsule.tsx` where the square is, by `postMessage`; the capsule draws
the rest. A site with a Content Security Policy must allow this site in
`script-src` and `frame-src`. In an iframe alone, a capsule is a square without
its icon.

A capsule is only looked at: no opening, no ring menu, no clickable object, no
character (`capsuleGame` in `packages/engine`). Its animations play. Any site may
embed one. It is the deployed scene, not a copy: it changes with each deploy.

## Clickable scenes

Each scene of a game, played alone at `/game/<game>/scene/<id>` on the web site, or in its game, and in the mobile app, is a
clickable scene, ported from protagonist's `prototypes/scene-cliquable`: the
place's image fills the frame, each object is a clickable part of the image,
which opens a menu of its actions next to where it was clicked, and is slightly
overexposed while it is open (not when pointed at) (`actions` in `scene.json`; without them, its
`label` and `text` are its only action), and the characters, clickable too, open
a dialogue. An action's text goes to the text panel, which it does not open. On the web, the frame adapts to the screen (see The device frame); in the mobile app, the scene takes the whole screen. A scene opens
on its title, in the middle, on black; its intro fades in under it, and once it
has had time to be read (35 ms per character), an arrow to enter fades in, in
the bottom right corner of the frame; the scene waits for it to be pressed, then both fade out to show the
scene. It cannot be skipped. On the web, while a touch screen asks to be turned, it
waits, and starts over if the screen is turned away before its end. In a game, it
plays on a scene's first visit only. A scene with `"opening": false` in its
`scene.json` has none: it shows at once, its intro going only to the logbook.

- **The background is written by Claude** (Opus 5.5) from a brief: the title,
  the intro, the style, the light and the decor, painted by Gemini. In a game
  made by `pnpm generate-world`, its exits are objects found in it by
  `pnpm link-world`, and its night is painted by `pnpm generate-night`. The other
  objects, the characters, their texts and dialogues are written by hand.
- **The image is portrait (9:16) or landscape (16:9)**, chosen per scene
  (`imageRatio` in `scene.json`), in `cover`. In portrait, a phone crops its
  sides (9% each), a tablet its top and bottom (12.5% each), and the text is a
  band at the bottom, 22% of the height. In both orientations, the text has a
  border, and a tab on it folds the text, to see the whole image; only the tabs
  open it again. It starts folded: the scene's intro waits for the tab. In landscape, the screen is turned: a phone crops the top and bottom (9% each), a tablet the sides (12.5% each), and
  the text is a panel on the right, 16rem wide but never more than 30% of the
  screen, the whole height; a conversation opens in it too. What stays
  visible everywhere, minus a margin, is the **safe zone** (`safe` in
  `scene.json`): `{0.09, 0.14, 0.91, 0.86}` in portrait,
  `{0.14, 0.14, 0.86, 0.86}` in landscape. The text no longer takes part of it.
- **The screen turns like the scene.** The mobile app locks each scene's screen
  to its orientation (the home screen stays portrait). The web site cannot turn a
  phone: on a touch screen held the other way, the scene asks to turn it. On a
  computer, the device frame is portrait or landscape.
- **The objects are zones of the background** (`objects.json`), checked
  against the safe zone.
- **The characters are layers**, placed by their feet (`anchor`) at a given
  height, so they can come and go without changing the background.
- Everything placed on the image is in % of the image, so it follows the cropping.

| File | Role |
| --- | --- |
| `content/worlds/<game>/scenes/<id>/scene.json` | The scene: safe zone, prompts, positions, texts and dialogues |
| `content/worlds/<game>/scenes/<id>/objects.json`, `characters.json` | The objects' boxes, the layers' proportions |
| `content/worlds/<game>/scenes/<id>/*.webp` | Converted images, for both apps |
| `content/worlds/<game>/scenes/<id>/sources/` | Original images, never bundled |
| `content/worlds/<game>/carte.webp`, `sources/carte.jpg` | The game's map, opened from the ring menu, and its original, never bundled (`sources/carte.svg` for a map drawn by hand) |
| `content/worlds/<game>/carte-voyage.webp`, `sources/carte-voyage.jpg` | The game's travel map, opened from the ring menu in place of `carte.webp`, and its original, never bundled |
| `content/worlds/index.ts` | The games, with their scenes, for both apps (generated) |
| `content/worlds/images.ts` | The games' images, for both apps (generated): Next and Metro each need every import spelled out, and each makes it what it shows |
| `apps/web/components/Scene.tsx`, `apps/mobile/src/components/Scene.tsx` | The scene, in each app |
| `content/worlds/<game>/world.json` | A game: its first scene, and its scenes' links (written by `pnpm generate-world` and `pnpm link-world`, or by hand) |
| `packages/engine/src/scenes/play.ts` | How a game is played (`playGame`), the same in both apps |
| `apps/web/components/Game.tsx`, `apps/mobile/src/components/Game.tsx` | A game, from scene to scene, in each app; a scene alone is a game of its own |

## Games

A game links scenes, each one still generated and adjusted alone. A scene
declares its **exits**: an object's action with `exit` (`{ "label": "Entrer",
"exit": "auberge" }`), a name of its own. The game, in
`content/worlds/<game>/world.json`, says where each one leads:

```json
{
  "title": "Tristram",
  "start": "rue",
  "links": { "rue": { "auberge": "auberge" }, "auberge": { "rue": "rue" } }
}
```

A game may also keep, in `"brief"`, the text its scenes were asked for, in its
author's words, as each scene keeps its own, and, in `"generation"`, how they
were first generated (see A new game); neither app shows them.

A scene can also offer a way back: `"back": "rue"` in its `scene.json` names an
exit, linked like the others, taken by the back button, a return arrow in the
bottom left corner of the frame, shown only where the game links it.

An exit the game does not link, as every exit of a scene played alone at
`/game/<game>/scene/<id>`, stays closed: the action does what it would without
`exit` (its text). A game is played at `/game/<game>` on the web
site, and from the home screen in both apps, which lists each game as a card,
its first scene's background as its cover, with its title and the start of
that scene's intro (its scenes are not listed there). It is listed once its
first scene is.

What the player keeps from scene to scene is the game's (`GameProgress` in
`play.ts`): the logbook (each scene's intro, on its first visit), the
**flags**, and the scenes visited. An action with `sets` raises a flag; one with `requires` is offered
only once it is raised, and an object left with no action is not clickable. A
scene comes back without its opening.

A scene with its night (`"night"` in its `scene.json`, `nuit.webp`, see A
game's night) has a **wait item** in its ring menu, between the logbook and
the cogwheel: a moon by day, a sun by night (`WAIT_ICONS`). It lets night
fall, or the day break, for the whole game (`night` in
`GameProgress`): the night's image fades over the day's in 2.5 s
(`NIGHT_FADE`, at once for whom asks for less motion), a toast says « La nuit
tombe. » or « Le jour se lève. », and every scene with its night shows it until
the player waits again; one without stays in daylight. The background's
animations are the day's: none at night.

A game with its map (`content/worlds/<game>/carte-voyage.webp`, its travel
map, otherwise `carte.webp`, listed for both apps as `map` in
`content/worlds/images.ts`) has a **map item** in its ring menu,
after the logbook: a map folded in three (`RING_ICONS.map`). It opens the map,
in a window, as large as the frame lets it be, in every scene of the game.
It is painted by `pnpm generate-world` or `pnpm generate-map` from the game's
first scene (see A game's map), its original kept in `sources/carte.jpg`; or
drawn by hand, as the map of new-world, the canyon of Céruse seen from above,
north up, drawn from the painting of passerelle-des-brumes (`sources/carte.svg`).

`pnpm check-world [<id>]` checks a game against its scenes, as they are on disk,
without calling an API (`packages/generator/src/check-world.ts`). Errors, which
make it fail (and stop a deploy): a `world.json` badly shaped, a scene it names
that is not in its `scenes/` or not complete (so the apps do not list it), a
link from an exit its scene does not have, a flag required that nothing in the
game raises.
Warnings: an exit left closed, a scene no exit leads to from the first, a scene
no link names (only played alone), a flag raised that nothing requires. Run it after writing a
`world.json`, and after changing or removing a scene a game goes through.

```text
$ pnpm check-world
✗ tristram
  ✗ rue: no exit « cave » to link to « cave » (an action's exit, or back)
  ⚠ auberge: the exit « rue » (the back button) is not linked: it stays closed
```
| `packages/generator/src/generate-scene.ts` | The background, written, painted, validated, saved and listed for both apps |
| `packages/generator/src/generate-world.ts` | A new game, step by step: its world and first scene, painted as generate-scene paints one, then its map, kept in its `world.json` |
| `packages/generator/src/map.ts`, `generate-map.ts` | A game's map from its first scene: its plan, its layout, the map painted over it, saved |
| `packages/generator/src/travel-map.ts`, `generate-travel-map.ts` | A game's travel map, the one the game shows: drawn from its painted map and its layout, without text, saved |
| `packages/generator/src/layout.ts`, `greybox.ts` | A game's layout, the world as simple shapes: what is computed from it and its checks; drawn as grey volumes from above and from each scene's viewpoint |
| `packages/generator/src/link-world.ts` | A game linked from its plan: each exit's threshold found in its scene, made an object, and the game's links |
| `packages/generator/src/generate-night.ts` | Each scene's night, its background painted again, listed for both apps |
| `packages/generator/src/masks.ts` | The masks of a scene's animations, made from the zones drawn in the studio |
| `packages/generator/src/write-game.ts`, `session.ts` | The game's world and first scene, then its map, with Claude; what the commands share (the questions, a background painted until validated, saved) |
| `packages/generator/src/write-scene.ts`, `paint.ts`, `registry.ts` | The writing with Claude, the image with Gemini and the renders, the generated lists |

## Generating a scene

A scene's background is made in the terminal, from a short description (the
brief): Claude writes it, Gemini paints it, you validate it on the render, and
it shows up in both apps.

### Once: the API keys

The generator needs two keys, as environment variables: `ANTHROPIC_API_KEY`
([Claude Console](https://platform.claude.com/), to write the scene) and
`GEMINI_API_KEY` ([Google AI Studio](https://aistudio.google.com/apikey), for
the images).

```bash
cp packages/generator/.env.example packages/generator/.env.local
# then fill in both keys in packages/generator/.env.local
```

`packages/generator/.env` works too. A variable set in the shell wins over
`.env.local`, which wins over `.env`. Both files are ignored by git; never put
keys in `.env.example`, which is committed. The scripts are TypeScript, run by
Node as they are (`--experimental-strip-types`, from Node 22.6).

### Making a game, step by step

A playable game, from one brief, step by step, each one validated before the
next:

```bash
pnpm generate-world tristram6 "<brief>"  # 1–3. the world and its first scene, then the map from it
pnpm generate-scene tristram6 <id> …     # 4. each next scene, from the map (easier in the studio)
pnpm link-world tristram6                # 5. the exits found in each scene, the scenes linked
pnpm generate-night tristram6           # 6. each scene's night, for the ring menu's wait item
```

1. **The world and the first scene** (`pnpm generate-world`, see A new game).
   The game must not exist yet (`pnpm remove-world` first). The brief says what
   the world is and where it starts; Claude invents the rest:

   ```bash
   pnpm generate-world tristram6 "un village médiéval gothique et maudit à la tombée du soir : brume, maisons à colombages noircies, une cathédrale sombre qui domine tout. On commence en portrait, en bas d'une rue boueuse qui monte vers la cathédrale, avec à gauche la porte de l'auberge."
   ```

   Read the world and the first scene before validating them (`v`), or
   describe a change (`m`).

2. **The first scene, painted**: validate its background on its render (`v`),
   have it painted again (`r`), or describe a change (`m`).

3. **The map** (see A game's map): asked once the first scene is validated
   (`o`). Claude draws it from that painting, with the game's other scenes as
   places on it and its exits; validate the plan, then the **layout**, the
   world as grey volumes (see A game's layout), then the map painted over it,
   its places marked on it. Declined (`n`), `pnpm generate-map tristram6` draws
   it later.

4. **The next scenes**, from the map: each one once the player can go there,
   an exit of a painted scene leading to it. In the studio, the game's page
   shows the map, those places ringed in green: a click paints one. In the
   terminal, `pnpm generate-scene tristram6 <id> <orientation> "<its brief>"`
   with the plan's id, orientation and brief (`world.json`'s
   `generation.scenes`). Each one is written as a place of the world: its
   viewpoint, its landmarks, its exits' thresholds, where it is on the map, and
   its neighbours already painted; and painted over its view of the layout.

5. **The exits** (`pnpm link-world`, see Linking a game). Each exit's threshold
   is found in its scene and its box drawn on the render, with the share of it
   outside the safe zone: validate the scene (`v`), or have it detected again
   (`r`). The game's links are then written, and the game checked: it is
   playable at `/game/tristram6` (`pnpm dev`).

6. **The night** (`pnpm generate-night`, see A game's night). Each scene's
   night is drawn with the exits' boxes over it: they must still frame their
   thresholds. Validate it (`v`), or have it painted again (`r`) if something
   appeared or moved.

A scene painted again later (`pnpm generate-scene`) loses its exits and its
night: run `pnpm link-world <game>` and `pnpm generate-night <game>` again, which
only make what is missing. Then commit the game's folder with the lists (see
Committing).

### A new game

```bash
pnpm generate-world <game> "<brief>" [--model <id>] [--art <id>|"<direction>"]
```

A game is made step by step, each step validated before the next.

**1. The world and the first scene.** The brief says what the game is about
and may fix where it starts. Claude writes the game's title, one style for all
its images, its **world** (the whole place, its hour, where its light comes
from, and two to four **landmarks** seen from afar), and its **first scene**,
where the game starts: its id, its orientation, its opening, where the player
stands and looks, its own brief, showing two or three thresholds that lead
elsewhere, and the landmarks seen from there and where in the image. Then `v`
validate, `m` describe a change, `q` quit.

**2. The first scene, painted**, as `pnpm generate-scene` paints one, written
within the game (its brief, its style, its world, its viewpoint): `v` validate,
`r` paint again, `m` describe a change, `q` quit. It is saved once validated.

**3. The map.** « Dessiner la carte du jeu à partir de « … » ? »: `o` draws it
there (see A game's map), `n` leaves it for `pnpm generate-map`.

**4. The next scenes**, painted from the map, one by one, where the player can
go from those painted (see Making a game, step by step).

`--model` chooses the Claude model that writes the world, the first scene and
the map, and the scenes painted after from the map: `claude-opus-5-5` by default, or another id the API knows, such
as `claude-fable-5-1`, `claude-sonnet-5-5` or `claude-haiku-5-5`. It is checked
before anything is paid for (an unknown id lists those the API knows), and kept
in `generation.textModel`. A refused request goes to another model by itself
only on Fable 5.1, Opus 5.5, Opus 5 and Sonnet 5.5. `pnpm generate-scene`
writes a scene of the plan with the game's model, any other with
`claude-opus-5-5`.

`--art` is the images' **art direction**, given to Claude for the world, the map and every
scene: the id of one of the presets in `packages/generator/src/art.ts`, or a
text of your own, in quotes. The game's style is written within it, and ends
with the bans that hold for any image (no text, no frame) and the direction's
own.

| `--art` | The images |
| --- | --- |
| `matte-painting` (default) | Cinematic digital matte painting: realistic, detailed, credible light, a serious tone |
| `huile` | Old-master oil painting: visible brushwork, glazes, deep chiaroscuro |
| `aquarelle` | Watercolour and ink: transparent washes, paper grain, a fine ink line |
| `gravure` | Etching: black or sepia hatching on cream paper, an old book's plates |
| `ligne-claire` | Franco-Belgian *ligne claire* comics: even inked outlines, flat colours |
| `animation` | Hand-painted animation backgrounds in gouache, no outlines |

A direction other than the default is kept whole in `world.json`
(`"artDirection"`, its id and label for a preset), and the scenes added to the
game later are written within it. Adding a preset is adding an entry to
`ART_DIRECTIONS`: the commands and the studio list it.

```text
$ pnpm generate-world tristram6 "un village médiéval gothique et maudit à la tombée du soir…"
Writing with claude-opus-5-5…

Tristram
Style : Matte painting numérique de cinéma…

Monde : un village sur une butte, le soleil couchant à l'ouest…
  ◆ cathedrale : une cathédrale gothique noire (au nord, en haut de la butte)

Première scène : rue (portrait, avec ouverture) — en bas de la rue, face au nord
   Décor : une rue montante…
   Repères : cathedrale (au fond, au centre, au-dessus des toits)
Le monde et la première scène :  [v] valider  [m] modifier  [q] quitter
> v
New game "tristram6", starting in "rue": content/worlds/tristram6/world.json

── rue (portrait)
…
Le fond :  [v] valider  [r] repeindre  [m] modifier  [q] quitter
> v
Dessiner la carte du jeu à partir de « rue » ?  [o] oui  [n] non
> o
Writing the map from the first scene…
…
```

The game's `world.json` keeps how it was generated in `"generation"`: the
command, the date, the models, the changes asked to the world, the world, the
layout (see A game's layout), the map (see A game's map), and for each scene its plan (its viewpoint, its
landmarks, its exits, its back), then, once painted and validated, its title,
intro, style, light and background, with the changes asked to it, written by
`pnpm generate-scene` for the scenes painted after, so that their neighbours
are written knowing them. Gemini got, one per line, the style, the background
and `Format portrait.` or `Format paysage.`. The scenes' `scene.json` are what
changes after.

The game must not exist: `pnpm remove-world` first. Each writing and each
change is one Claude request, each painting one Gemini request.

### A game's map

```bash
pnpm generate-map <game> [--model <id>]
```

Asked by `pnpm generate-world` once the first scene is validated, or run
later, for a game whose plan has its world (made by `pnpm generate-world`),
whose first scene is painted, and no other one: the plan of the other scenes
is written again from it. `--model` is the game's own by default.

Claude looks at the first scene's painting and writes the map
(`packages/generator/src/map.ts`): the prompt of a map seen from above, north
up, without any text, and every scene of the game as a **place** on it, four to
six unless the brief says otherwise, each with its name, where it is on the
map, its viewpoint, its brief, its landmarks, its **exits** and the one its back
button takes. The first scene is kept as it is, its exits written from its
painting: each goes through a threshold seen in it. Each exit goes through a
**threshold** (a door, a gate, a stair, a street corner), in a cell of the image
(left, center or right; middle or bottom), to a scene next to it on the map,
which has an exit back, unless it has none (`oneWay`). The plan is checked
(each exit leads to a scene that leads back, two exits of a scene are in two
cells, every scene is reached from the first, every landmark is the world's) and
sent back to Claude until it is. Then `v` validate, `m` describe a change, `q`
quit.

The plan validated, Claude writes the game's **layout** (see A game's layout),
validated in its turn.

Gemini then paints the map, square, over the layout seen from above, with the
first scene's image as its reference for the technique and the palette. Each
place is where the layout has its scene seen from: the render marks them, the
first one filled. `v` validate, `r` paint again, `m` describe a change (the
plan is written again, then validated, and the layout brought up to it), `q`
quit.

What is validated is saved at once: `carte.webp` in the game's folder (the map
of the ring menu, listed for both apps), its original in `sources/carte.jpg`,
and in `world.json`'s `generation` the layout (`layout`), the map (`map`: its
prompt, its changes, and its places, each with its name, where it is, and `x`,
`y` as fractions of the image) and the scenes of the plan, each but the first
with the landmarks its view of the layout shows.

The game's travel map is then drawn from it (see A game's travel map); one
drawn from an earlier map is removed first.

### A game's travel map

```bash
pnpm generate-travel-map <game> [--style "…"]
```

`--style` draws it in another style than the paper map's: the direction given
takes the place of the paper map's in what Gemini is asked, and is kept in
`world.json` (`generation.map.travel.style`).

Asked right after the map is validated (`pnpm generate-world`, `pnpm
generate-map`), or run later, for a game with its map painted over its layout,
whatever its scenes painted since; run again, it draws it again. In the studio:
Draw the travel map, under the places to go next.

The map as a traveller's paper map, the one the game shows
(`packages/generator/src/travel-map.ts`): Gemini draws it from the painted map
(`sources/carte.jpg`) and the layout seen from above, at the same framing, north
up: a practical map on folded, slightly worn paper, drawn as a cartographer
would (roads, water in blue, relief in hatching, buildings as small symbols), of
the world's own time (its `setting`), without any text: each place is known by
its symbols and its shape. The framing being the painted map's, the player's
point and what they see fall where they should. `v` validate, `r` draw
again, `m` describe a change (added to what Gemini is asked), `p` pass (the
game shows `carte.webp`).

What is validated is saved at once: `carte-voyage.webp` in the game's folder
(listed for both apps as the game's `map`, in place of `carte.webp`), its
original in `sources/carte-voyage.jpg`, and in `world.json`
`generation.map.travel` (what Gemini got, and the changes asked).

### A game's layout

A simple 3D layout, not a finished world: once the plan is validated, the
world is described as simple shapes, and that description is the one source
everything after is generated from. It is data (`world.json`'s
`generation.layout`, see `Layout` in `packages/engine/src/worlds/types.ts`),
in metres, x to the east and y to the north from the south-west corner of the
square the map shows, angles in degrees from the north, clockwise:

| In `layout` | What it is |
| --- | --- |
| `side` | The side of the square the map shows, framed on the scenes; a far landmark may stand outside it |
| `ground` | The relief, added to a flat ground: `hill` (a hollow with a negative height) and `plateau` (`at`, `radius`, `height`), `slope` (`from`, `to`, `height`; a cliff is a short one) |
| `buildings` | Boxes on the ground: `id`, `name`, `at`, `width`, `depth`, `height`, `turn`; a wall or a bridge is a long narrow one |
| `landmarks` | The world's landmarks, by their id, each one or several shapes (`box`, `cylinder`, `cone`), `base` metres above the ground for a spire on a nave |
| `roads`, `water` | Lines of `points` with a `width`; a lake is a short, wide one |
| `sun`, `moon` | Where each is, `azimuth` and `elevation`: the sun at the game's hour (negative by night), the moon at night |
| `views` | By scene, where the player stands (`at`, `up` above the ground on a wall or a bridge) and looks (`heading`); `inside`, the building a scene is the inside of |

Claude writes it (`layoutWriter` in `write-game.ts`) from the world, the plan
and the first scene's painting, which its view must match. It is checked
(`layoutProblems` in `layout.ts`): every scene has its view, every landmark of
the world its shape, nobody stands in a wall; then what is only odd (a scene
far from any road, a building on a road, an exit on the left of the image
leading to a place on the right, a view shut by a wall, scenes bunched in a
corner of the map, a landmark the first scene shows and its view does not),
sent back to Claude twice, then left to its author, marked `⚠`.

It is shown as it is, grey volumes (`greybox.ts`, drawn in the generator, no
3D engine): from above, north up, with every id, each scene's view and its
field, the sun, the moon and the scale, and beside it each scene's view at eye
level. `v` validate, `m` describe a change (« recule l'abbaye de 50 m vers le
nord »), `q` quit.

From then on:

- **The map** is painted over the layout seen from above, and its places are
  the views' points: computed, not found on the painting.
- **Each scene** (`pnpm generate-scene`) is painted over its view of the
  layout, Gemini's reference. Claude writes its decor seeing that view, and
  told what is computed from it: what is in the image and where (counted in the
  drawing itself), which landmarks are hidden, whether the ground rises, where
  each exit leads, and the side the light comes from. The landmarks seen kept
  in its plan are those. An inside has no view: only where it is, and its
  light.
- **Each night** (`pnpm generate-night`) is told where the layout has the moon
  for that scene.

A game without a layout (made before it, or by hand) is generated as before,
from its plan's words.

### Linking a game

```bash
pnpm link-world <game>
```

For a game made by `pnpm generate-world`, whose plan is a map. For each scene
of the plan on disk, Claude finds each exit's threshold in the painted
background (its original in `sources/`, at most 1568 pixels wide or high): its
box, its name, a short description in English (`detect`), and the text shown
when the exit stays closed, as when the scene is played alone. The render shows
the boxes, and the share of each outside the safe zone; then `v` validate, `r`
detect again, `p` pass the scene, `q` quit. A validated scene is saved at once:
each exit an object of its `scene.json` (`label`, `actions: [{ label, exit,
text }]`), its box in `objects.json`, and its `back` from the plan. Then the
game's `links` are written from the plan, for the exits made whose scene is on
disk, and the game is checked as `pnpm check-world` checks it.

An exit already made is kept as it is, its box adjusted by hand included: run it
again after painting a scene again, or after passing one. One Claude request per
exit found.

```text
$ pnpm link-world tristram6
── rue
  Finding « auberge » → auberge: la porte basse de l'auberge…
    La porte de l'auberge: {"x0":0.224,"y0":0.573,"x1":0.425,"y1":0.848}
Les sorties :  [v] valider  [r] redétecter  [p] passer  [q] quitter
> v
…
✓ tristram6
```

### A game's night

```bash
pnpm generate-night <game> [<scene>…]
```

Without scenes, every scene of the game without its night yet, in the order of
its plan. Each night is the scene's background painted again: Claude writes,
from the game's world and the scene, its night light and what the night
changes (the moon on the same side of the world in every scene, the lanterns
and windows lit), in one conversation for the whole game, for its nights to
agree; Gemini repaints the day's original (`sources/fond.jpg`) with it, the
same framing, each thing in its place, for the objects' boxes to stay right.
The render shows the night with those boxes; then `v` validate, `r` paint again,
`m` describe a change, `p` pass the scene, `q` quit. A validated night is saved
at once: `nuit.webp`, its original in `sources/nuit.jpg`, `"night"` in
`scene.json` (its light and its prompt), and the scene listed with its night
for both apps (`night` in `content/worlds/images.ts`). Naming a scene paints its
night again.

### A new scene

```bash
pnpm generate-scene <game> <id> portrait|landscape "<brief>" [--art <id>|"<direction>"]
```

- **`<game>`** is the game the scene belongs to, its folder in
  `content/worlds` and its URL (`/game/<game>`). A game that does not exist yet
  is made with it: its `world.json` starts in this scene, its title is the
  game's id until written by hand.
- **`<id>`** is the scene's name in the game and its URL
  (`/game/<game>/scene/<id>`): lowercase letters, digits and dashes, like
  `marche` or `cave-a-vin`, as the game's.
- **`portrait`** or **`landscape`** is the image's orientation, 9:16 or 16:9,
  fixed for the scene's life.
- **`<brief>`**, in quotes, says what the scene is about: the place, the era,
  the tone, what you want to see. Claude follows what it pins and invents the
  rest.
- **`--art`** is the images' art direction, a preset's id or a text of your
  own in quotes (see A new game), in place of the game's (its `world.json`'s
  `"artDirection"`) or else the default one, `matte-painting`.
  A new game keeps it in its `world.json`, for the scenes added to it later.

```bash
pnpm generate-scene bois foret portrait "l'orée d'une forêt au crépuscule, un bivouac abandonné"
```

Claude (Opus 5.5) writes the title, the intro, the style, the light and the
decor, and Gemini (Nano Banana 2.1) paints the background, empty. The render is
saved in the system's temporary folder and opens in the image viewer, with the
safe zone dashed. Then: `v` validate, `r` paint it again, `m` describe a change
(Claude rewrites the decor, Gemini repaints it), `q` quit.

```text
$ pnpm generate-scene bois foret portrait "l'orée d'une forêt au crépuscule, un bivouac abandonné"
New game "bois", starting in "foret": its title is in content/worlds/bois/world.json
Writing with claude-opus-5-5…

Le bivouac abandonné
Tu sors du couvert des arbres…

Painting the background…
  Render: /tmp/esquisse-bois-foret-1.jpg
Le fond :  [v] valider  [r] repeindre  [m] modifier  [q] quitter
> v
✓ Saved: /game/bois/scene/foret in both apps
✓ Le bivouac abandonné: /game/bois/scene/foret, run pnpm dev to see it
```

What is validated is saved (`scene.json`, an empty `objects.json` and
`characters.json`, `fond.webp`, the original in `sources/fond.jpg`) and the scene
is listed for both apps (`content/worlds/index.ts`, `content/worlds/images.ts`).

The objects, the characters and the animations are not generated: they are
written in `scene.json` (and the objects' boxes in `objects.json`) by hand, or
in the studio. `pnpm show-scene` shows where they fall on the background.

## Animating a scene

The game can animate a scene's background in these ways
(`packages/engine/src/scenes/effects.ts`), each described in the studio with
what it does and what the painting needs for it
(`apps/studio/components/scene/effects.ts`):

| Animation | Kind | What moves |
| --- | --- | --- |
| Flickering firelight | `firelight` | In its zones, the lights painted lit and orange (windows, lanterns, a hearth) flicker, each at its own pace, with their glow on the wall |
| Red glow | `glow` | In its zones, a painted red glow is out most of the time, its reds a cold grey, and comes back every 30 s |
| Falling water | `waterfall` | In its zones, the water, paler than what is around it, flows down endlessly, with a shimmer and paler streaks, fading out at the zones' sides and bottom |
| Rain | `rain` | Fine rain over the whole image, no zone; one per scene |
| Custom animation | `custom` | What was asked for this scene, written by Claude as a shader of its own, in `scene.json` |

In the studio, on a scene's page, **+ Animation** offers only the rain, the
same in any scene: the others are too particular to each one's painting, and
are kept, edited and removed where a scene already has them. The drifting sky
(`sky`) needs another sky painted, which an older generator made. An animation drawn on zones is selected at once, for
its first zone to be drawn on the image as an object's box; + Zone, in its
fields, draws another. Its zones are boxes or polygons, moved, resized and
reshaped as objects' boxes are (Shape), dashed in pink, its own solid once it
is selected, with its id. They are kept in `scene.json`, in the animation's
`zones`. When the scene is saved, the mask of each animation whose zones
changed is made from them (`packages/generator/src/masks.ts`): `<id>.webp` in
the scene's folder, white where it moves, from the background's original
(`sources/fond.jpg`) at the size of `fond.webp`. The selected animation's
mask, as last saved, is tinted pink over the image. Removing an animation
removes its images. The outline lists the animations, an animation with no zone
or not saved yet said so; ▶ Play scene plays them. At night they play over
the night's image, drawn from it, all but the drifting sky.

Below the rain, in + Animation's dialog, an animation of this scene is
**asked for in words** (« the lantern on the left sways in the wind »). The
studio runs `pnpm animate-scene <game> <scene> <request> [<change>…] [--from
<file>]` (`packages/generator/src/animate-scene.ts`), in its console as any
command: Claude looks at the painting and writes it (`animate.ts`), its shader
in SkSL, the body that follows the engine's `EFFECT_HEADER` (the background,
its size, the time, a noise), placed from what it sees, with its name and what
moves. CanvasKit compiles it, as the web site will; what does not compile goes
back to Claude with its errors, three times at most. The console shows each
step, the animation over the painting at 0, 2 and 5 s, and its shader; it is
then given to the studio (a `result` among the job's events), which adds it to
the scene as it is edited, **on trial**: ▶ Play scene plays it at once, saved
or not. Keep it, Discard it, or ask for a change: the command again, with every
request so far and the animation as it is (`--from`, a JSON file), then on
trial again. In the terminal, it is printed as JSON; nothing is saved. Its kind
is `custom`, its `label`, `what`, `request` (each thing asked) and `shader` are
kept in `scene.json`; it has no image and no zone. Saving the scene keeps it,
on trial or not; its shader is shown, folded, in its fields.

Running it again on an existing scene asks, then deletes it and starts over.
Its new brief, title, intro, style, light and background are in its
`scene.json`; the game's `"generation"` keeps the first ones.

In a game made by `pnpm generate-world` (its `world.json` keeps its brief, and its
`"generation"` one style for all its scenes), the scene is written within the
game, as there: Claude reads the game's brief and the style is the game's, kept
as it is. A scene of its plan is written as a place of its world, as
`pnpm generate-world` writes the first one: its viewpoint, its landmarks, its
exits' thresholds where the plan puts them, where it is on the map, and the
scenes next to it already painted (their decor, their light, the threshold seen
from their side), by the game's model; once validated, what was painted is
kept in the plan, for the scenes after it. A scene painted again keeps whether it has an opening (`"opening":
false` in its `scene.json`), and a scene of the plan not made yet takes the
plan's.

Each painting calls the APIs, which are paid: one Claude request per writing
or change, one Gemini request per painting.

### Removing a scene

```bash
pnpm remove-scene <game> <id>
```

It deletes the scene's folder (`content/worlds/<game>/scenes/<id>/`), after
asking (`--yes` skips the question), and makes its game forget it
(`world.json`): its links from and to it, and its place in the plan
(`generation.scenes`) and on its map (`generation.map.places`) with the
planned exits leading to it, so the studio no
longer offers to paint it. It then lists the remaining scenes for both apps. A
scene whose folder is already gone but that its game still names is removed
from it the same way. Its painted neighbours may still have an exit to it, now
closed: `pnpm check-world <game>` says where.

### Removing a game

```bash
pnpm remove-world <game>
```

It deletes the game's folder (`content/worlds/<game>/`), with all its scenes,
after asking (`--yes` skips the question), then lists the remaining
games for both apps.

### Committing

Commit the scene's folder (`content/worlds/<game>/scenes/<id>/`), and its game's
`world.json` when it is new, with the three lists, which are written by the
generator and never edited by hand. For a game made step by step, commit its
whole folder (`content/worlds/<game>/`): its `world.json` with its plan and its
links, each scene with its exits (`scene.json`, `objects.json`) and its night
(`nuit.webp`, `sources/nuit.jpg`), with the lists.

## The device frame (web)

The scenes are shown in a device frame: on a large screen with a mouse, a
phone (9:19.5), or a tablet (3:4) from 1024 px wide; on a phone or a touch
tablet, the whole screen. Everything lives in two places:

- `apps/web/components/SceneFrame.tsx`: the `#stage` and `#device` elements,
  turned like the scene being played;
- `apps/web/app/globals.css`: their styles, under a media query.

Each scene of a game gets its own frame, which waits for its images. Dialogs
and menus must open in `#device` (positioned), not on `body`.

## Notes

- Mobile TypeScript stays on the version Expo expects (`~6.0.3`); web, engine and content
  use the catalog's (7.x).
- NativeWind 4 needs Tailwind CSS 3, so `apps/mobile` uses `tailwindcss@3` while
  `apps/web` uses Tailwind 4. NativeWind 5 (Tailwind 4) is still a release
  candidate.
- In `apps/mobile`, add packages with `npx expo install <package>` to get
  SDK-compatible versions.
- `babel-preset-expo` and `@babel/plugin-transform-react-jsx` are
  devDependencies of `apps/mobile`, though nothing imports them: Babel looks
  for the presets of `babel.config.js`, and for the plugins they name
  (NativeWind's names the JSX one), from `apps/mobile`, where pnpm only lets it
  find the app's own dependencies. Without them, the Android build on Expo's
  servers (Gradle's bundling step) fails with « Cannot find module … ».
- `apps/mobile` is on Expo SDK 58, with its own React version (19.3.0; the web
  uses the catalog's). `pnpm mobile:doctor` says which packages are behind the
  SDK; `npx expo install --fix`, from `apps/mobile`, brings them up to it.
