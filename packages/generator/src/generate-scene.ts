// Paints a scene's background, with its author, in the terminal:
//
//   pnpm generate-scene <game> <id> portrait|landscape "brief" [--art <id>|"direction"]
//
// A scene belongs to a game (content/worlds/<game>): a new game is made with its
// first scene, which it starts in; its world.json then says where the exits of
// the scenes added to it lead (see pnpm check-world).
//
// --art is the images' direction, one of art.ts's by its id or a text of its
// own, in place of the game's (its world.json's artDirection) or else the
// default one (matte-painting); a new
// game keeps it in its world.json, for the scenes added to it later.
//
// The orientation is the image's: portrait (9:16) or landscape (16:9), played
// with the screen turned to match.
//
// Claude writes the decor from the brief, Gemini paints it, and the author
// validates it, has it painted again, or asks for a change. The render opens in
// the image viewer. The objects, the characters and the animations are not made
// here: they are written in scene.json by hand.
//
// A scene of a game made by pnpm generate-world keeps the game's style: when its
// world.json keeps its brief and its "generation" gives all its painted scenes
// one style, Claude writes within the game and that style is kept as it is. A
// scene of its plan (drawn on its map, see map.ts) is written as a place of its
// world: its viewpoint, its landmarks, its exits' thresholds, where it is on
// the map, and its neighbors already painted, by the game's model; once
// validated, what was painted is kept in its plan, for the scenes after it. In
// a game with its layout (see layout.ts), the scene is painted over its view
// of it, grey volumes seen from its viewpoint (see greybox.ts): Claude writes
// its decor from that view and from what is computed of it (what is seen and
// where, the light's side, where each exit leads), and Gemini paints over it.
// A scene painted again keeps whether it has an opening, from its scene.json, or
// from the game's plan for a scene not made yet.
//
// What is validated is saved at once: the scene and the converted background in
// content/worlds/<game>/scenes/<id>, the original in its sources/, and the scene
// listed for both apps (see registry.ts). Needs ANTHROPIC_API_KEY (to write) and
// GEMINI_API_KEY (for the image), in packages/generator/.env.local or .env (see
// env.ts).

import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { Game, Scene } from "@esquisse/engine";
import { keptArt } from "./art.ts";
import { apiKey } from "./env.ts";
import { seenLandmarks, viewOf, viewWords } from "./greybox.ts";
import { artOption } from "./options.ts";
import { format, gameDir, ID, sceneDir } from "./registry.ts";
import { json, paintScene, session } from "./session.ts";
import { baseWriter, FORMATS, type Orientation } from "./write-scene.ts";

const USAGE =
  'Usage: pnpm generate-scene <game> <id> portrait|landscape "brief" [--art <id>|"direction"]';
const argv = process.argv.slice(2);
const artOverride = artOption(argv, USAGE);
const [game, id, ...args] = argv;
if (game === undefined || id === undefined) throw new Error(USAGE);
// Both ids are folders, URLs and names in the registries' imports.
for (const i of [game, id]) if (!ID.test(i)) throw new Error(`Invalid id: ${i} (kebab-case)`);
const [orientation, brief, ...rest] = args;
if (orientation === undefined || !Object.hasOwn(FORMATS, orientation)) {
  throw new Error(`The orientation comes first, portrait or landscape.\n${USAGE}`);
}
if (brief === undefined) throw new Error(`The brief is missing, in quotes.\n${USAGE}`);
if (rest.length > 0) throw new Error(`Only one brief, in quotes.\n${USAGE}`);
const FORMAT = FORMATS[orientation as Orientation];

const DIR = sceneDir(game, id);
const GAME = join(gameDir(game), "world.json");
const SCENE = join(DIR, "scene.json");

// Both are checked before anything is paid for.
const anthropicKey = apiKey("ANTHROPIC_API_KEY");
const geminiKey = apiKey("GEMINI_API_KEY");

const author = session();
const { choose } = author;

const read = <T>(path: string): T | undefined =>
  existsSync(path) ? (JSON.parse(readFileSync(path, "utf8")) as T) : undefined;
const gameJson = read<Game>(GAME);
const previous = read<Scene>(SCENE);
const artDirection = artOverride ?? gameJson?.artDirection;

// The game's style: one for all the scenes generate-world painted.
const generation = gameJson?.generation;
const styles = new Set(
  (generation?.scenes ?? []).flatMap((s) => (s.style === undefined ? [] : [s.style])),
);
const [style] = styles;
// The scene as its game plans it, on its map: its viewpoint, its landmarks, its
// exits, where it is on the map, and its neighbors already painted, those its
// exits lead to or come from.
const plan = generation?.scenes.find((s) => s.id === id);
const onMap = generation?.world !== undefined && plan !== undefined;
const neighbors = onMap
  ? (generation?.scenes ?? []).filter(
      (n) =>
        n.background !== undefined &&
        n.id !== id &&
        ((plan.exits ?? []).some((e) => e.to === n.id) || (n.exits ?? []).some((e) => e.to === id)),
    )
  : [];
