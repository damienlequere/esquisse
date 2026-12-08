// A game's map, made with its author from its first scene once painted: by pnpm
// generate-world right after that scene is validated, or by pnpm generate-map.
//
// Claude looks at the first scene's painting and writes the map: its prompt
// for Gemini, and every scene of the game as a place on it, the first one
// included, each with its viewpoint, its brief, its landmarks and its exits
// (see mapWriter in write-game.ts). The plan is checked as generate-world's was
// (see planErrors) and sent back until it is; the author validates it or asks
// for a change.
//
// The plan validated, Claude writes the game's layout (see layoutWriter, and
// layout.ts): the world as simple shapes, its ground, its buildings as boxes,
// its landmarks, its roads, its sun and its moon, and where each scene is seen
// from. It is checked (see layoutProblems), and shown as it is, grey volumes:
// from above with its names, and from each scene's viewpoint (see greybox.ts).
// The author validates it or asks for a change. From then on it is what
// everything is generated from.
//
// Gemini then paints the map over the layout seen from above, north up, with
// the first scene's image as its reference for the technique and the palette;
// each place is where the layout has it, and the render shows them. The author
// validates it, has it painted again, asks for a change (to the plan, written
// again, which the layout then follows), or quits.
//
// What is validated is saved at once: carte.webp in the game's folder (the map
// of the ring menu, listed for both apps), its original in sources/carte.jpg,
// and in world.json's generation the layout, the map (its prompt, its changes,
// its places) and the scenes of the plan, the first one's exits included, the
// others with the landmarks seen from them in the layout. The next scenes are
// painted from it, one by one, each from the places next to those painted (pnpm
// generate-scene, or the map in the studio).
//
// The travel map is then drawn from it, the one the game shows (see
// travel-map.ts); a travel map drawn from an earlier map is removed first.

import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type {
  ArtDirection,
  Game,
  GameMap,
  GeneratedScene,
  Layout,
  MapPlace,
  Scene,
} from "@esquisse/engine";
import sharp from "sharp";
import { generateImage } from "./gemini.ts";
import {
  allSeen,
  groundPlan,
  layoutSheet,
  placeOnMap,
  type Seen,
  seenLandmarks,
} from "./greybox.ts";
import { compass, dayLight, layoutProblems, lightWords } from "./layout.ts";
import { IMAGE_MODEL, show } from "./paint.ts";
import { format, gameDir, sceneDir, writeRegistries } from "./registry.ts";
import { json, type Session } from "./session.ts";
import { dropTravelMap, makeTravelMap } from "./travel-map.ts";
import { layoutWriter, type MapPlan, mapWriter, planErrors } from "./write-game.ts";
import { TEXT_MODEL, zoneWords } from "./write-scene.ts";

// An image as Claude sees it: at most 1568 pixels on its longest side, its
// size known, for what it finds to be read back as fractions of the image.
const LONGEST = 1568;
const forClaude = async (image: Buffer) => {
  const { data, info } = await sharp(image)
    .resize(LONGEST, LONGEST, { fit: "inside", withoutEnlargement: true })
    .jpeg({ quality: 90 })
    .toBuffer({ resolveWithObject: true });
  return { data: data.toString("base64"), width: info.width, height: info.height };
};

export const showMapPlan = (plan: MapPlan) => {
  console.log(`\nLa carte : ${plan.prompt}\n`);
  for (const [i, s] of plan.scenes.entries()) {
    const opening = s.opening ? ", avec ouverture" : "";
    const first = i === 0 ? ", déjà peinte" : "";
    console.log(`${i + 1}. ${s.id} — ${s.name}, ${s.where} (${s.orientation}${opening}${first})`);
    console.log(`   Point de vue : ${s.viewpoint}`);
    if (i > 0) console.log(`   Décor : ${s.brief}`);
    if (s.landmarks.length > 0)
      console.log(`   Repères : ${s.landmarks.map((l) => `${l.id} (${l.where})`).join(" ; ")}`);
    for (const e of s.exits) {
      const marks = [e.id === s.back ? "retour" : "", e.oneWay ? "sans retour" : ""].filter(
        Boolean,
      );
      const tail = marks.length > 0 ? ` [${marks.join(", ")}]` : "";
      console.log(`   → ${e.to} « ${e.label} » par ${e.threshold} (${zoneWords(e.zone)})${tail}`);
    }
  }
  console.log();
};

