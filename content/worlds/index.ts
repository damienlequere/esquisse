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
import villageSceneCheminDeLaCreteAspects from "./village/scenes/chemin-de-la-crete/characters.json";
import villageSceneCheminDeLaCreteObjects from "./village/scenes/chemin-de-la-crete/objects.json";
import villageSceneCheminDeLaCreteScene from "./village/scenes/chemin-de-la-crete/scene.json";
import villageSceneCourDesGrangesAspects from "./village/scenes/cour-des-granges/characters.json";
import villageSceneCourDesGrangesObjects from "./village/scenes/cour-des-granges/objects.json";
import villageSceneCourDesGrangesScene from "./village/scenes/cour-des-granges/scene.json";
import villageSceneCourDuMoulinAspects from "./village/scenes/cour-du-moulin/characters.json";
import villageSceneCourDuMoulinObjects from "./village/scenes/cour-du-moulin/objects.json";
import villageSceneCourDuMoulinScene from "./village/scenes/cour-du-moulin/scene.json";
import villageSceneEgliseSaintMartinAspects from "./village/scenes/eglise-saint-martin/characters.json";
import villageSceneEgliseSaintMartinObjects from "./village/scenes/eglise-saint-martin/objects.json";
import villageSceneEgliseSaintMartinScene from "./village/scenes/eglise-saint-martin/scene.json";
import villageScenePlaceDuVillageAspects from "./village/scenes/place-du-village/characters.json";
import villageScenePlaceDuVillageObjects from "./village/scenes/place-du-village/objects.json";
import villageScenePlaceDuVillageScene from "./village/scenes/place-du-village/scene.json";
import villageGame from "./village/world.json";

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
  village: {
    game: villageGame,
    scenes: {
      "chemin-de-la-crete": {
        scene: villageSceneCheminDeLaCreteScene,
        objects: villageSceneCheminDeLaCreteObjects,
        aspects: villageSceneCheminDeLaCreteAspects,
      },
      "cour-des-granges": {
        scene: villageSceneCourDesGrangesScene,
        objects: villageSceneCourDesGrangesObjects,
        aspects: villageSceneCourDesGrangesAspects,
      },
      "cour-du-moulin": {
        scene: villageSceneCourDuMoulinScene,
        objects: villageSceneCourDuMoulinObjects,
        aspects: villageSceneCourDuMoulinAspects,
      },
      "eglise-saint-martin": {
        scene: villageSceneEgliseSaintMartinScene,
        objects: villageSceneEgliseSaintMartinObjects,
        aspects: villageSceneEgliseSaintMartinAspects,
      },
      "place-du-village": {
        scene: villageScenePlaceDuVillageScene,
        objects: villageScenePlaceDuVillageObjects,
        aspects: villageScenePlaceDuVillageAspects,
      },
    },
    items: {},
  },
} satisfies Record<string, GameData>;

export type GameId = keyof typeof games;

export const isGameId = (id: string): id is GameId => Object.hasOwn(games, id);
