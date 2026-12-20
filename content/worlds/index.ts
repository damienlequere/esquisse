// Written by packages/generator/src/generate-scene.ts: do not edit by hand.

import type { GameData } from "@esquisse/engine";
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

// The games, by id: each one with all its scenes, by id.
export const games = {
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
  },
} satisfies Record<string, GameData>;

export type GameId = keyof typeof games;

export const isGameId = (id: string): id is GameId => Object.hasOwn(games, id);
