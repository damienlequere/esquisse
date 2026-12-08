// Makes a new game with its author, in the terminal, from one brief, step by
// step:
//
//   pnpm generate-world <game> "brief" [--model <id>] [--art <id>|"direction"] [--scenes <n>]
//
// --scenes is how many scenes the game's plan has, the first one included,
// from 2 to 12, kept in world.json's generation (sceneCount): its map is drawn
// with that many. Without it, Claude plans four to six.
//
// --model is the Claude model that writes the game, claude-opus-5-5 by
// default; it is checked before anything is paid for, and kept for the scenes
// painted after (generation's textModel). --art is the images' direction, one
// of art.ts's by its id or a text of its own, in place of the default one
// (matte-painting), kept in world.json's artDirection for the scenes added
// later.
//
// 1. Claude writes, from the brief, the game's title, one style for all its
//    images, the world its scenes are viewpoints of (its setting, its
//    landmarks), and its first scene, where it starts: its id, its
//    orientation, whether it has an opening, its viewpoint, its own brief and
//    the landmarks seen from it. The author validates them or asks for a
//    change.
// 2. The first scene is painted as pnpm generate-scene paints one, written
//    within the game, and validated on its render, then saved at once.
// 3. The author is asked whether to draw the game's map from it (see map.ts):
//    the map and every scene of the game as a place on it, the first one with
//    its exits, found in its painting. Declined, it is drawn later with pnpm
//    generate-map.
// 4. The next scenes are painted from the map, each one when the player can
//    reach it, next to a scene painted (the game's page in the studio, or pnpm
//    generate-scene), then linked (pnpm link-world).
//
// world.json keeps the game's brief and, in "generation", how it was generated:
// the changes asked, the world, the map, and each scene's plan, then, once
// validated, what was painted, with the changes asked to it.
//
// The game must not exist: pnpm remove-world first. Needs ANTHROPIC_API_KEY and
// GEMINI_API_KEY, as pnpm generate-scene (see env.ts).

import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { Game, Generation } from "@esquisse/engine";
import { keptArt } from "./art.ts";
import { apiKey } from "./env.ts";
import { makeMap } from "./map.ts";
import { artOption, option, scenesOption } from "./options.ts";
import { IMAGE_MODEL } from "./paint.ts";
import { format, gameDir, ID } from "./registry.ts";
import { json, paintScene, session } from "./session.ts";
import { type Start, worldWriter } from "./write-game.ts";
import { baseWriter, checkModel, FORMATS, TEXT_MODEL } from "./write-scene.ts";

const USAGE =
  'Usage: pnpm generate-world <game> "brief" [--model <id>] [--art <id>|"direction"] [--scenes <n>]';
const argv = process.argv.slice(2);
const model = option(argv, "--model", USAGE) ?? TEXT_MODEL;
const artDirection = artOption(argv, USAGE);
const sceneCount = scenesOption(argv, USAGE);
const [game, brief, ...rest] = argv;
if (game === undefined || brief === undefined) throw new Error(USAGE);
if (!ID.test(game)) throw new Error(`Invalid id: ${game} (kebab-case)`);
if (rest.length > 0) throw new Error(`Only one brief, in quotes.\n${USAGE}`);

const GAME = join(gameDir(game), "world.json");
if (existsSync(gameDir(game))) {
  throw new Error(
    `The game "${game}" exists: pnpm remove-world ${game} first, or pnpm generate-scene to add a scene to it.`,
  );
}

// Both are checked before anything is paid for.
const anthropicKey = apiKey("ANTHROPIC_API_KEY");
const geminiKey = apiKey("GEMINI_API_KEY");
await checkModel(anthropicKey, model);

const author = session();

