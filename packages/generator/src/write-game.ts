// Writes a game with Claude, from its author's brief, in two steps. First its
// world and its first scene (worldWriter): its title, one style for all its
// images, the world its scenes are viewpoints of, and the scene it starts in,
// with its own brief for write-scene.ts. Then, once that scene is painted, its
// map (mapWriter), from the painting itself: the map's prompt for Gemini, and
// every scene of the game as a place on it, the first one included, each with
// its landmarks and its exits. Last, once that plan is validated, its layout
// (layoutWriter): the world as simple shapes, what everything after is
// generated from (see layout.ts). Each one is changed as the author asks.

import type { ArtDirection, Layout, World } from "@esquisse/engine";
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

const point = z.object({ x: z.number(), y: z.number() });
const body = z.object({ azimuth: z.number(), elevation: z.number() });
const box = {
  at: point,
  width: z.number(),
  depth: z.number(),
  height: z.number(),
  turn: z.number(),
};
const path = z.object({
  id: z.string(),
  name: z.string(),
  width: z.number(),
  points: z.array(point),
});

const layout = z.object({
  side: z.number(),
  ground: z.array(
    z.union([
      z.object({
        kind: z.enum(["hill", "plateau"]),
        at: point,
        radius: z.number(),
        height: z.number(),
      }),
      z.object({ kind: z.enum(["slope"]), from: point, to: point, height: z.number() }),
    ]),
  ),
  buildings: z.array(z.object({ id: z.string(), name: z.string(), ...box })),
  landmarks: z.array(
    z.object({
      id: z.string(),
      shape: z.enum(["box", "cylinder", "cone"]),
      ...box,
      base: z.number(),
    }),
  ),
  roads: z.array(path),
  water: z.array(path),
  sun: body,
  moon: body,
  views: z.array(
    z.object({
      scene: z.string(),
      at: point,
      heading: z.number(),
      up: z.number(),
      inside: z.string().nullable(),
    }),
  ),
});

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
const mapSystem = (
  { direction }: ReturnType<typeof artPrompt>,
  count?: number,
) => `${intro} Le monde du jeu et sa première scène sont écrits, et celle-ci est peinte : tu écris maintenant sa carte, à partir de l'image peinte de la première scène, jointe, et les scènes du jeu comme autant de lieux sur cette carte.

${direction}

## La carte

- prompt : la demande, pour le modèle d'image, d'une carte illustrée du monde vue de dessus, le nord en haut, dans la direction artistique du jeu et avec la palette de la première scène : le relief, l'eau, les chemins, les bâtiments, chaque repère du monde à sa place, et chaque lieu des scènes reconnaissable à sa place sur la carte (« au sud-ouest, la rue montante bordée de maisons à colombages »), décrit par ce qui s'en voit de dessus. Elle ne porte aucun texte, aucune lettre, aucun chiffre, aucun pictogramme, ni rose des vents ni légende : seulement le lieu peint. Les lieux sont répartis sur toute la carte, sans être collés à ses bords.

## Les scènes

- scenes : les scènes du jeu, lieux sur la carte, ${count !== undefined ? `exactement ${count}, la première comprise` : "quatre à six sans autre indication"}. La première est la scène déjà peinte : son id, son orientation, son opening, son viewpoint, son brief et ses landmarks sont renvoyés tels quels ; tu lui écris ses sorties d'après l'image : chacune franchit un seuil qu'on y voit vraiment, décrit comme il est peint, à sa place dans l'image. Pour chaque scène :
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

// The world as simple shapes, once the plan is validated.
const layoutSystem = `${intro} Le monde du jeu, sa première scène, peinte, et le plan de sa carte, avec toutes ses scènes, sont validés : tu décris maintenant ce monde en volumes simples. C'est un plan en 3D sommaire, pas un monde fini : le sol et ses pentes, les bâtiments comme des boîtes, les repères, les routes, l'eau, et où sont le soleil et la lune.

