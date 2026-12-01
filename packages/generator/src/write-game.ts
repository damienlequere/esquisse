// Writes a game with Claude, from its author's brief, in two steps. First its
// world and its first scene (worldWriter): its title, one style for all its
// images, the world its scenes are viewpoints of, and the scene it starts in,
// with its own brief for write-scene.ts. Then, once that scene is painted, its
// map (mapWriter), from the painting itself: the map's prompt for Gemini, and
// every scene of the game as a place on it, the first one included, each with
// its landmarks and its exits. Each one is changed as the author asks.

import type { ArtDirection, World } from "@esquisse/engine";
import { z } from "zod";
import { DEFAULT_ART } from "./art.ts";
import { ID } from "./registry.ts";
import { artPrompt, conversation, TEXT_MODEL, zoneWords } from "./write-scene.ts";

const exit = z.object({
  id: z.string(),
  label: z.string(),
  to: z.string(),
  threshold: z.string(),
  zone: z.object({
    x: z.enum(["left", "center", "right"]),
    y: z.enum(["middle", "bottom"]),
  }),
  oneWay: z.boolean(),
});

const world = z.object({
  setting: z.string(),
  landmarks: z.array(z.object({ id: z.string(), description: z.string(), where: z.string() })),
});

const firstScene = z.object({
  id: z.string(),
  orientation: z.enum(["portrait", "landscape"]),
  opening: z.boolean(),
  viewpoint: z.string(),
  brief: z.string(),
  landmarks: z.array(z.object({ id: z.string(), where: z.string() })),
});

const start = z.object({ title: z.string(), style: z.string(), world, scene: firstScene });

const place = firstScene.extend({
  name: z.string(),
  where: z.string(),
  exits: z.array(exit),
  back: z.string().nullable(),
});

const map = z.object({ prompt: z.string(), scenes: z.array(place) });

export type Start = z.infer<typeof start>;
export type MapPlan = z.infer<typeof map>;
export type PlanScene = z.infer<typeof place>;
export type PlanExit = z.infer<typeof exit>;
// What planErrors checks: the world and its scenes.
export type Plan = { world: World; scenes: Omit<PlanScene, "name" | "where">[] };

const space = `## L'espace

Le joueur doit pouvoir se représenter le monde en le parcourant :

- Chaque sortie franchit un seuil : une porte, un portail, un escalier, une arche, un passage, un coin de rue. Deux scènes ne montrent jamais le même espace sous deux angles ; chacune est un lieu à part, séparé des autres par ses seuils.
- Une sortie de A vers B a son retour dans B : une sortie vers A, sauf si elle est oneWay. Le seuil est le même des deux côtés, décrit avec les mêmes matières.
- On arrive dans une scène par le seuil qu'on vient de franchir : son point de vue est celui de qui vient de le passer, le dos tourné vers lui, et sa sortie de retour est derrière ou sur le côté (la flèche retour, back, la prend le plus souvent).
- Un repère n'est visible d'une scène que si le regard va vers lui ; il garde alors sa description, et sa place dans l'image suit sa place dans le monde. La lumière vient du même côté du monde dans toutes les scènes, à la même heure.
- Toutes les scènes sont atteignables depuis la première.
- Les zones des sorties d'une scène sont différentes, et leurs seuils sont dans la partie de l'image qui reste visible : ni collés aux bords, ni dans le ciel.`;

const intro = `Tu prépares un jeu pour Esquisse : un jeu d'exploration à la première personne, en point and click, fait de scènes cliquables, chacune une image peinte au format portrait 9:16 ou paysage 16:9, où le joueur passe d'une scène à l'autre par leurs sorties. Chaque scène est écrite à part, à partir de ce que tu écris pour elle, puis peinte par un modèle d'image.`;

