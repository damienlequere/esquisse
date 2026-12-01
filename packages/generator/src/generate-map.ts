// Draws a game's map from its first scene, with its author, in the terminal:
//
//   pnpm generate-map <game> [--model <id>]
//
// As pnpm generate-world proposes once the first scene is validated (see
// map.ts): for a game made by it, whose first scene is painted and no other
// one yet, the map then being drawn again from it. --model is the Claude model
// that writes the map, the game's own (its generation's textModel) by default.
// Needs ANTHROPIC_API_KEY and GEMINI_API_KEY (see env.ts).

import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { Game } from "@esquisse/engine";
import { apiKey } from "./env.ts";
import { makeMap, mapBlocker } from "./map.ts";
import { option } from "./options.ts";
import { gameDir, ID } from "./registry.ts";
import { session } from "./session.ts";
import { checkModel, TEXT_MODEL } from "./write-scene.ts";

const USAGE = "Usage: pnpm generate-map <game> [--model <id>]";
const argv = process.argv.slice(2);
const modelOption = option(argv, "--model", USAGE);
const [game, ...rest] = argv;
if (game === undefined || rest.length > 0) throw new Error(USAGE);
if (!ID.test(game)) throw new Error(`Invalid id: ${game} (kebab-case)`);

const blocker = mapBlocker(game);
if (blocker !== undefined) throw new Error(blocker);
const gameJson = JSON.parse(readFileSync(join(gameDir(game), "world.json"), "utf8")) as Game;
const model = modelOption ?? gameJson.generation?.textModel ?? TEXT_MODEL;

// Both are checked before anything is paid for.
const anthropicKey = apiKey("ANTHROPIC_API_KEY");
const geminiKey = apiKey("GEMINI_API_KEY");
await checkModel(anthropicKey, model);

const author = session();
const made = await makeMap({
  session: author,
  anthropicKey,
  geminiKey,
  game,
  model,
  ...(gameJson.artDirection !== undefined ? { art: gameJson.artDirection } : {}),
});
author.close();
if (made)
  console.log(
    `\nNext: paint the scenes next to "${gameJson.start}", from the map (the game's page in the studio, or pnpm generate-scene).`,
  );
