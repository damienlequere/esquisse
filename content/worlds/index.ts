// Written by packages/generator/src/generate-scene.ts: do not edit by hand.

import type { GameData } from "@esquisse/engine";
import newWorld2SceneAtelierDesYeuxAspects from "./new-world2/scenes/atelier-des-yeux/characters.json";
import newWorld2SceneAtelierDesYeuxObjects from "./new-world2/scenes/atelier-des-yeux/objects.json";
import newWorld2SceneAtelierDesYeuxScene from "./new-world2/scenes/atelier-des-yeux/scene.json";
import newWorld2SceneMarcheDesRuellesAspects from "./new-world2/scenes/marche-des-ruelles/characters.json";
import newWorld2SceneMarcheDesRuellesObjects from "./new-world2/scenes/marche-des-ruelles/objects.json";
import newWorld2SceneMarcheDesRuellesScene from "./new-world2/scenes/marche-des-ruelles/scene.json";
import newWorld2SceneRuelleRougeAspects from "./new-world2/scenes/ruelle-rouge/characters.json";
import newWorld2SceneRuelleRougeObjects from "./new-world2/scenes/ruelle-rouge/objects.json";
import newWorld2SceneRuelleRougeScene from "./new-world2/scenes/ruelle-rouge/scene.json";
import newWorld2Game from "./new-world2/world.json";
import newWorld3SceneCampDesVeilleursAspects from "./new-world3/scenes/camp-des-veilleurs/characters.json";
import newWorld3SceneCampDesVeilleursObjects from "./new-world3/scenes/camp-des-veilleurs/objects.json";
import newWorld3SceneCampDesVeilleursScene from "./new-world3/scenes/camp-des-veilleurs/scene.json";
import newWorld3Game from "./new-world3/world.json";
import theVillageSceneEgliseAspects from "./the-village/scenes/eglise/characters.json";
import theVillageSceneEgliseObjects from "./the-village/scenes/eglise/objects.json";
import theVillageSceneEgliseScene from "./the-village/scenes/eglise/scene.json";
import theVillageScenePlaceDuVillageAspects from "./the-village/scenes/place-du-village/characters.json";
import theVillageScenePlaceDuVillageObjects from "./the-village/scenes/place-du-village/objects.json";
import theVillageScenePlaceDuVillageScene from "./the-village/scenes/place-du-village/scene.json";
import theVillageGame from "./the-village/world.json";

// The games, by id: each one with all its scenes, by id, and its items.
export const games = {
  "new-world2": {
    game: newWorld2Game,
    scenes: {
      "atelier-des-yeux": {
        scene: newWorld2SceneAtelierDesYeuxScene,
        objects: newWorld2SceneAtelierDesYeuxObjects,
        aspects: newWorld2SceneAtelierDesYeuxAspects,
      },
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
  "new-world3": {
    game: newWorld3Game,
    scenes: {
      "camp-des-veilleurs": {
        scene: newWorld3SceneCampDesVeilleursScene,
        objects: newWorld3SceneCampDesVeilleursObjects,
        aspects: newWorld3SceneCampDesVeilleursAspects,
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
