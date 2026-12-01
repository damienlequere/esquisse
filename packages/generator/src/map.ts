// A game's map, made with its author from its first scene once painted: by pnpm
// generate-world right after that scene is validated, or by pnpm generate-map.
//
// Claude looks at the first scene's painting and writes the map: its prompt
// for Gemini, and every scene of the game as a place on it, the first one
// included, each with its viewpoint, its brief, its landmarks and its exits
// (see mapWriter in write-game.ts). The plan is checked as generate-world's was
// (see planErrors) and sent back until it is; the author validates it or asks
// for a change. Gemini then paints the map, seen from above, north up, with the
// first scene's image as its reference for the technique and the palette; Claude
// finds each place on it, and the render shows them. The author validates it,
// has it painted again, asks for a change (to the plan, written again), or
// quits.
//
// What is validated is saved at once: carte.webp in the game's folder (the map
// of the ring menu, listed for both apps), its original in sources/carte.jpg,
// and in world.json's generation the map (its prompt, its changes, its places)
// and the scenes of the plan, the first one's exits included. The next scenes
// are painted from it, one by one, each from the places next to those painted
// (pnpm generate-scene, or the map in the studio).

import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type {
  ArtDirection,
  Game,
  GameMap,
  GeneratedScene,
  MapPlace,
  Scene,
} from "@esquisse/engine";
import sharp from "sharp";
import { z } from "zod";
import { generateImage } from "./gemini.ts";
import { IMAGE_MODEL, show } from "./paint.ts";
import { format, gameDir, sceneDir, writeRegistries } from "./registry.ts";
import { json, type Session } from "./session.ts";
import { type MapPlan, mapWriter, planErrors } from "./write-game.ts";
import { conversation, TEXT_MODEL, zoneWords } from "./write-scene.ts";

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

// The map, painted square, after the first scene.
const paintMap = (key: string, style: string, prompt: string, reference: Buffer) =>
  generateImage(key, {
    model: IMAGE_MODEL,
    prompt: [
      "Une carte illustrée vue de dessus, le nord en haut, peinte comme les décors du jeu dont l'image jointe est une scène : la même technique, la même palette, la même lumière, mais vue d'en haut, comme une carte. Aucun texte, aucune lettre, aucun chiffre, aucun pictogramme, ni rose des vents, ni légende, ni cadre.",
      style,
      prompt,
      "Format carré.",
    ].join("\n"),
    references: [{ mimeType: "image/jpeg", data: reference }],
    aspectRatio: "1:1",
    imageSize: "2K",
  });

// ── The places, found on the painted map ─────────────────────────────────────

const found = z.object({
  places: z.array(z.object({ id: z.string(), found: z.boolean(), x: z.number(), y: z.number() })),
});

const locateSystem = `Tu repères, sur la carte peinte d'un jeu d'exploration, vue de dessus, le nord en haut, les lieux de ses scènes. Pour chaque lieu demandé, tu renvoies son id, found (true s'il est sur la carte, false sinon) et x, y : le point de la carte où se tient le joueur dans cette scène, en pixels de l'image jointe, x de gauche à droite, y de haut en bas.`;

const round = (v: number) => Math.round(Math.min(1, Math.max(0, v)) * 1000) / 1000;

const locate = async (anthropicKey: string, model: string, map: Buffer, plan: MapPlan) => {
  const image = await forClaude(map);
  const ask = conversation(found, anthropicKey, locateSystem, model);
  const answer = await ask([
    { type: "image", source: { type: "base64", media_type: "image/jpeg", data: image.data } },
    {
      type: "text",
      text: `L'image fait ${image.width} × ${image.height} pixels. La carte a été peinte ainsi : ${plan.prompt}\n\nLes lieux à trouver :\n${plan.scenes
        .map((s) => `- ${s.id} : ${s.name}, ${s.where}. ${s.viewpoint}`)
        .join("\n")}`,
    },
  ]);
  const places: Record<string, MapPlace> = {};
  for (const s of plan.scenes) {
    const p = answer.places.find((a) => a.id === s.id);
    if (p === undefined || !p.found) continue;
    places[s.id] = {
      name: s.name,
      where: s.where,
      x: round(p.x / image.width),
      y: round(p.y / image.height),
    };
  }
  return places;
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

  const writer = mapWriter(anthropicKey, model, art);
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
    image: (await forClaude(background)).data,
  });
  const changes: string[] = [];

  for (;;) {
    // The plan, checked, then validated.
    for (let attempt = 0; ; attempt++) {
      const errors = planErrors({ world, scenes: plan.scenes });
      if (plan.scenes[0]?.id !== start)
        errors.push(`la première scène est « ${start} », déjà peinte, et vient en premier`);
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

    // The map, painted until validated.
    for (;;) {
      console.log("Painting the map…");
      const image = await paintMap(geminiKey, style, plan.prompt, reference);
      console.log("Finding the places on it…");
      const places = await locate(anthropicKey, model, image, plan);
      const lost = plan.scenes.filter((s) => places[s.id] === undefined).map((s) => s.id);
      if (lost.length > 0) console.log(`  ⚠ not found on the map: ${lost.join(", ")}`);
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
      save(game, gameJson, plan, places, changes, image);
      await sharp(image)
        .resize(2048, 2048, { fit: "inside", withoutEnlargement: true })
        .webp({ quality: 88 })
        .toFile(join(gameDir(game), "carte.webp"));
      writeRegistries();
      console.log(`✓ Saved: the map of "${game}", ${plan.scenes.length} scenes planned on it`);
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
      const fresh: GeneratedScene = { id, orientation, opening, brief, viewpoint, landmarks };
      const { exits: _, back: __, ...kept } = before ?? fresh;
      return {
        ...kept,
        exits,
        ...(back !== null ? { back } : {}),
      };
    },
  );
  const file = join(gameDir(game), "world.json");
  writeFileSync(file, json({ ...gameJson, generation: { ...generation, map, scenes } }));
  format([file]);
};