// The map, painted square, after the first scene, over the layout seen from
// above.
const paintMap = (key: string, style: string, prompt: string, reference: Buffer, plan: Buffer) =>
  generateImage(key, {
    model: IMAGE_MODEL,
    prompt: [
      "Une carte illustrée vue de dessus, le nord en haut, peinte comme les décors du jeu dont la première image jointe est une scène : la même technique, la même palette, la même lumière, mais vue d'en haut, comme une carte. Aucun texte, aucune lettre, aucun chiffre, aucun pictogramme, ni rose des vents, ni légende, ni cadre.",
      "La seconde image jointe est le plan du monde en volumes gris, vu de dessus, le nord en haut, au même cadrage que la carte. La carte le suit exactement : le relief et ses pentes, chaque route, chaque étendue d'eau, chaque bâtiment et chaque repère sont à la même place, à la même taille et tournés de même. Elle n'en garde ni les aplats gris ni les contours : tout est peint, avec ses matières.",
      style,
      prompt,
      "Format carré.",
    ].join("\n"),
    references: [
      { mimeType: "image/jpeg", data: reference },
      { mimeType: "image/jpeg", data: plan },
    ],
    aspectRatio: "1:1",
    imageSize: "2K",
  });

// ── The layout, written from the plan ────────────────────────────────────────

// A layout and what each scene sees of it.
type Drawn = { layout: Layout; seen: Record<string, Seen[] | undefined> };

// The layout checked, and sent back to Claude while something is wrong with
// it; what is only odd after two tries is left to its author.
const checked = async (
  writer: ReturnType<typeof layoutWriter>,
  written: Layout,
  plan: MapPlan,
  world: Parameters<typeof layoutProblems>[1]["world"],
): Promise<Drawn> => {
  let layout = written;
  for (let attempt = 0; ; attempt++) {
    const { errors, warnings } = layoutProblems(layout, { world, scenes: plan.scenes });
    const seen = errors.length === 0 ? await allSeen(layout, plan.scenes) : {};
    // The first scene is painted: its view shows the landmarks its image does.
    const first = plan.scenes[0];
    if (errors.length === 0 && first !== undefined && layout.views[first.id]?.inside === undefined)
      for (const l of first.landmarks)
        if (!seen[first.id]?.some((s) => s.kind === "landmark" && s.id === l.id))
          warnings.push(
            `« ${first.id} », déjà peinte, montre le repère « ${l.id} » (${l.where}), que sa vue du plan en volumes ne montre pas`,
          );
    // A view is not a wall a metre away.
    for (const s of plan.scenes) {
      const wall = seen[s.id]?.find((i) => i.kind !== "road" && i.share > 0.5 && i.far < 4);
      if (wall !== undefined)
        warnings.push(
          `la vue de « ${s.id} » est bouchée par « ${wall.id} », à ${wall.far.toFixed(1)} m, sur ${Math.round(wall.share * 100)} % de l'image`,
        );
    }
    if (errors.length === 0 && (warnings.length === 0 || attempt >= 2)) {
      for (const w of warnings) console.log(`  ⚠ ${w}`);
      return { layout, seen };
    }
    const problems = [...errors, ...warnings];
    if (attempt === 3) throw new Error(`The layout is still not valid: ${errors.join(" ; ")}`);
    console.log(`The layout is not right (${problems.join(" ; ")}): asking again.`);
    layout = await writer.revise(`Corrige le plan en volumes : ${problems.join(" ; ")}.`);
  }
};