Ce plan en volumes devient la seule référence du jeu. Tout ce qui est généré ensuite en est tiré : la carte est peinte par-dessus sa vue de dessus, chaque scène par-dessus sa vue depuis son point de vue, et la place des lieux sur la carte, celle des repères dans chaque image et le côté d'où vient la lumière en sont calculés. Ce qui n'y est pas à sa place ne le sera nulle part.

## Le repère

Tout est en mètres, dans un carré de côté side dont l'origine est le coin sud-ouest : x va vers l'est, y vers le nord. Les angles sont en degrés depuis le nord, dans le sens des aiguilles d'une montre : 0 le nord, 90 l'est, 180 le sud, 270 l'ouest. Les hauteurs sont en mètres au-dessus d'un sol plat, à 0.

## Ce que tu écris

- side : le côté du carré que la carte montre, cadré sur les scènes : elles s'y étendent sur la moitié de son côté au moins, sans toucher ses bords (six lieux d'un village : 200 à 500 ; ceux d'une vallée : 1000 à 3000). Un repère lointain, vu des scènes mais hors de la carte, peut être hors du carré, avec des coordonnées négatives ou plus grandes que side.
- ground : le relief, des formes qui s'ajoutent au sol plat :
  - kind hill : une colline ronde, avec at (son sommet), radius et height ; une height négative creuse une cuvette.
  - kind plateau : une butte au sommet plat, avec at, radius et height.
  - kind slope : une pente, avec from (son pied), to (son haut) et height : le sol monte de height de from à to, sur toute la largeur du monde, et reste plat avant et après. Une falaise est une pente courte et haute ; une rue qui monte, une pente longue.
