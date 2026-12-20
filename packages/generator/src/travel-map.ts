// A game's travel map: its map as a traveller's paper map, the one the game
// shows. Made with its author right after the painted map is validated (see
// map.ts), or by pnpm generate-travel-map for a game that has its map.
//
// Gemini draws it from the painted map and the layout seen from above, both
// north up, at the same framing: a practical paper map, folded, a little worn,
// drawn as a cartographer would, of the world's own time, without any text:
// its places are known by their symbols. The framing being the painted map's,
// the player's point (mapSight) falls where it should.
//
// The author validates it, has it drawn again, asks for a change, or passes.
// What is validated is saved at once: carte-voyage.webp in the game's folder
// (the map both apps then show, in place of carte.webp), its original in
// sources/carte-voyage.jpg, and in world.json's generation.map.travel what
// Gemini got and the changes asked.

import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { Game } from "@esquisse/engine";
import sharp from "sharp";
import { generateImage } from "./gemini.ts";
import { groundPlan } from "./greybox.ts";
import { IMAGE_MODEL, show } from "./paint.ts";
import { format, gameDir, writeRegistries } from "./registry.ts";
import { json, type Session } from "./session.ts";

export const TRAVEL_MAP = "carte-voyage";

const read = <T>(path: string): T => JSON.parse(readFileSync(path, "utf8")) as T;

// What Gemini is asked, the world's setting giving the map its time.
// A style, if given (pnpm generate-travel-map <game> --style "…"), takes the
// place of the paper map's.
export const travelPrompt = (setting: string | undefined, changes: string[], style?: string) =>
  [
    style ??
      "Une carte papier de voyageur, vue de dessus, le nord en haut : la carte pratique qu'on garde dans sa poche pour trouver son chemin, imprimée ou tracée à l'encre sur du papier, pliée et dépliée, aux plis bien marqués, aux bords un peu usés, avec peut-être une tache ou un trait de crayon. Elle est dessinée en cartographe, nette et lisible : les routes et les chemins bien tracés, l'eau en bleu, le relief en hachures ou en courbes de niveau, les bâtiments et les repères en petits symboles vus de dessus, les champs, les bois et les terrains en aplats et en motifs simples. Ce n'est pas une peinture : c'est un dessin de carte, sur papier.",
    ...(setting !== undefined
      ? [
          `Son époque, ses usages et son allure sont ceux du monde du jeu, une carte qu'un voyageur de ce monde aurait vraiment : ${setting}`,
        ]
      : []),
    "La première image jointe est la carte peinte de ce monde, la seconde son plan en volumes gris, toutes deux vues de dessus, le nord en haut, au même cadrage que la carte papier. Celle-ci les suit exactement : le relief, chaque route, chaque étendue d'eau, chaque bâtiment et chaque repère sont à la même place, à la même taille et tournés de même. La feuille remplit toute l'image, bord à bord, sans marge, sans table ni fond autour.",
    "Aucun texte, aucune lettre, aucun chiffre, aucun nom, ni légende, ni cartouche, ni échelle : chaque lieu se reconnaît à ses symboles et à sa forme.",
    ...(changes.length > 0 ? [`Ce qui est demandé en plus : ${changes.join(" ; ")}.`] : []),
    "Format carré.",
  ].join("\n");

// ── The travel map, made with its author ─────────────────────────────────────

// Why a game cannot have its travel map drawn, if it cannot: it needs its map,
// painted over its layout.
export const travelMapBlocker = (game: string) => {
  const file = join(gameDir(game), "world.json");
  if (!existsSync(file)) return `No game "${game}" (content/worlds/${game})`;
  const g = read<Game>(file).generation;
  if (g?.map === undefined || g.layout === undefined)
    return `"${game}" has no map painted over a layout: pnpm generate-map ${game} draws one.`;
  if (!existsSync(join(gameDir(game), "sources", "carte.jpg")))
    return `"${game}" has no painted map (sources/carte.jpg).`;
  return undefined;
};

// A painted map drawn again leaves its travel map behind: it no longer fits.
export const dropTravelMap = (game: string) => {
  for (const file of [
    join(gameDir(game), `${TRAVEL_MAP}.webp`),
    join(gameDir(game), "sources", `${TRAVEL_MAP}.jpg`),
  ])
    rmSync(file, { force: true });
};

// The travel map made, validated and saved (true), or passed (false).
export const makeTravelMap = async ({
  session,
  geminiKey,
  game,
  style,
}: {
  session: Session;
  geminiKey: string;
  game: string;
  style?: string;
}) => {
  const blocker = travelMapBlocker(game);
  if (blocker !== undefined) throw new Error(blocker);
  const file = join(gameDir(game), "world.json");
  const gameJson = read<Game>(file);
  const generation = gameJson.generation as NonNullable<Game["generation"]>;
  const map = generation.map as NonNullable<typeof generation.map>;
  const layout = generation.layout as NonNullable<typeof generation.layout>;
  const painted = await sharp(readFileSync(join(gameDir(game), "sources", "carte.jpg")))
    .resize(1536, 1536, { fit: "inside" })
    .jpeg({ quality: 90 })
    .toBuffer();
  const above = await groundPlan(layout);
  const changes: string[] = [];

  for (;;) {
    const prompt = travelPrompt(generation.world?.setting, changes, style);
    console.log("Drawing the travel map from the painted map…");
    const image = await generateImage(geminiKey, {
      model: IMAGE_MODEL,
      prompt,
      references: [
        { mimeType: "image/jpeg", data: painted },
        { mimeType: "image/jpeg", data: above },
      ],
      aspectRatio: "1:1",
      imageSize: "2K",
    });
    show(`${game}-${TRAVEL_MAP}`, await sharp(image).jpeg({ quality: 90 }).toBuffer());
    const verdict = await session.choose("La carte de voyage :", {
      v: "valider",
      r: "redessiner",
      m: "modifier",
      p: "passer",
    });
    if (verdict === "p") return false;
    if (verdict === "r") continue;
    if (verdict === "m") {
      changes.push(await session.ask("Que changer ?\n> "));
      continue;
    }
    const sources = join(gameDir(game), "sources");
    mkdirSync(sources, { recursive: true });
    writeFileSync(join(sources, `${TRAVEL_MAP}.jpg`), image);
    await sharp(image)
      .resize(2048, 2048, { fit: "inside", withoutEnlargement: true })
      .webp({ quality: 88 })
      .toFile(join(gameDir(game), `${TRAVEL_MAP}.webp`));
    const travel = {
      prompt,
      ...(style !== undefined ? { style } : {}),
      ...(changes.length > 0 ? { changes } : {}),
    };
    writeFileSync(
      file,
      json({ ...gameJson, generation: { ...generation, map: { ...map, travel } } }),
    );
    format([file]);
    writeRegistries();
    console.log(`✓ Saved: the travel map of "${game}", shown in the game`);
    return true;
  }
};