const showLayout = ({ layout, seen }: Drawn, plan: MapPlan) => {
  const at = (p: { x: number; y: number }) => `(${Math.round(p.x)} ; ${Math.round(p.y)})`;
  console.log(
    `\nLe plan en volumes : un carré de ${Math.round(layout.side)} m, ${layout.ground.length} formes de relief, ${layout.buildings.length} bâtiments, ${layout.roads.length} routes, ${layout.water.length} eaux`,
  );
  for (const [name, body] of [
    ["Soleil", layout.sun],
    ["Lune", layout.moon],
  ] as const)
    console.log(
      `  ${name} : vers ${compass(body.azimuth)}, à ${Math.round(body.elevation)}° au-dessus de l'horizon`,
    );
  for (const id of new Set(layout.landmarks.map((l) => l.id))) {
    const shapes = layout.landmarks.filter((l) => l.id === id);
    const top = Math.max(...shapes.map((l) => l.base + l.height));
    const [first] = shapes;
    if (first !== undefined)
      console.log(`  ◆ ${id} : ${at(first.at)}, ${Math.round(top)} m de haut`);
  }
  const { body, name } = dayLight(layout);
  for (const [i, s] of plan.scenes.entries()) {
    const view = layout.views[s.id];
    if (view === undefined) continue;
    const inside = view.inside !== undefined ? `, dans ${view.inside}` : "";
    console.log(
      `${i + 1}. ${s.id} — ${at(view.at)}, le regard vers ${compass(view.heading)} (${Math.round(view.heading)}°)${inside}`,
    );
    const marks = seenLandmarks(seen[s.id] ?? []);
    if (view.inside === undefined)
      console.log(
        `   Repères vus : ${marks.length === 0 ? "aucun" : marks.map((l) => `${l.id} (${l.where})`).join(" ; ")}`,
      );
    console.log(`   ${lightWords(view, body, name)}`);
  }
  console.log();
};

// The map with its places: a dot each, the first one filled, with its id.
const SIDE = 1600;
const renderMap = async (map: Buffer, places: Record<string, MapPlace>, first: string) => {
  const marks = Object.entries(places)
    .map(([id, p]) => {
      const x = Math.round(p.x * SIDE);
      const y = Math.round(p.y * SIDE);
      const fill = id === first ? "#fff" : "none";
      return `<circle cx="${x}" cy="${y}" r="14" fill="${fill}" stroke="#fff" stroke-width="5"/>
  <circle cx="${x}" cy="${y}" r="19" fill="none" stroke="#000" stroke-opacity="0.6" stroke-width="3"/>
  <rect x="${x + 24}" y="${y - 17}" width="${id.length * 15 + 16}" height="34" fill="#000" fill-opacity="0.7"/>
  <text x="${x + 32}" y="${y + 8}" font-size="26" font-family="sans-serif" font-weight="bold" fill="#fff">${id}</text>`;
    })
    .join("\n  ");
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${SIDE}" height="${SIDE}">\n  ${marks}\n</svg>`;
  return sharp(map)
    .resize(SIDE, SIDE, { fit: "fill" })
    .composite([{ input: Buffer.from(svg) }])
    .jpeg({ quality: 85 })
    .toBuffer();
};

// ── The map, made with its author ────────────────────────────────────────────

type MakeMap = {
  session: Session;
  anthropicKey: string;
  geminiKey: string;
  game: string;
  model?: string;
  art?: ArtDirection;
};

const read = <T>(path: string): T => JSON.parse(readFileSync(path, "utf8")) as T;

