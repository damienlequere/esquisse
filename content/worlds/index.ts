// Written by packages/generator/src/generate-scene.ts: do not edit by hand.

import type { GameData } from "@esquisse/engine";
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
import tristram2ScenePlaceDuCheneAspects from "./tristram2/scenes/place-du-chene/characters.json";
import tristram2ScenePlaceDuCheneObjects from "./tristram2/scenes/place-du-chene/objects.json";
import tristram2ScenePlaceDuCheneScene from "./tristram2/scenes/place-du-chene/scene.json";
import tristram2SceneRueDeLAubergeAspects from "./tristram2/scenes/rue-de-l-auberge/characters.json";
import tristram2SceneRueDeLAubergeObjects from "./tristram2/scenes/rue-de-l-auberge/objects.json";
import tristram2SceneRueDeLAubergeScene from "./tristram2/scenes/rue-de-l-auberge/scene.json";
import tristram2Game from "./tristram2/world.json";

// The games, by id: each one with all its scenes, by id, and its items.
export const games = {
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
  tristram2: {
    game: tristram2Game,
    scenes: {
      "place-du-chene": {
        scene: tristram2ScenePlaceDuCheneScene,
        objects: tristram2ScenePlaceDuCheneObjects,
        aspects: tristram2ScenePlaceDuCheneAspects,
      },
      "rue-de-l-auberge": {
        scene: tristram2SceneRueDeLAubergeScene,
        objects: tristram2SceneRueDeLAubergeObjects,
        aspects: tristram2SceneRueDeLAubergeAspects,
      },
    },
    items: {},
  },
} satisfies Record<string, GameData>;

export type GameId = keyof typeof games;

export const isGameId = (id: string): id is GameId => Object.hasOwn(games, id);
