// Draws a game's travel map, the one the game shows, with its author, in the
// terminal:
//
//   pnpm generate-travel-map <game> [--style "…"]
//
// As pnpm generate-map and generate-world do right after the painted map is
// validated (see travel-map.ts): for a game that has its map, painted over its
// layout, whatever its scenes painted since; drawn again for one that has it.
// --style draws it in another style than the paper map's (see travelPrompt).
// Needs GEMINI_API_KEY (see env.ts).

import { apiKey } from "./env.ts";
import { ID } from "./registry.ts";
import { session } from "./session.ts";
import { makeTravelMap, travelMapBlocker } from "./travel-map.ts";

const USAGE = 'Usage: pnpm generate-travel-map <game> [--style "…"]';
const [game, flag, given, ...rest] = process.argv.slice(2);
if (game === undefined || rest.length > 0) throw new Error(USAGE);
if (flag !== undefined && (flag !== "--style" || given === undefined || given.trim() === ""))
  throw new Error(USAGE);
const style = given?.trim();
if (!ID.test(game)) throw new Error(`Invalid id: ${game} (kebab-case)`);

const blocker = travelMapBlocker(game);
if (blocker !== undefined) throw new Error(blocker);
const geminiKey = apiKey("GEMINI_API_KEY");

const author = session();
const made = await makeTravelMap({ session: author, geminiKey, game, style });
author.close();
if (!made) console.log(`Passed: the game shows its painted map (carte.webp).`);