// Why a game cannot have its map drawn now, if it cannot: it needs its world
// and its first scene painted, and no other scene painted yet, the plan being
// written again from the first one.
export const mapBlocker = (game: string) => {
  const file = join(gameDir(game), "world.json");
  if (!existsSync(file)) return `No game "${game}" (content/worlds/${game})`;
  const g = read<Game>(file);
  if (g.generation?.world === undefined)
    return `"${game}" has no world in its plan: only a game made by pnpm generate-world has one.`;
  if (!existsSync(join(sceneDir(game, g.start), "scene.json")))
    return `"${game}" starts in "${g.start}", which is not painted yet.`;
  const others = g.generation.scenes.filter(
    (s) => s.id !== g.start && existsSync(join(sceneDir(game, s.id), "scene.json")),
  );
  if (others.length > 0)
    return `"${game}" has scenes painted besides its first one (${others.map((s) => s.id).join(", ")}): its map is drawn from the first one alone.`;
  return undefined;
};

// The map made, validated and saved (true), or the author quit (false).
export const makeMap = async ({
  session,
  anthropicKey,
  geminiKey,
  game,
  model = TEXT_MODEL,
  art,
}: MakeMap) => {
  const blocker = mapBlocker(game);
  if (blocker !== undefined) throw new Error(blocker);
  const GAME = join(gameDir(game), "world.json");
  const gameJson = read<Game>(GAME);
  const generation = gameJson.generation as NonNullable<Game["generation"]>;
  const world = generation.world as NonNullable<typeof generation.world>;
  const start = gameJson.start;
  const dir = sceneDir(game, start);
  const scene = read<Scene>(join(dir, "scene.json"));
  const planned = generation.scenes.find((s) => s.id === start);
  const original = join(dir, "sources", "fond.jpg");
  const background = readFileSync(existsSync(original) ? original : join(dir, "fond.webp"));
  const reference = await sharp(background).jpeg({ quality: 90 }).toBuffer();
  const style = planned?.style ?? scene.style;

  const count = generation.sceneCount;
  const writer = mapWriter(anthropicKey, model, art, count);
  const layouts = layoutWriter(anthropicKey, model);
  const seenByClaude = (await forClaude(background)).data;
  const first = {
    id: start,
    orientation: planned?.orientation ?? (scene.imageRatio === "16:9" ? "landscape" : "portrait"),
    opening: scene.opening !== false,
    viewpoint: planned?.viewpoint ?? "",
    brief: planned?.brief ?? scene.brief ?? "",
    landmarks: planned?.landmarks ?? [],
    title: scene.title,
    intro: scene.intro,
    background: scene.background.prompt,
  };
  console.log("Writing the map from the first scene…");
  let plan = await writer.write({
    brief: gameJson.brief ?? "",
    title: gameJson.title,
    world,
    first,
    image: seenByClaude,
  });
  const changes: string[] = [];
  let drawn: Drawn | undefined;
  const layoutChanges: string[] = [];

  for (;;) {
    // The plan, checked, then validated.
    for (let attempt = 0; ; attempt++) {
      const errors = planErrors({ world, scenes: plan.scenes });
      if (plan.scenes[0]?.id !== start)
        errors.push(`la première scène est « ${start} », déjà peinte, et vient en premier`);
      if (count !== undefined && plan.scenes.length !== count)
        errors.push(
          `le plan a ${plan.scenes.length} scènes, il en faut exactement ${count}, la première comprise`,
        );
      if (errors.length === 0) break;
      if (attempt === 3) throw new Error(`The map is still not valid: ${errors.join(" ; ")}`);
      console.log(`The map is not valid (${errors.join(" ; ")}): asking again.`);
      plan = await writer.revise(`Corrige la carte : ${errors.join(" ; ")}.`);
    }
    showMapPlan(plan);
    const answer = await session.choose("Le plan de la carte :", {
      v: "valider",
      m: "modifier",
      q: "quitter",
    });
    if (answer === "q") return false;
    if (answer === "m") {
      const change = await session.ask("Que changer ?\n> ");
      changes.push(change);
      plan = await writer.revise(change);
      continue;
    }

    // The layout, written from the plan, or brought up to a plan changed since,
    // then validated.
    console.log("Writing the layout from the plan…");
    drawn = await checked(
      layouts,
      drawn === undefined
        ? await layouts.write({
            brief: gameJson.brief ?? "",
            title: gameJson.title,
            world,
            plan,
            image: seenByClaude,
          })
        : await layouts.follow(plan),
      plan,
      world,
    );
    for (;;) {
      showLayout(drawn, plan);
      show(`${game}-plan`, await layoutSheet(drawn.layout, plan.scenes));
      const verdict = await session.choose("Le plan en volumes :", {
        v: "valider",
        m: "modifier",
        q: "quitter",
      });
      if (verdict === "q") return false;
      if (verdict === "v") break;
      const change = await session.ask("Que changer ?\n> ");
      layoutChanges.push(change);
      drawn = await checked(layouts, await layouts.revise(change), plan, world);
    }
    const { layout, seen } = drawn;
    const above = await groundPlan(layout);
    // Each place is where the layout has its scene seen from.
    const places: Record<string, MapPlace> = {};
    for (const s of plan.scenes) {
      const p = placeOnMap(layout, s.id);
      if (p !== undefined) places[s.id] = { name: s.name, where: s.where, ...p };
    }

    // The map, painted until validated.
    for (;;) {
      console.log("Painting the map over the layout…");
      const image = await paintMap(geminiKey, style, plan.prompt, reference, above);
      show(`${game}-carte`, await renderMap(image, places, start));
      const verdict = await session.choose("La carte :", {
        v: "valider",
        r: "repeindre",
        m: "modifier",
        q: "quitter",
      });
      if (verdict === "q") return false;
      if (verdict === "r") continue;
      if (verdict === "m") {
        const change = await session.ask("Que changer ?\n> ");
        changes.push(change);
        plan = await writer.revise(change);
        break;
      }
      const kept = { ...layout, ...(layoutChanges.length > 0 ? { changes: layoutChanges } : {}) };
      save(game, gameJson, plan, places, changes, image, kept, seen);
      await sharp(image)
        .resize(2048, 2048, { fit: "inside", withoutEnlargement: true })
        .webp({ quality: 88 })
        .toFile(join(gameDir(game), "carte.webp"));
      dropTravelMap(game);
      writeRegistries();
      console.log(`✓ Saved: the map of "${game}", ${plan.scenes.length} scenes planned on it`);
      // The map the game shows, drawn from it.
      await makeTravelMap({ session, geminiKey, game });
      return true;
    }
  }
};