// The world and the first scene, before anything is painted.
const startSystem = ({
  direction,
  about,
  limits,
}: ReturnType<
  typeof artPrompt
>) => `${intro} Le jeu se fait pas à pas : tu écris d'abord son monde et sa première scène, seulement ; une fois celle-ci peinte et validée, sa carte sera dessinée à partir d'elle, et les autres scènes placées sur la carte.

${direction}

## Le monde et la première scène

À partir de la demande de l'auteur, tu écris :

- title : le titre du jeu, court.
- style : un paragraphe de direction artistique commun à toutes les images du jeu (${about}), qui suit la direction artistique ci-dessus et ne dit rien qui ne vaille que pour une scène. ${limits}
- world : le monde dont les scènes seront des points de vue.
  - setting : un paragraphe sur le lieu entier : l'époque, l'heure, le temps qu'il fait, d'où vient la lumière (le soleil couchant à l'ouest, la lune au-dessus de la colline), la disposition des lieux les uns par rapport aux autres, et les matières qu'ils partagent.
  - landmarks : les repères visibles de loin (une cathédrale, une tour, un arbre mort sur une crête), deux à quatre, chacun avec son id (minuscules, chiffres et tirets), sa description, toujours la même, et where, sa place dans le monde (« au nord, en haut de la colline »).
- scene : la première scène, où le jeu commence :
  - id : son nom dans le jeu et dans son adresse, en minuscules sans accents, chiffres et tirets (« place-du-village »).
  - orientation : portrait ou landscape.
  - opening : true si la scène s'ouvre sur son titre et son intro sur fond noir, false si elle s'affiche aussitôt ; true sans autre indication.
  - viewpoint : où se tient le joueur dans le monde et vers où il regarde (« en bas de la rue, dos à la porte du village, face au nord »).
  - brief : la demande de la scène, en une ou deux phrases : le lieu, ce qu'on y voit et ce qui en est absent, avec ce qu'elle partage avec le jeu (l'époque, l'heure, l'ambiance), pour qu'elle se comprenne seule. Le décor seulement : les objets et les personnages sont ajoutés ensuite. Comme le joueur en partira, elle montre deux ou trois seuils bien visibles (une porte, un escalier, un passage, le haut d'une rue) qui mènent ailleurs.
  - landmarks : les repères du monde visibles d'ici, chacun avec son id et where, sa place dans l'image (« au fond, au centre, au-dessus des toits »). Aucun si le regard ne va pas vers eux.

Si l'auteur demande une modification, tu renvoies le tout, modifié.

## La demande

Ce qu'elle fixe (le lieu, l'époque, la première scène, son orientation, ce qu'on y voit), tu le respectes ; le reste, tu l'inventes. Tout est en français, sauf si la demande dit une autre langue.`;

// The map and the scenes on it, from the first scene as painted.
const mapSystem = ({
  direction,
}: ReturnType<
  typeof artPrompt
>) => `${intro} Le monde du jeu et sa première scène sont écrits, et celle-ci est peinte : tu écris maintenant sa carte, à partir de l'image peinte de la première scène, jointe, et les scènes du jeu comme autant de lieux sur cette carte.

${direction}

## La carte

- prompt : la demande, pour le modèle d'image, d'une carte illustrée du monde vue de dessus, le nord en haut, dans la direction artistique du jeu et avec la palette de la première scène : le relief, l'eau, les chemins, les bâtiments, chaque repère du monde à sa place, et chaque lieu des scènes reconnaissable à sa place sur la carte (« au sud-ouest, la rue montante bordée de maisons à colombages »), décrit par ce qui s'en voit de dessus. Elle ne porte aucun texte, aucune lettre, aucun chiffre, aucun pictogramme, ni rose des vents ni légende : seulement le lieu peint. Les lieux sont répartis sur toute la carte, sans être collés à ses bords.

## Les scènes

- scenes : les scènes du jeu, lieux sur la carte, quatre à six sans autre indication. La première est la scène déjà peinte : son id, son orientation, son opening, son viewpoint, son brief et ses landmarks sont renvoyés tels quels ; tu lui écris ses sorties d'après l'image : chacune franchit un seuil qu'on y voit vraiment, décrit comme il est peint, à sa place dans l'image. Pour chaque scène :
  - id : son nom dans le jeu et dans son adresse, en minuscules sans accents, chiffres et tirets, différent des autres.
  - name : son nom sur la carte, court, en français, avec son article (« La place du puits »).
  - where : sa place sur la carte, en mots (« au nord-est, au bord du lac »), toujours cohérente avec le monde et les autres lieux.
  - orientation : portrait ou landscape.
  - opening : false, sauf pour la première, telle qu'elle est.
  - viewpoint : où se tient le joueur sur la carte et vers où il regarde, en arrivant par le seuil de sa sortie de retour (« au débouché de la rue, dos à elle, face à l'est »).
  - brief : la demande de la scène, en une ou deux phrases : le lieu, ce qu'on y voit et ce qui en est absent, avec ce qu'elle partage avec le jeu (l'époque, l'heure, l'ambiance), pour qu'elle se comprenne seule. Le décor seulement.
  - landmarks : les repères du monde visibles d'ici, chacun avec son id et where, sa place dans l'image ; aucun si le regard ne va pas vers eux.
  - exits : ses sorties, chacune avec :
    - id : son nom dans la scène, en minuscules, chiffres et tirets, différent des autres sorties de la scène (souvent l'id de la scène où elle mène).
    - label : le verbe de son action, court (« Entrer », « Monter », « Sortir », « Descendre »).
    - to : l'id de la scène où elle mène, une autre scène du plan, voisine sur la carte.
    - threshold : le seuil qu'elle franchit, peint dans le décor, décrit précisément (« la porte basse de l'auberge, en chêne cerclé de fer, sous une lanterne »).
    - zone : sa place dans l'image : x left, center ou right, y middle ou bottom.
    - oneWay : true seulement si elle n'a pas de retour (une trappe qui se referme, un éboulement) ; sinon false.
  - back : l'id de la sortie prise par la flèche retour, celle par où l'on revient d'où l'on vient, ou null (la première scène, le plus souvent).

Les sorties suivent la carte : une scène mène à ses voisines, dans la direction où elles sont depuis son point de vue (ce qui est au nord, face au nord, est devant).

${space}

Si l'auteur demande une modification, tu renvoies la carte entière, modifiée. Tout est en français, sauf si la demande du jeu dit une autre langue.`;