- buildings : les bâtiments, chacun une boîte posée sur le sol : id (minuscules, chiffres et tirets, différent des autres), name (son nom en quelques mots, avec son article : « l'auberge », « la rangée de maisons ouest »), at (son centre), width (sa largeur, d'est en ouest quand turn est 0), depth (sa profondeur, du sud au nord), height, et turn (de combien il est tourné, dans le sens des aiguilles d'une montre). Un mur, une palissade, un pont sont des boîtes longues et étroites ; une rangée de maisons mitoyennes, une seule boîte longue.
- landmarks : les repères du monde, chacun avec l'id qu'il a dans le monde, fait d'un ou de plusieurs volumes (une entrée par volume, avec le même id) : shape (box, cylinder ou cone, inscrit dans sa boîte), at, width, depth, height, turn, et base, la hauteur de sa base au-dessus du sol : 0 pour ce qui est posé, la hauteur de ce qui le porte pour une flèche sur une nef ou un toit sur une tour.
- roads : les routes, rues, chemins et sentiers : id, name, width, et points, la ligne qu'ils suivent, d'au moins deux points.
- water : l'eau, écrite comme une route : une rivière suit ses points ; un lac, une mare, un bras de mer est une ligne courte et très large.
- sun : où est le soleil à l'heure du jeu, la même dans toutes les scènes : azimuth, le côté du monde où il est, et elevation, sa hauteur au-dessus de l'horizon (5 au couchant, 60 à midi, négative s'il fait nuit).
- moon : où est la lune la nuit, avec azimuth et elevation : elle éclaire les nuits des scènes, et le jeu lui-même s'il se passe de nuit.
- views : pour chaque scène du plan, d'où elle est vue : scene (son id), at (où se tient le joueur), heading (vers où il regarde), up (la hauteur de ses pieds au-dessus du sol : 0 le plus souvent, ou la hauteur du rempart, du pont, de la tour ou du toit sur lequel il se tient, at étant alors sur ce volume), et inside : null dehors, ou, pour un intérieur, l'id du bâtiment ou du repère dans lequel est le joueur, at étant alors sous ce volume. Devant le joueur, le regard est dégagé : aucun volume à moins de quelques mètres ne bouche la vue.

## Ce qu'il respecte

- La première scène, peinte, est dans l'image jointe : vu depuis sa vue, le plan en volumes montre ce qu'elle montre. Les volumes qui la bordent, sa rue ou son chemin, sa pente, ses seuils, chaque repère qu'on y voit, à la place et à la taille qu'il a dans l'image, et la lumière qui vient du même côté. Une scène en paysage voit 75° de large, une scène en portrait 47° : ce qui est au bord gauche d'un paysage est à 37° à gauche du regard.
- Le plan validé : chaque lieu est là où la carte le dit (where), chaque point de vue regarde vers où il le dit (viewpoint), chaque repère est là où le monde le dit.
- Les sorties : une sortie d'une scène mène à une scène voisine, qui est du côté où cette sortie est dans l'image (à gauche du regard pour une sortie à gauche, devant pour une sortie au centre), sauf la sortie de retour (back), derrière le joueur ou sur le côté. Deux scènes voisines sont à 15 à 200 m l'une de l'autre, jamais au même endroit. Le seuil d'une sortie existe en volumes : une porte est dans un bâtiment qui est là, un pont est une boîte, un chemin est une route.
- L'échelle humaine : une maison fait 6 à 10 m de haut, une rue 4 à 8 m de large, une tour 20 à 40 m, une cathédrale 40 à 80 m ; le joueur regarde à 1,70 m du sol.
- Rien n'est bâti sur une route ni dans l'eau, sauf ce qui l'enjambe ou la barre : un pont, un portail, un mur. Dehors, le joueur se tient à l'air libre, sur une route ou à côté d'elle : une route ou un chemin mène à chaque lieu. Les bâtiments et les lieux sont dans le carré, les lieux à plus d'un dixième de son côté des bords.
- Il reste simple : ce qui structure le lieu et ce qui se voit des scènes, pas le détail. Dix à quarante bâtiments suffisent le plus souvent.

Si l'auteur demande une modification, tu renvoies le plan en volumes entier, modifié.`;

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

// What Claude writes of a layout, as the game keeps it.
const asLayout = ({ views, ...rest }: z.infer<typeof layout>): Layout => ({
  ...rest,
  views: Object.fromEntries(
    views.map(({ scene, at, heading, up, inside }) => [
      scene,
      { at, heading, ...(up > 0 ? { up } : {}), ...(inside !== null ? { inside } : {}) },
    ]),
  ),
});

const planWords = (plan: MapPlan) =>
  `La carte, telle qu'elle est demandée au modèle d'image : ${plan.prompt}

Ses scènes : ${JSON.stringify(plan.scenes)}`;

// The game a layout is written for: its world, its plan as validated, and its
// first scene's image (a JPEG, in base64).
export type LayoutInput = {
  brief: string;
  title: string;
  world: World;
  plan: MapPlan;
  image: string;
};

export const layoutWriter = (apiKey: string, model = TEXT_MODEL) => {
  const ask = conversation(layout, apiKey, layoutSystem, model, true);
  return {
    write: async ({ brief, title, world, plan, image }: LayoutInput) =>
      asLayout(
        await ask([
          { type: "image", source: { type: "base64", media_type: "image/jpeg", data: image } },
          {
            type: "text",
            text: `Écris le plan en volumes du jeu « ${title} », demandé ainsi : ${brief}

Son monde : ${world.setting}
Ses repères :
${world.landmarks.map((l) => `- ${l.id} : ${l.description} (${l.where})`).join("\n")}

${planWords(plan)}

Sa première scène, « ${plan.scenes[0]?.id} », est peinte dans l'image jointe.`,
          },
        ]),
      ),
    revise: async (change: string) =>
      asLayout(await ask(`Modifie le plan en volumes ainsi : ${change}`)),
    // The plan changed after the layout was written.
    follow: async (plan: MapPlan) =>
      asLayout(
        await ask(
          `Le plan de la carte a été modifié par l'auteur. Mets le plan en volumes à jour pour qu'il le suive, sans rien changer d'autre.\n\n${planWords(plan)}`,
        ),
      ),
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

// count: how many scenes the plan has, the first one included, if its author
// said (see Generation's sceneCount).
export const mapWriter = (
  apiKey: string,
  model = TEXT_MODEL,
  art: ArtDirection = DEFAULT_ART,
  count?: number,
) => {
  const ask = conversation(map, apiKey, mapSystem(artPrompt(art), count), model);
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
