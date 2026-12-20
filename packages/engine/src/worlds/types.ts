import type { SceneData } from "../scenes/types.ts";

// A game, as written in content/worlds/<id>/world.json: its scenes, in its
// scenes/ folder, each composed alone, linked by their exits. An object's action with an exit (see ObjectAction)
// leads where the game says; an exit the game does not link stays closed, and
// the action does what it would without it.
export type Game = {
  // What the game was asked for, in its author's words: the text given to
  // generate its scenes, kept as it was.
  brief?: string;
  // The images' direction its scenes are generated with (--art), when it is
  // not the default one (see packages/generator/src/art.ts), kept as it was.
  artDirection?: ArtDirection;
  title: string;
  // The scene it starts in.
  start: string;
  // Where each scene's exits lead: by scene, then by exit, a scene's id.
  links: Record<string, Record<string, string>>;
  // How the game was first generated, kept as it was, whatever its scenes
  // become: their scene.json is what changes after.
  generation?: Generation;
};

// What Claude is told of the images: what they are (direction), what a style
// is about (technique), and what it bans besides the bans of any image. A
// preset has its id and its label (see packages/generator/src/art.ts); a
// direction of the author's own has neither.
export type ArtDirection = {
  id?: string;
  label?: string;
  direction: string;
  technique: string;
  bans: string;
};

// Written by pnpm generate-world (packages/generator/src/generate-world.ts), once.
// Read from world.json, its strings are only strings.
export type Generation = {
  // The command that wrote the scenes: generate-world, or generate-scene when
  // the block was written after, from their scene.json.
  command: string;
  // YYYY-MM-DD.
  date: string;
  textModel: string;
  imageModel: string;
  // The changes asked to the plan, in order, after the brief.
  changes?: string[];
  // How many scenes the plan has, the first one included, as its author asked
  // (generate-world's --scenes): the map is drawn with that many. Without it,
  // four to six.
  sceneCount?: number;
  // The world the scenes are viewpoints of, for a game whose plan is a map.
  world?: World;
  // The game's map, painted from its first scene once validated (see
  // packages/generator/src/map.ts): the scenes after it are planned on it.
  map?: GameMap;
  // The world as simple shapes, written once the plan is validated (see
  // Layout): what the map and the scenes after it are painted from.
  layout?: Layout;
  scenes: GeneratedScene[];
};

// A game's world as a simple 3D layout, not a finished world: its ground and
// its slopes, its buildings as boxes, its landmarks, its roads and its water,
// where the sun and the moon are, and where each scene of the plan is seen
// from. Written by Claude once the plan is validated and validated on its
// grey-box views (packages/generator/src/layout.ts, greybox.ts), it is the one
// description every generation after it is made from: the map is painted over
// its view from above, each scene over its view from its viewpoint, and the
// places on the map, the landmarks seen from a scene and the side its light
// comes from are computed from it.
//
// In metres: x to the east, y to the north, from the south-west corner of a
// square of `side`, the one the map shows, which holds every scene; a far
// landmark may stand outside it. Heights above the flat ground. Angles in degrees, from the
// north, clockwise (90 is east).
export type Layout = {
  side: number;
  // Added to a flat ground at 0.
  ground: GroundShape[];
  buildings: LayoutBuilding[];
  // The world's landmarks, by their id there: one may be several shapes.
  landmarks: LayoutLandmark[];
  roads: LayoutPath[];
  water: LayoutPath[];
  // Where the sun is at the game's hour (under the horizon by night: a
  // negative elevation), and the moon at night.
  sun: SkyBody;
  moon: SkyBody;
  // Where each scene of the plan is seen from, by scene.
  views: Record<string, LayoutView>;
  // The changes asked to it, in order.
  changes?: string[];
};

export type LayoutPoint = { x: number; y: number };

// A hill (a hollow with a negative height) or a plateau, round, or a slope:
// the ground rises by `height` from one point to the other, flat before and
// after; a cliff is a short one. Its kind is "hill", "plateau" or "slope", a
// string as JSON gives it: a slope is told by its `from`.
export type GroundShape =
  | { kind: string; at: LayoutPoint; radius: number; height: number }
  | { kind: string; from: LayoutPoint; to: LayoutPoint; height: number };

// A box standing on the ground: its centre, its width (along the east when not
// turned), its depth, its height, and how much it is turned, clockwise.
export type LayoutBox = {
  at: LayoutPoint;
  width: number;
  depth: number;
  height: number;
  turn: number;
};

export type LayoutBuilding = LayoutBox & { id: string; name: string };

// A shape of a landmark: a box, a cylinder or a cone in its box, its base on
// the ground or `base` metres above it (a spire on a nave).
export type LayoutLandmark = LayoutBox & { id: string; shape: string; base: number };

// A road, or a river: a line of points and its width. A lake is a short, wide
// one.
export type LayoutPath = { id: string; name: string; width: number; points: LayoutPoint[] };

export type SkyBody = { azimuth: number; elevation: number };

// Where the player stands and where they look; `up`, how high their feet are
// above the ground, on a wall or a bridge; `inside`, the building or the
// landmark the scene is the inside of.
export type LayoutView = { at: LayoutPoint; heading: number; up?: number; inside?: string };

// The map of a game seen from above, north up: what Gemini got (its prompt,
// with the first scene's image as reference, and the layout seen from above),
// the changes asked to it, and where each scene of the plan is on it, from the
// layout (found in the painted map by Claude for a game without one), as
// fractions of the image (x from the left, y from the top), with its name and
// its place in words.
export type GameMap = {
  prompt: string;
  changes?: string[];
  places: Record<string, MapPlace>;
  // The same map as a traveller's paper map, the one the game shows
  // (carte-voyage.webp, see packages/generator/src/travel-map.ts): what Gemini
  // got, with the painted map and the layout from above, and the changes asked.
  travel?: { prompt: string; style?: string; changes?: string[] };
};

export type MapPlace = { name: string; where: string; x: number; y: number };

// The whole place a game's scenes are seen from: what they share, and the
// landmarks seen from afar, the same wherever they are seen from.
export type World = {
  setting: string;
  landmarks: { id: string; description: string; where: string }[];
};

// Where an exit is in its scene's image: a cell of a 3 × 2 grid, in its safe
// zone. Read from world.json, they are only strings.
export type ExitZone = { x: string; y: string };

// An exit of a scene as planned: its id (its name in the scene and in the
// game's links), the label of its action, the scene it leads to, the threshold
// it goes through, painted in the decor, where, and whether it has no way back.
export type PlannedExit = {
  id: string;
  label: string;
  to: string;
  threshold: string;
  zone: ExitZone;
  oneWay: boolean;
};

// A scene as planned, then as painted once validated: Gemini got its style, its
// background and its format ("Format portrait." or "Format paysage."), one per
// line (see paintBackground). A scene not painted yet has only its plan.
export type GeneratedScene = {
  id: string;
  // portrait or landscape.
  orientation: string;
  opening: boolean;
  brief: string;
  // In a game whose plan is a map: where the player stands and looks, the
  // landmarks seen from there and where, its exits, and the one the back
  // button takes.
  viewpoint?: string;
  landmarks?: { id: string; where: string }[];
  exits?: PlannedExit[];
  back?: string;
  // The changes asked to its background, in order, after the brief.
  changes?: string[];
  title?: string;
  intro?: string;
  style?: string;
  light?: string;
  background?: string;
};

// A game, and its scenes, by id.
export type GameData = { game: Game; scenes: Record<string, SceneData> };
