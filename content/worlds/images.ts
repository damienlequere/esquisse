// Written by packages/generator/src/generate-scene.ts: do not edit by hand.

import newWorld2Map from "./new-world2/carte.webp";
import newWorld2SceneAtelierDesYeuxFond from "./new-world2/scenes/atelier-des-yeux/fond.webp";
import newWorld2SceneMarcheDesRuellesFond from "./new-world2/scenes/marche-des-ruelles/fond.webp";
import newWorld2SceneMarcheDesRuellesNuit from "./new-world2/scenes/marche-des-ruelles/nuit.webp";
import newWorld2SceneRuelleRougeFond from "./new-world2/scenes/ruelle-rouge/fond.webp";
import newWorld3Map from "./new-world3/carte.webp";
import newWorld3SceneCampDesVeilleursFond from "./new-world3/scenes/camp-des-veilleurs/fond.webp";
import newWorld3SceneCampDesVeilleursNuit from "./new-world3/scenes/camp-des-veilleurs/nuit.webp";
import theVillageMap from "./the-village/carte.webp";
import theVillageSceneEgliseFond from "./the-village/scenes/eglise/fond.webp";
import theVillageScenePlaceDuVillageFond from "./the-village/scenes/place-du-village/fond.webp";
import theVillageScenePlaceDuVillageNuit from "./the-village/scenes/place-du-village/nuit.webp";

// The games' images, for both apps: its map if it has one (carte.webp), opened
// from the ring menu; each scene's background, its night if it
// has one, its characters' layers, and the images of its background's
// animations, by effect (see effectFiles); and the items', by id. Each app's bundler makes each import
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
  items: Record<string, Image>;
};

export const gameImages = {
  "new-world2": {
    map: newWorld2Map,
    scenes: {
      "atelier-des-yeux": {
        background: newWorld2SceneAtelierDesYeuxFond,
        characters: {},
        effects: {},
      },
      "marche-des-ruelles": {
        background: newWorld2SceneMarcheDesRuellesFond,
        night: newWorld2SceneMarcheDesRuellesNuit,
        characters: {},
        effects: {},
      },
      "ruelle-rouge": {
        background: newWorld2SceneRuelleRougeFond,
        characters: {},
        effects: {},
      },
    },
    items: {},
  },
  "new-world3": {
    map: newWorld3Map,
    scenes: {
      "camp-des-veilleurs": {
        background: newWorld3SceneCampDesVeilleursFond,
        night: newWorld3SceneCampDesVeilleursNuit,
        characters: {},
        effects: {},
      },
    },
    items: {},
  },
  "the-village": {
    map: theVillageMap,
    scenes: {
      eglise: {
        background: theVillageSceneEgliseFond,
        characters: {},
        effects: {},
      },
      "place-du-village": {
        background: theVillageScenePlaceDuVillageFond,
        night: theVillageScenePlaceDuVillageNuit,
        characters: {},
        effects: {},
      },
    },
    items: {},
  },
};
