// Writes a custom animation of a scene's background with Claude (see
// animate.ts), as the studio asks for it, in its console:
//
//   pnpm animate-scene <game> <scene> <request> [<change>…] [--from <file>]
//
// The requests: what was asked first, then each change. --from: a JSON file
// with the animation as it is ({ label, what, shader }), written again from it
// for the last change. It shows the animation over the painting at a few
// moments, then gives it: to the studio, which adds it to the scene as it is
// edited, on trial; in the terminal, printed as JSON. Nothing is saved. Needs
// ANTHROPIC_API_KEY (see env.ts).

import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { type Animation, animationFrames, writeAnimation } from "./animate.ts";
import { show } from "./paint.ts";
import { ID, sceneDir } from "./registry.ts";
import { inStudio, toStudio } from "./studio.ts";

const USAGE = "Usage: pnpm animate-scene <game> <scene> <request> [<change>…] [--from <file>]";
const argv = process.argv.slice(2);
const at = argv.indexOf("--from");
const from = at === -1 ? undefined : argv[at + 1];
if (at !== -1) argv.splice(at, 2);
const [game, scene, ...requests] = argv;
if (game === undefined || scene === undefined || requests.length === 0) throw new Error(USAGE);
for (const i of [game, scene]) if (!ID.test(i)) throw new Error(`Invalid id: ${i} (kebab-case)`);
if (from !== undefined && requests.length < 2) throw new Error("--from needs a change to make");

const dir = sceneDir(game, scene);
const original = join(dir, "sources", "fond.jpg");
const still = join(dir, "fond.webp");
const path = existsSync(original) ? original : still;
if (!existsSync(path)) throw new Error(`No background for ${game}/${scene}`);
const background = readFileSync(path);
const current =
  from === undefined ? undefined : (JSON.parse(readFileSync(from, "utf8")) as Animation);

console.log(`Animating ${game}/${scene}, from ${path.slice(dir.length + 1)}.`);
console.log(`Asked: ${requests[0]}`);
for (const change of requests.slice(1)) console.log(`Then: ${change}`);
if (current !== undefined) console.log(`Written again from « ${current.label} ».`);

const animation = await writeAnimation({ background, requests, current });

// Its moments: at the start, then 2 and 5 seconds in.
const TIMES = [0, 2, 5];
console.log(`\nOver the painting at ${TIMES.join(", ")} s:`);
show(`animation-${scene}`, await animationFrames(background, animation.shader, TIMES));
console.log(`\nIts shader:\n${animation.shader}\n`);
if (inStudio) {
  process.stdout.write(toStudio({ type: "animation", animation }));
  console.log("Added to the scene in the studio, on trial: ▶ Play scene to see it move.");
} else console.log(JSON.stringify(animation, null, 2));