const save = (
  game: string,
  gameJson: Game,
  plan: MapPlan,
  places: Record<string, MapPlace>,
  changes: string[],
  image: Buffer,
  layout: Layout,
  seen: Record<string, Seen[] | undefined>,
) => {
  const sources = join(gameDir(game), "sources");
  mkdirSync(sources, { recursive: true });
  writeFileSync(join(sources, "carte.jpg"), image);
  const generation = gameJson.generation as NonNullable<Game["generation"]>;
  const map: GameMap = {
    prompt: plan.prompt,
    ...(changes.length > 0 ? { changes } : {}),
    places,
  };
  const scenes: GeneratedScene[] = plan.scenes.map(
    ({ id, orientation, opening, viewpoint, brief, landmarks, exits, back }) => {
      // The first scene keeps what was painted, with its exits from the map.
      const before = generation.scenes.find((s) => s.id === id && id === gameJson.start);
      // The others see the landmarks the layout shows from them.
      const marks = seen[id];
      const fresh: GeneratedScene = {
        id,
        orientation,
        opening,
        brief,
        viewpoint,
        landmarks: marks === undefined ? landmarks : seenLandmarks(marks),
      };
      const { exits: _, back: __, ...kept } = before ?? fresh;
      return {
        ...kept,
        exits,
        ...(back !== null ? { back } : {}),
      };
    },
  );
  const file = join(gameDir(game), "world.json");
  writeFileSync(file, json({ ...gameJson, generation: { ...generation, map, layout, scenes } }));
  format([file]);
};
