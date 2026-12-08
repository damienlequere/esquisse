// Written by packages/generator/src/generate-scene.ts: do not edit by hand.

import type { GameData } from "@esquisse/engine";
import innsmouthSceneDigueDuPhareAspects from "./innsmouth/scenes/digue-du-phare/characters.json";
import innsmouthSceneDigueDuPhareObjects from "./innsmouth/scenes/digue-du-phare/objects.json";
import innsmouthSceneDigueDuPhareScene from "./innsmouth/scenes/digue-du-phare/scene.json";
import innsmouthSceneEntrepotEventreAspects from "./innsmouth/scenes/entrepot-eventre/characters.json";
import innsmouthSceneEntrepotEventreObjects from "./innsmouth/scenes/entrepot-eventre/objects.json";
import innsmouthSceneEntrepotEventreScene from "./innsmouth/scenes/entrepot-eventre/scene.json";
import innsmouthScenePlaceAuxPoissonsAspects from "./innsmouth/scenes/place-aux-poissons/characters.json";
import innsmouthScenePlaceAuxPoissonsObjects from "./innsmouth/scenes/place-aux-poissons/objects.json";
import innsmouthScenePlaceAuxPoissonsScene from "./innsmouth/scenes/place-aux-poissons/scene.json";
import innsmouthSceneQuaiDeWaterStreetAspects from "./innsmouth/scenes/quai-de-water-street/characters.json";
import innsmouthSceneQuaiDeWaterStreetObjects from "./innsmouth/scenes/quai-de-water-street/objects.json";
import innsmouthSceneQuaiDeWaterStreetScene from "./innsmouth/scenes/quai-de-water-street/scene.json";
import innsmouthSceneVaseDuBassinAspects from "./innsmouth/scenes/vase-du-bassin/characters.json";
import innsmouthSceneVaseDuBassinObjects from "./innsmouth/scenes/vase-du-bassin/objects.json";
import innsmouthSceneVaseDuBassinScene from "./innsmouth/scenes/vase-du-bassin/scene.json";
import innsmouthGame from "./innsmouth/world.json";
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
  innsmouth: {
    game: innsmouthGame,
    scenes: {
      "digue-du-phare": {
        scene: innsmouthSceneDigueDuPhareScene,
        objects: innsmouthSceneDigueDuPhareObjects,
        aspects: innsmouthSceneDigueDuPhareAspects,
      },
      "entrepot-eventre": {
        scene: innsmouthSceneEntrepotEventreScene,
        objects: innsmouthSceneEntrepotEventreObjects,
        aspects: innsmouthSceneEntrepotEventreAspects,
      },
      "place-aux-poissons": {
        scene: innsmouthScenePlaceAuxPoissonsScene,
        objects: innsmouthScenePlaceAuxPoissonsObjects,
        aspects: innsmouthScenePlaceAuxPoissonsAspects,
      },
      "quai-de-water-street": {
        scene: innsmouthSceneQuaiDeWaterStreetScene,
        objects: innsmouthSceneQuaiDeWaterStreetObjects,
        aspects: innsmouthSceneQuaiDeWaterStreetAspects,
      },
      "vase-du-bassin": {
        scene: innsmouthSceneVaseDuBassinScene,
        objects: innsmouthSceneVaseDuBassinObjects,
        aspects: innsmouthSceneVaseDuBassinAspects,
      },
    },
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
  },
} satisfies Record<string, GameData>;

export type GameId = keyof typeof games;

export const isGameId = (id: string): id is GameId => Object.hasOwn(games, id);
