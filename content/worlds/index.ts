// Written by packages/generator/src/generate-scene.ts: do not edit by hand.

import type { GameData } from "@esquisse/engine";
import newWorldScenePasserelleDesBrumesAspects from "./new-world/scenes/passerelle-des-brumes/characters.json";
import newWorldScenePasserelleDesBrumesObjects from "./new-world/scenes/passerelle-des-brumes/objects.json";
import newWorldScenePasserelleDesBrumesScene from "./new-world/scenes/passerelle-des-brumes/scene.json";
import newWorldGame from "./new-world/world.json";
import newWorld2SceneMarcheDesRuellesAspects from "./new-world2/scenes/marche-des-ruelles/characters.json";
import newWorld2SceneMarcheDesRuellesObjects from "./new-world2/scenes/marche-des-ruelles/objects.json";
import newWorld2SceneMarcheDesRuellesScene from "./new-world2/scenes/marche-des-ruelles/scene.json";
import newWorld2SceneRuelleRougeAspects from "./new-world2/scenes/ruelle-rouge/characters.json";
import newWorld2SceneRuelleRougeObjects from "./new-world2/scenes/ruelle-rouge/objects.json";
import newWorld2SceneRuelleRougeScene from "./new-world2/scenes/ruelle-rouge/scene.json";
import newWorld2Game from "./new-world2/world.json";
import testCarteSceneAubergeAspects from "./test-carte/scenes/auberge/characters.json";
import testCarteSceneAubergeObjects from "./test-carte/scenes/auberge/objects.json";
import testCarteSceneAubergeScene from "./test-carte/scenes/auberge/scene.json";
import testCarteSceneEtageAspects from "./test-carte/scenes/etage/characters.json";
import testCarteSceneEtageObjects from "./test-carte/scenes/etage/objects.json";
import testCarteSceneEtageScene from "./test-carte/scenes/etage/scene.json";
import testCarteSceneRueAspects from "./test-carte/scenes/rue/characters.json";
import testCarteSceneRueObjects from "./test-carte/scenes/rue/objects.json";
import testCarteSceneRueScene from "./test-carte/scenes/rue/scene.json";
import testCarteGame from "./test-carte/world.json";
import { ITEMS as tristramItems } from "./tristram/items/index.ts";
import tristramSceneAubergeAspects from "./tristram/scenes/auberge/characters.json";
import tristramSceneAubergeObjects from "./tristram/scenes/auberge/objects.json";
import tristramSceneAubergeScene from "./tristram/scenes/auberge/scene.json";
import tristramSceneEtageAspects from "./tristram/scenes/etage/characters.json";
import tristramSceneEtageObjects from "./tristram/scenes/etage/objects.json";
import tristramSceneEtageScene from "./tristram/scenes/etage/scene.json";
import tristramSceneRueAspects from "./tristram/scenes/rue/characters.json";
import tristramSceneRueObjects from "./tristram/scenes/rue/objects.json";
import tristramSceneRueScene from "./tristram/scenes/rue/scene.json";
import tristramGame from "./tristram/world.json";

// The games, by id: each one with all its scenes, by id, and its items.
export const games = {
  "new-world": {
    game: newWorldGame,
    scenes: {
      "passerelle-des-brumes": {
        scene: newWorldScenePasserelleDesBrumesScene,
        objects: newWorldScenePasserelleDesBrumesObjects,
        aspects: newWorldScenePasserelleDesBrumesAspects,
      },
    },
    items: {},
  },
  "new-world2": {
    game: newWorld2Game,
    scenes: {
      "marche-des-ruelles": {
        scene: newWorld2SceneMarcheDesRuellesScene,
        objects: newWorld2SceneMarcheDesRuellesObjects,
        aspects: newWorld2SceneMarcheDesRuellesAspects,
      },
      "ruelle-rouge": {
        scene: newWorld2SceneRuelleRougeScene,
        objects: newWorld2SceneRuelleRougeObjects,
        aspects: newWorld2SceneRuelleRougeAspects,
      },
    },
    items: {},
  },
  "test-carte": {
    game: testCarteGame,
    scenes: {
      auberge: {
        scene: testCarteSceneAubergeScene,
        objects: testCarteSceneAubergeObjects,
        aspects: testCarteSceneAubergeAspects,
      },
      etage: {
        scene: testCarteSceneEtageScene,
        objects: testCarteSceneEtageObjects,
        aspects: testCarteSceneEtageAspects,
      },
      rue: {
        scene: testCarteSceneRueScene,
        objects: testCarteSceneRueObjects,
        aspects: testCarteSceneRueAspects,
      },
    },
    items: {},
  },
  tristram: {
    game: tristramGame,
    scenes: {
      auberge: {
        scene: tristramSceneAubergeScene,
        objects: tristramSceneAubergeObjects,
        aspects: tristramSceneAubergeAspects,
      },
      etage: {
        scene: tristramSceneEtageScene,
        objects: tristramSceneEtageObjects,
        aspects: tristramSceneEtageAspects,
      },
      rue: {
        scene: tristramSceneRueScene,
        objects: tristramSceneRueObjects,
        aspects: tristramSceneRueAspects,
      },
    },
    items: tristramItems,
  },
} satisfies Record<string, GameData>;

export type GameId = keyof typeof games;

export const isGameId = (id: string): id is GameId => Object.hasOwn(games, id);
