// A clickable scene, as written in scenes/<id>/scene.json. Coordinates are
// fractions of the image (0 to 1), from its top left corner.

export type Box = { x0: number; y0: number; x1: number; y1: number };

export type Topic = { ask: string; answer: string };

// What can be done with an object, offered in its menu: the action's label, and
// what the player then finds out; with search, it shows what the object holds
// instead (see contents). With exit, it leaves the scene, for wherever the game
// links that exit (see Game); not linked, as when the scene is played alone, it
// does what it would without it. With sets, it raises that flag; with
// requires, it is offered only once that flag is raised. The flags are the
// game's: raised in one scene, they stay raised in the others.
export type ObjectAction = {
  label: string;
  text?: string;
  search?: boolean;
  exit?: string;
  sets?: string;
  requires?: string;
};

export type SceneObject = {
  id: string;
  // Where the composition must put it; the real box is detected after generation.
  zone: Box;
  paint: string;
  detect: string;
  // With actions, the object's name (for screen readers); without, its only
  // action, as the generator writes it, with its text.
  label: string;
  text?: string;
  actions?: ObjectAction[];
  // What it holds, by item (see its game's items), up to CONTAINER_SLOTS: shown by an
  // action with search, taken one by one into the inventory.
  contents?: string[];
};

// A detail for realism, retouched into the background, never clickable.
export type Detail = {
  paint: string;
  // Where it must appear, inside the safe zone.
  zone: Box;
};

export type Character = {
  id: string;
  name: string;
  // Middle of the feet.
  anchor: { x: number; y: number };
  height: number;
  paint: string;
  dialogue: { greeting: string; topics: Topic[]; farewell: string };
};

// An animation of the background: the shader of its kind is in effects.ts, its
// images are <file>.webp in the scene's folder (see effectFiles there). Its
// kind is one of EffectKind, but read from scene.json it is only a string.
// Firelight, glow and waterfall apply to zones the author draws in the studio
// (boxes or polygons, as objects' boxes), their mask made from them when the
// scene is saved (see masks.ts in packages/generator); the rain covers the
// whole image. detect: what an older generator found it from, in words.
// A custom animation is one asked for in the studio, for one scene: Claude
// writes its shader (shader, the body that follows effects.ts's EFFECT_HEADER) from
// the painting and what was asked (request, then each change asked for), and
// names it (label) and says what moves (what). It has no image of its own.
export type EffectKind = "firelight" | "sky" | "glow" | "rain" | "waterfall" | "custom";
export type Effect = {
  id: string;
  kind: string;
  detect?: string;
  zones?: ObjectBox[];
  label?: string;
  what?: string;
  request?: string[];
  shader?: string;
};

export type Scene = {
  // What the scene was written from, by the generator (packages/generator).
  brief?: string;
  title: string;
  intro: string;
  imageRatio: string;
  // The part of the image visible in every frame, minus a margin.
  safe: Box;
  style: string;
  // The scene's light, for the characters' layers to match the background.
  light: string;
  // The decor, the details for realism, and the changes the author asked for
  // since, in words, each retouched into it.
  background: { prompt: string; details?: Detail[]; retouches?: string[] };
  objects: SceneObject[];
  characters: Character[];
  effects?: Effect[];
  // An exit offered by the back button, in the bottom left corner of the frame
  // (see BACK_ARROW), as an object's action offers one; shown only where the
  // game links it.
  back?: string;
  // false: the scene shows at once, without its opening (its title and its
  // intro on black), its intro going only to the logbook.
  opening?: boolean;
  // Its night, painted from its background (nuit.webp, by pnpm
  // generate-night): the light, and what Gemini was asked to change. The game
  // goes from day to night, and back, when the player waits.
  night?: { light: string; prompt: string };
};

export type Point = { x: number; y: number };

// Where an object is clicked: its box, and, drawn by hand in the studio, the
// polygon it is cut to (points, at least 3, in fractions of the image, the box
// being the smallest one around them), for oblique edges to follow the image.
// Without points, it is the whole box.
export type ObjectBox = Box & { points?: Point[] };

// Written by the generator: the detected boxes of the objects, by id, and the
// width / height ratio of each character's layer.
export type ObjectBoxes = Record<string, ObjectBox>;
export type CharacterAspects = Record<string, number>;

// A scene and what the generator found in its images (see
// packages/generator/src/generate-scene.ts). Each one is in its game's folder,
// content/worlds/<game>/scenes/<id>, with its images, listed for both apps
// (content/worlds/images.ts).
export type SceneData = { scene: Scene; objects: ObjectBoxes; aspects: CharacterAspects };