// What is wrong with a plan, if anything: an id that cannot be a folder, two
// scenes with the same one, no scene; an exit that leads nowhere, or with no
// way back; a back button that takes no exit; a landmark not in the world; a
// scene the player cannot reach from the first.
export const planErrors = ({ world, scenes }: Plan) => {
  const errors: string[] = [];
  if (scenes.length === 0) errors.push("le plan n'a aucune scène");
  const seen = new Set<string>();
  for (const { id } of scenes) {
    if (!ID.test(id)) errors.push(`l'id « ${id} » n'est pas en minuscules, chiffres et tirets`);
    else if (seen.has(id)) errors.push(`l'id « ${id} » est donné à deux scènes`);
    seen.add(id);
  }
  const landmarks = new Set<string>();
  for (const { id } of world.landmarks) {
    if (landmarks.has(id)) errors.push(`le repère « ${id} » est donné deux fois`);
    landmarks.add(id);
  }
  const byId = new Map(scenes.map((s) => [s.id, s]));
  for (const scene of scenes) {
    const exits = new Set<string>();
    const zones = new Set<string>();
    for (const e of scene.exits) {
      const where = `${scene.id} : la sortie « ${e.id} »`;
      if (!ID.test(e.id)) errors.push(`${where} n'est pas en minuscules, chiffres et tirets`);
      else if (exits.has(e.id)) errors.push(`${where} est donnée deux fois`);
      exits.add(e.id);
      const zone = `${e.zone.x}-${e.zone.y}`;
      if (zones.has(zone))
        errors.push(`${where} a la même zone qu'une autre (${zoneWords(e.zone)})`);
      zones.add(zone);
      const target = byId.get(e.to);
      if (target === undefined) errors.push(`${where} mène à « ${e.to} », qui n'est pas une scène`);
      else if (e.to === scene.id) errors.push(`${where} mène à sa propre scène`);
      else if (!e.oneWay && !target.exits.some((r) => r.to === scene.id))
        errors.push(`${where} mène à « ${e.to} », qui n'a pas de sortie vers « ${scene.id} »`);
    }
    if (scene.back !== null && !exits.has(scene.back))
      errors.push(`${scene.id} : back « ${scene.back} » n'est pas une de ses sorties`);
    for (const { id } of scene.landmarks)
      if (!landmarks.has(id))
        errors.push(`${scene.id} : le repère « ${id} » n'est pas dans le monde`);
  }
  // The scenes reached from the first, by their exits.
  const reached = new Set<string>();
  const next = scenes.slice(0, 1).map((s) => s.id);
  for (let id = next.pop(); id !== undefined; id = next.pop()) {
    if (reached.has(id)) continue;
    reached.add(id);
    next.push(...(byId.get(id)?.exits.map((e) => e.to) ?? []));
  }
  for (const { id } of scenes)
    if (byId.has(id) && !reached.has(id))
      errors.push(`« ${id} » n'est atteignable par aucune sortie depuis la première scène`);
  return errors;
};

export const worldWriter = (
  apiKey: string,
  model = TEXT_MODEL,
  art: ArtDirection = DEFAULT_ART,
) => {
  const ask = conversation(start, apiKey, startSystem(artPrompt(art)), model);
  return {
    write: (brief: string) => ask(`Écris le monde du jeu et sa première scène : ${brief}`),
    revise: (change: string) => ask(`Modifie-les ainsi : ${change}`),
  };
};

// The game the map is drawn for: its brief, its world, and its first scene as
// painted, with its image (a JPEG, in base64).
export type MapInput = {
  brief: string;
  title: string;
  world: World;
  first: {
    id: string;
    orientation: string;
    opening: boolean;
    viewpoint: string;
    brief: string;
    landmarks: { id: string; where: string }[];
    title: string;
    intro: string;
    background: string;
  };
  image: string;
};

export const mapWriter = (apiKey: string, model = TEXT_MODEL, art: ArtDirection = DEFAULT_ART) => {
  const ask = conversation(map, apiKey, mapSystem(artPrompt(art)), model);
  return {
    write: ({ brief, title, world, first, image }: MapInput) =>
      ask([
        { type: "image", source: { type: "base64", media_type: "image/jpeg", data: image } },
        {
          type: "text",
          text: `Écris la carte du jeu « ${title} », demandé ainsi : ${brief}

Son monde : ${world.setting}
Ses repères :
${world.landmarks.map((l) => `- ${l.id} : ${l.description} (${l.where})`).join("\n")}

Sa première scène, peinte dans l'image jointe : ${JSON.stringify({
            id: first.id,
            orientation: first.orientation,
            opening: first.opening,
            viewpoint: first.viewpoint,
            brief: first.brief,
            landmarks: first.landmarks,
          })}
Son titre : ${first.title}. Son intro : ${first.intro}
Son décor, tel qu'il a été demandé au modèle d'image : ${first.background}`,
        },
      ]),
    revise: (change: string) => ask(`Modifie la carte ainsi : ${change}`),
  };
};