const where = generation?.map?.places[id]?.where;
// Its view of the game's layout, in the orientation it is painted in: what is
// seen from it, and its image, none for an inside.
const layout = onMap ? generation.layout : undefined;
const view = layout === undefined ? undefined : await viewOf(layout, id, orientation);
const viewed = layout === undefined ? undefined : viewWords(layout, id, view?.seen, plan?.exits);
// The landmarks seen are the layout's, whatever the plan said.
const placed =
  plan !== undefined && view !== undefined
    ? { ...plan, landmarks: seenLandmarks(view.seen) }
    : plan;
const context =
  gameJson?.brief !== undefined && styles.size === 1 && style !== undefined
    ? {
        brief: gameJson.brief,
        style,
        ...(onMap
          ? {
              world: generation.world,
              scene: placed,
              neighbors,
              ...(where !== undefined ? { where } : {}),
              ...(viewed !== undefined
                ? {
                    layout: {
                      words: viewed,
                      ...(view !== undefined ? { image: view.image.toString("base64") } : {}),
                    },
                  }
                : {}),
            }
          : {}),
      }
    : undefined;
// false: no opening, as the scene had, or as the game's plan has it.
const opening =
  previous !== undefined
    ? previous.opening
    : gameJson?.generation?.scenes.find((s) => s.id === id)?.opening;

if (previous !== undefined) {
  const answer = await choose(`The scene "${id}" exists: start it over, losing it?`, {
    o: "oui",
    n: "non",
  });
  if (answer === "n") process.exit(0);
  rmSync(DIR, { recursive: true, force: true });
}
// A new game starts in its first scene; its title is to be written by hand.
if (!existsSync(GAME)) {
  mkdirSync(gameDir(game), { recursive: true });
  const newGame: Game = {
    ...keptArt(artDirection),
    title: game,
    start: id,
    links: {},
  };
  writeFileSync(GAME, json(newGame));
  format([GAME]);
  console.log(`New game "${game}", starting in "${id}": its title is in ${GAME}`);
}

if (context !== undefined) console.log(`Within the game "${game}": its brief and its style`);
if (context?.world !== undefined)
  console.log(
    `On its map${where !== undefined ? `, ${where}` : ""}${neighbors.length > 0 ? `, next to ${neighbors.map((n) => n.id).join(", ")}` : ""}`,
  );
if (context?.layout !== undefined)
  console.log(
    view !== undefined
      ? "Painted over its view of the game's layout"
      : "An inside: placed in the game's layout, painted without a view of it",
  );
if (opening === false) console.log(`"${id}" has no opening`);
if (artDirection !== undefined)
  console.log(
    `Art direction${artOverride !== undefined ? "" : " of the game"}: ${artDirection.label ?? "the author's own"}`,
  );
// The game's model for a scene of its plan.
const model = plan !== undefined ? generation?.textModel : undefined;
const writer = baseWriter(anthropicKey, FORMAT, context, model, artDirection);
const painted = await paintScene({
  session: author,
  geminiKey,
  game,
  id,
  format: FORMAT,
  brief,
  writer,
  opening,
  ...(context?.layout !== undefined && view !== undefined ? { layout: view.image } : {}),
});
if (painted === undefined) process.exit(0);
author.close();
// A scene of the plan keeps there what was painted, for the scenes painted
// after it, its neighbors.
if (plan !== undefined && existsSync(GAME)) {
  const current = JSON.parse(readFileSync(GAME, "utf8")) as Game;
  const scenes = (current.generation?.scenes ?? []).map((s) =>
    s.id !== id
      ? s
      : {
          ...s,
          ...(context?.layout !== undefined && view !== undefined
            ? { landmarks: seenLandmarks(view.seen) }
            : {}),
          ...(painted.changes.length > 0 ? { changes: painted.changes } : {}),
          title: painted.scene.title,
          intro: painted.scene.intro,
          style: painted.scene.style,
          light: painted.scene.light,
          background: painted.scene.background.prompt,
        },
  );
  if (current.generation !== undefined) {
    writeFileSync(GAME, json({ ...current, generation: { ...current.generation, scenes } }));
    format([GAME]);
  }
}
console.log(`✓ ${painted.scene.title}: /game/${game}/scene/${id}, run pnpm dev to see it`);
