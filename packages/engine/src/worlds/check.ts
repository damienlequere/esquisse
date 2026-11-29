// A game's world.json checked against its scenes, as pnpm check-world and the
// studio check it (packages/generator/src/check-world.ts, apps/studio): what
// would break it is an error, what is only odd a warning. Plain data in, plain
// data out: the scenes are read by whoever calls it.

import type { Items } from "../scenes/items.ts";
import type { Scene } from "../scenes/types.ts";
import type { Game } from "./types.ts";

export type Report = { errors: string[]; warnings: string[] };

const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v);

// What is wrong with the shape of a world.json, if anything.
const shapeErrors = (game: unknown): string[] => {
  if (!isRecord(game)) return ["world.json is not an object"];
  const errors: string[] = [];
  if (typeof game.title !== "string") errors.push(`"title" must be a string`);
  if (typeof game.start !== "string") errors.push(`"start" must be a scene's id`);
  if (!isRecord(game.links)) errors.push(`"links" must be { scene: { exit: scene } }`);
  else
    for (const [from, exits] of Object.entries(game.links)) {
      if (!isRecord(exits)) errors.push(`links.${from} must be { exit: scene }`);
      else
        for (const [exit, to] of Object.entries(exits))
          if (typeof to !== "string") errors.push(`links.${from}.${exit} must be a scene's id`);
    }
  return errors;
};

// A scene's exits, by name, each with what offers it: an object's action, or
// the back button.
export const sceneExits = (scene: Scene) => {
  const exits = new Map<string, string>();
  if (scene.back !== undefined) exits.set(scene.back, "the back button");
  for (const object of scene.objects)
    for (const action of object.actions ?? [])
      if (action.exit !== undefined && !exits.has(action.exit))
        exits.set(action.exit, `« ${action.label} » on ${object.id}`);
  return exits;
};

// The flags a scene's actions raise and require, each with where.
const flagsOf = (id: string, scene: Scene) => {
  const sets: [string, string][] = [];
  const requires: [string, string][] = [];
  for (const object of scene.objects)
    for (const action of object.actions ?? []) {
      const where = `${id}: « ${action.label} » on ${object.id}`;
      if (action.sets !== undefined) sets.push([action.sets, where]);
      if (action.requires !== undefined) requires.push([action.requires, where]);
    }
  return { sets, requires };
};

// The checks of one game, from its world.json as read, its scenes as they are on
// disk (by id, those that exist), those the apps list, and its items.
export const checkGame = (
  raw: unknown,
  scenes: Record<string, Scene>,
  listed: Set<string>,
  items: Items,
): Report => {
  const errors = shapeErrors(raw);
  const warnings: string[] = [];
  if (errors.length > 0) return { errors, warnings };
  const game = raw as Game;

  // The scenes it names: each must exist, and be listed for the apps.
  const named = new Set([
    game.start,
    ...Object.keys(game.links),
    ...Object.values(game.links).flatMap(Object.values),
  ]);
  for (const id of named) {
    if (!(id in scenes)) errors.push(`No scene « ${id} » in the game (scenes/${id})`);
    else if (!listed.has(id))
      errors.push(`« ${id} » is not complete: the apps do not list it (pnpm generate-scene)`);
  }
  for (const id of Object.keys(scenes))
    if (!named.has(id)) warnings.push(`« ${id} » is in no link: it is only played alone`);

  // What the objects hold is in the game's items.
  for (const [id, scene] of Object.entries(scenes))
    for (const object of scene.objects)
      for (const item of object.contents ?? [])
        if (!Object.hasOwn(items, item))
          errors.push(`${id}: ${object.id} holds « ${item} », not in the game's items`);

  // Each link leaves from an exit its scene has.
  for (const [from, links] of Object.entries(game.links)) {
    const scene = scenes[from];
    if (scene === undefined) continue;
    const exits = sceneExits(scene);
    for (const [exit, to] of Object.entries(links))
      if (!exits.has(exit))
        errors.push(
          `${from}: no exit « ${exit} » to link to « ${to} » (an action's exit, or back)`,
        );
  }

  // The scenes reached from the first, by its links.
  const reached = new Set<string>();
  const next = [game.start];
  for (let id = next.pop(); id !== undefined; id = next.pop()) {
    if (reached.has(id) || !(id in scenes)) continue;
    reached.add(id);
    next.push(...Object.values(game.links[id] ?? {}));
  }
  for (const id of named)
    if (id in scenes && !reached.has(id))
      warnings.push(`« ${id} » cannot be reached from « ${game.start} »`);

  // Every exit of a scene reached is linked, or stays closed.
  for (const id of reached) {
    const scene = scenes[id];
    if (scene === undefined) continue;
    for (const [exit, by] of sceneExits(scene))
      if (game.links[id]?.[exit] === undefined)
        warnings.push(`${id}: the exit « ${exit} » (${by}) is not linked: it stays closed`);
  }

  // A flag required is raised somewhere the player can go; one raised is
  // required somewhere.
  const sets = new Map<string, string>();
  const requires = new Map<string, string>();
  for (const id of reached) {
    const scene = scenes[id];
    if (scene === undefined) continue;
    const flags = flagsOf(id, scene);
    for (const [flag, where] of flags.sets) if (!sets.has(flag)) sets.set(flag, where);
    for (const [flag, where] of flags.requires) if (!requires.has(flag)) requires.set(flag, where);
  }
  for (const [flag, where] of requires)
    if (!sets.has(flag))
      errors.push(`${where} requires « ${flag} », which nothing in the game raises`);
  for (const [flag, where] of sets)
    if (!requires.has(flag)) warnings.push(`${where} raises « ${flag} », which nothing requires`);

  return { errors, warnings };
};