const showStart = ({ title, style, world, scene: s }: Start) => {
  console.log(`\n${title}\n\nStyle : ${style}\n\nMonde : ${world.setting}`);
  for (const l of world.landmarks) console.log(`  ◆ ${l.id} : ${l.description} (${l.where})`);
  const opening = s.opening ? ", avec ouverture" : "";
  console.log(`\nPremière scène : ${s.id} (${s.orientation}${opening}) — ${s.viewpoint}`);
  console.log(`   Décor : ${s.brief}`);
  if (s.landmarks.length > 0)
    console.log(`   Repères : ${s.landmarks.map((l) => `${l.id} (${l.where})`).join(" ; ")}`);
  console.log();
};

// ── 1. The world and the first scene ─────────────────────────────────────────

if (artDirection !== undefined)
  console.log(`Art direction: ${artDirection.label ?? "the author's own (--art)"}`);
const writer = worldWriter(anthropicKey, model, artDirection);
const changes: string[] = [];
let start = await writer.write(brief);
for (;;) {
  if (!ID.test(start.scene.id)) {
    console.log(`The id « ${start.scene.id} » is not kebab-case: asking again.`);
    start = await writer.revise(
      `L'id « ${start.scene.id} » n'est pas en minuscules, chiffres et tirets.`,
    );
    continue;
  }
  showStart(start);
  const answer = await author.choose("Le monde et la première scène :", {
    v: "valider",
    m: "modifier",
    q: "quitter",
  });
  if (answer === "v") break;
  if (answer === "q") process.exit(0);
  const change = await author.ask("Que changer ?\n> ");
  changes.push(change);
  start = await writer.revise(change);
}

const { id, orientation, opening, viewpoint, brief: sceneBrief, landmarks } = start.scene;
const planned = { id, orientation, opening, brief: sceneBrief, viewpoint, landmarks };
const generation: Generation = {
  command: "generate-world",
  date: new Date().toISOString().slice(0, 10),
  textModel: model,
  imageModel: IMAGE_MODEL,
  ...(changes.length > 0 ? { changes } : {}),
  ...(sceneCount !== undefined ? { sceneCount } : {}),
  world: start.world,
  scenes: [planned],
};
const gameJson: Game = {
  brief,
  ...keptArt(artDirection),
  title: start.title,
  start: id,
  links: {},
  generation,
};
const writeGame = () => {
  writeFileSync(GAME, json(gameJson));
  format([GAME]);
};
mkdirSync(gameDir(game), { recursive: true });
writeGame();
console.log(`New game "${game}", starting in "${id}": ${GAME}`);

// ── 2. The first scene, painted ──────────────────────────────────────────────

console.log(`\n── ${id} (${orientation})`);
const FORMAT = FORMATS[orientation];
const painted = await paintScene({
  session: author,
  geminiKey,
  game,
  id,
  format: FORMAT,
  brief: sceneBrief,
  writer: baseWriter(
    anthropicKey,
    FORMAT,
    { brief, style: start.style, world: start.world, scene: planned },
    model,
    artDirection,
  ),
  opening,
});
if (painted === undefined) {
  console.log(`Stopped: "${id}" not painted, its plan is in ${GAME} (pnpm generate-scene).`);
  process.exit(0);
}
Object.assign(planned, {
  ...(painted.changes.length > 0 ? { changes: painted.changes } : {}),
  title: painted.scene.title,
  intro: painted.scene.intro,
  style: painted.scene.style,
  light: painted.scene.light,
  background: painted.scene.background.prompt,
});
writeGame();

// ── 3. The map, from the first scene ─────────────────────────────────────────

const drawMap = await author.choose(`Dessiner la carte du jeu à partir de « ${id} » ?`, {
  o: "oui",
  n: "non",
});
const made =
  drawMap === "o" &&
  (await makeMap({
    session: author,
    anthropicKey,
    geminiKey,
    game,
    model,
    ...(artDirection !== undefined ? { art: artDirection } : {}),
  }));
author.close();

console.log(`\n✓ ${start.title}: /game/${game}, run pnpm dev to see it`);
console.log(
  made
    ? `  Next: paint the scenes next to "${id}", from the map (the game's page in the studio, or pnpm generate-scene), then pnpm link-world.`
    : `  Its map is not drawn: pnpm generate-map ${game} draws it from "${id}".`,
);
