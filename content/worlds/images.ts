// Written by packages/generator/src/generate-scene.ts: do not edit by hand.

import newWorldMap from "./new-world/carte.webp";
import newWorldScenePasserelleDesBrumesCascade from "./new-world/scenes/passerelle-des-brumes/cascade.webp";
import newWorldScenePasserelleDesBrumesFond from "./new-world/scenes/passerelle-des-brumes/fond.webp";
import newWorldScenePasserelleDesBrumesNuit from "./new-world/scenes/passerelle-des-brumes/nuit.webp";
import newWorld2Map from "./new-world2/carte.webp";
import newWorld2SceneMarcheDesRuellesFond from "./new-world2/scenes/marche-des-ruelles/fond.webp";
import newWorld2SceneMarcheDesRuellesNuit from "./new-world2/scenes/marche-des-ruelles/nuit.webp";
import newWorld2SceneRuelleRougeFond from "./new-world2/scenes/ruelle-rouge/fond.webp";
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
  "new-world": {
    map: newWorldMap,
    scenes: {
      "passerelle-des-brumes": {
        background: newWorldScenePasserelleDesBrumesFond,
        night: newWorldScenePasserelleDesBrumesNuit,
        characters: {},
        effects: {
          cascade: [newWorldScenePasserelleDesBrumesCascade],
          pluie: [],
        },
      },
    },
    items: {},
  },
  "new-world2": {
    map: newWorld2Map,
    scenes: {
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
