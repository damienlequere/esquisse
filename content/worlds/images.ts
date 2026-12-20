// Written by packages/generator/src/generate-scene.ts: do not edit by hand.

import villageMap from "./village/carte-voyage.webp";
import villageSceneCheminDeLaCreteFond from "./village/scenes/chemin-de-la-crete/fond.webp";
import villageSceneCheminDeLaCreteNuit from "./village/scenes/chemin-de-la-crete/nuit.webp";
import villageSceneCourDesGrangesFond from "./village/scenes/cour-des-granges/fond.webp";
import villageSceneCourDesGrangesNuit from "./village/scenes/cour-des-granges/nuit.webp";
import villageSceneCourDuMoulinFond from "./village/scenes/cour-du-moulin/fond.webp";
import villageSceneCourDuMoulinNuit from "./village/scenes/cour-du-moulin/nuit.webp";
import villageSceneEgliseSaintMartinFond from "./village/scenes/eglise-saint-martin/fond.webp";
import villageSceneEgliseSaintMartinNuit from "./village/scenes/eglise-saint-martin/nuit.webp";
import villageScenePlaceDuVillageFond from "./village/scenes/place-du-village/fond.webp";
import villageScenePlaceDuVillageNuit from "./village/scenes/place-du-village/nuit.webp";

// The games' images, for both apps: its map if it has one (its travel map,
// carte-voyage.webp, otherwise carte.webp), opened
// from the ring menu; each scene's background, its night if it
// has one, its characters' layers, and the images of its background's
// animations, by effect (see effectFiles). Each app's bundler makes each import
// what it shows: Next a StaticImageData, Metro an ImageSourcePropType. Each
// app gives that type as Image, and its own declaration of *.webp checks it
// (next/image-types/global, apps/mobile/webp.d.ts).
export type SceneImages<Image> = {
  background: Image;
  night?: Image;
  characters: Record<string, Image>;
  effects: Record<string, Image[]>;
};
export type GameImages<Image> = {
  map?: Image;
  scenes: Record<string, SceneImages<Image>>;
};

export const gameImages = {
  village: {
    map: villageMap,
    scenes: {
      "chemin-de-la-crete": {
        background: villageSceneCheminDeLaCreteFond,
        night: villageSceneCheminDeLaCreteNuit,
        characters: {},
        effects: {},
      },
      "cour-des-granges": {
        background: villageSceneCourDesGrangesFond,
        night: villageSceneCourDesGrangesNuit,
        characters: {},
        effects: {},
      },
      "cour-du-moulin": {
        background: villageSceneCourDuMoulinFond,
        night: villageSceneCourDuMoulinNuit,
        characters: {},
        effects: {
          roue: [],
        },
      },
      "eglise-saint-martin": {
        background: villageSceneEgliseSaintMartinFond,
        night: villageSceneEgliseSaintMartinNuit,
        characters: {},
        effects: {},
      },
      "place-du-village": {
        background: villageScenePlaceDuVillageFond,
        night: villageScenePlaceDuVillageNuit,
        characters: {},
        effects: {},
      },
    },
  },
};
