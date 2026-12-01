// Written by packages/generator/src/generate-scene.ts: do not edit by hand.

import newWorldMap from "./new-world/carte.webp";
import newWorldScenePasserelleDesBrumesCascade from "./new-world/scenes/passerelle-des-brumes/cascade.webp";
import newWorldScenePasserelleDesBrumesFond from "./new-world/scenes/passerelle-des-brumes/fond.webp";
import newWorldScenePasserelleDesBrumesNuit from "./new-world/scenes/passerelle-des-brumes/nuit.webp";
import newWorld2Map from "./new-world2/carte.webp";
import newWorld2SceneMarcheDesRuellesFond from "./new-world2/scenes/marche-des-ruelles/fond.webp";
import newWorld2SceneMarcheDesRuellesNuit from "./new-world2/scenes/marche-des-ruelles/nuit.webp";
import newWorld2SceneRuelleRougeFond from "./new-world2/scenes/ruelle-rouge/fond.webp";
import testCarteSceneAubergeFond from "./test-carte/scenes/auberge/fond.webp";
import testCarteSceneAubergeNuit from "./test-carte/scenes/auberge/nuit.webp";
import testCarteSceneEtageFond from "./test-carte/scenes/etage/fond.webp";
import testCarteSceneEtageNuit from "./test-carte/scenes/etage/nuit.webp";
import testCarteSceneRueFond from "./test-carte/scenes/rue/fond.webp";
import testCarteSceneRueNuit from "./test-carte/scenes/rue/nuit.webp";
import tristramItemCouteau from "./tristram/items/couteau.webp";
import tristramItemLanterne from "./tristram/items/lanterne.webp";
import tristramItemPelle from "./tristram/items/pelle.webp";
import tristramSceneAubergeFond from "./tristram/scenes/auberge/fond.webp";
import tristramSceneEtageFond from "./tristram/scenes/etage/fond.webp";
import tristramSceneRueCiel from "./tristram/scenes/rue/ciel.webp";
import tristramSceneRueCielDevant from "./tristram/scenes/rue/ciel-devant.webp";
import tristramSceneRueFeu from "./tristram/scenes/rue/feu.webp";
import tristramSceneRueFond from "./tristram/scenes/rue/fond.webp";
import tristramSceneRueLueur from "./tristram/scenes/rue/lueur.webp";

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
  "test-carte": {
    scenes: {
      auberge: {
        background: testCarteSceneAubergeFond,
        night: testCarteSceneAubergeNuit,
        characters: {},
        effects: {},
      },
      etage: {
        background: testCarteSceneEtageFond,
        night: testCarteSceneEtageNuit,
        characters: {},
        effects: {},
      },
      rue: {
        background: testCarteSceneRueFond,
        night: testCarteSceneRueNuit,
        characters: {},
        effects: {},
      },
    },
    items: {},
  },
  tristram: {
    scenes: {
      auberge: {
        background: tristramSceneAubergeFond,
        characters: {},
        effects: {},
      },
      etage: {
        background: tristramSceneEtageFond,
        characters: {},
        effects: {},
      },
      rue: {
        background: tristramSceneRueFond,
        characters: {},
        effects: {
          ciel: [tristramSceneRueCiel, tristramSceneRueCielDevant],
          lueur: [tristramSceneRueLueur],
          feu: [tristramSceneRueFeu],
          pluie: [],
        },
      },
    },
    items: {
      couteau: tristramItemCouteau,
      lanterne: tristramItemLanterne,
      pelle: tristramItemPelle,
    },
  },
};
