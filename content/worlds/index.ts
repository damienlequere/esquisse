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
import theVillageSceneEgliseAspects from "./the-village/scenes/eglise/characters.json";
import theVillageSceneEgliseObjects from "./the-village/scenes/eglise/objects.json";
import theVillageSceneEgliseScene from "./the-village/scenes/eglise/scene.json";
import theVillageScenePlaceDuVillageAspects from "./the-village/scenes/place-du-village/characters.json";
import theVillageScenePlaceDuVillageObjects from "./the-village/scenes/place-du-village/objects.json";
import theVillageScenePlaceDuVillageScene from "./the-village/scenes/place-du-village/scene.json";
import theVillageGame from "./the-village/world.json";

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
  "the-village": {
    game: theVillageGame,
    scenes: {
      eglise: {
        scene: theVillageSceneEgliseScene,
        objects: theVillageSceneEgliseObjects,
        aspects: theVillageSceneEgliseAspects,
      },
      "place-du-village": {
        scene: theVillageScenePlaceDuVillageScene,
        objects: theVillageScenePlaceDuVillageObjects,
        aspects: theVillageScenePlaceDuVillageAspects,
      },
    },
    items: {},
  },
} satisfies Record<string, GameData>;

export type GameId = keyof typeof games;

export const isGameId = (id: string): id is GameId => Object.hasOwn(games, id);
