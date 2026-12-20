import type { Game } from "./types.ts";

// Where the player stands on the game's map, in a scene: a point in the map's
// square, 0 to 100 from its top left, where its layout puts the scene's view,
// or else where its map puts its place. Shown on the map opened in the game
// (the web's Scene and the mobile app's).
export type MapSight = { x: number; y: number };

export const mapSight = (game: Game, id: string): MapSight | undefined => {
  const layout = game.generation?.layout;
  const view = layout?.views[id];
  if (layout !== undefined && view !== undefined)
    return { x: (view.at.x / layout.side) * 100, y: (1 - view.at.y / layout.side) * 100 };
  const place = game.generation?.map?.places[id];
  return place === undefined ? undefined : { x: place.x * 100, y: place.y * 100 };
};
