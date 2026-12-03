// Removes a scene entirely: its texts and positions, its converted images and
// its originals, then lists the remaining scenes for both apps (see registry.ts).
// Its game forgets it too (world.json): its links from and to it, and its
// place in the plan (generation.scenes), on its map and in its layout, with the planned exits
// leading to it, so the studio no longer offers to paint it.
//
//   pnpm remove-scene <game> <id> [--yes]
//
// Asks before deleting anything, unless --yes is given. A scene already
// deleted but still named by its game's plan or links is removed from them.

import { existsSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join, relative } from "node:path";
import { createInterface } from "node:readline/promises";
import type { Game } from "@esquisse/engine";
import { format, gameDir, ID, sceneDir, writeRegistries } from "./registry.ts";
import { json } from "./session.ts";

const ROOT = join(import.meta.dirname, "../../..");

const [game, id, ...args] = process.argv.slice(2);
if (game === undefined || id === undefined)
  throw new Error("Usage: pnpm remove-scene <game> <id> [--yes]");
// Checked as in generate-scene.ts: the ids must not reach outside their folders.
for (const i of [game, id]) if (!ID.test(i)) throw new Error(`Invalid id: ${i} (kebab-case)`);
for (const a of args) if (a !== "--yes") throw new Error(`Unknown argument: ${a}`);

const GAME = join(gameDir(game), "world.json");
const gameJson = existsSync(GAME) ? (JSON.parse(readFileSync(GAME, "utf8")) as Game) : undefined;

// The game without the scene: no links from or to it, no place in the plan.
const forget = (g: Game): Game => {
  const links: Game["links"] = {};
  for (const [from, exits] of Object.entries(g.links)) {
    if (from === id) continue;
    const kept = Object.fromEntries(Object.entries(exits).filter(([, to]) => to !== id));
    if (Object.keys(kept).length > 0) links[from] = kept;
  }
  if (g.generation === undefined) return { ...g, links };
  const scenes = g.generation.scenes
    .filter((s) => s.id !== id)
    .map(({ back, ...s }) => ({
      ...s,
      ...(s.exits === undefined ? {} : { exits: s.exits.filter((e) => e.to !== id) }),
      ...(back === undefined || back === id ? {} : { back }),
    }));
  const map = g.generation.map;
  const places = map === undefined ? undefined : { ...map.places };
  if (places !== undefined) delete places[id];
  const layout = g.generation.layout;
  const views = layout === undefined ? undefined : { ...layout.views };
  if (views !== undefined) delete views[id];
  return {
    ...g,
    links,
    generation: {
      ...g.generation,
      ...(map !== undefined && places !== undefined ? { map: { ...map, places } } : {}),
      ...(layout !== undefined && views !== undefined ? { layout: { ...layout, views } } : {}),
      scenes,
    },
  };
};
const forgotten = gameJson === undefined ? undefined : forget(gameJson);
const named = gameJson !== undefined && json(forgotten) !== json(gameJson);

const folders = [sceneDir(game, id)].filter((f) => existsSync(f));
if (folders.length === 0 && !named) throw new Error(`No scene "${id}" in "${game}"`);

console.log(
  `Removing the scene "${id}":\n  ${[
    ...folders.map((f) => relative(ROOT, f)),
    ...(named ? [`its links and its plan in ${relative(ROOT, GAME)}`] : []),
  ].join("\n  ")}`,
);
if (!args.includes("--yes")) {
  const rl = createInterface({ input: process.stdin, output: process.stdout });
  const answer = await rl.question("Remove it? [y/N] ");
  rl.close();
  if (!/^y(es)?$/i.test(answer.trim())) {
    console.log("Nothing removed.");
    process.exit(0);
  }
}

for (const f of folders) rmSync(f, { recursive: true });
if (named) {
  writeFileSync(GAME, json(forgotten));
  format([GAME]);
}
const listed = writeRegistries().find((g) => g.id === game);
console.log(
  `✓ Removed. Scenes of "${game}" listed for both apps: ${listed?.scenes.join(", ") || "none"}`,
);
if (gameJson?.start === id) console.log(`The game still starts in "${id}": change its start.`);
// Its painted neighbours may still have an exit to it, now closed.
console.log(`Run pnpm check-world ${game} to see what in the game still names it.`);
