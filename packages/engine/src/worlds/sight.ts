import { isLandscape } from "../scenes/layout.ts";
import type { Scene } from "../scenes/types.ts";
import type { Game } from "./types.ts";

// Where the player stands on the game's map, in a scene, and what they see
// from there: a point and, where the game has its layout, the field of view of
// the scene's image toward where it looks (as greybox.ts sees it: 75° along its
// longest side), both in the map's square, 0 to 100 from its top left. Shown
// on the map opened in the game (the web's Scene and the mobile app's).
export type MapSight = {
  x: number;
  y: number;
  // The field of view, a slice of a disc around the point; none for a game
  // with its map but without its layout.
  field?: string;
};

const FIELD = 75;
// How far the field of view reaches on the map, from the point, of its side.
const REACH = 9;
const rad = (degrees: number) => (degrees * Math.PI) / 180;

// The field of view across the image: 75° along a landscape's width, less along
// a portrait's (9:16).
const fieldAcross = (scene: Pick<Scene, "imageRatio">) =>
  isLandscape(scene) ? FIELD : (2 * Math.atan((Math.tan(rad(FIELD / 2)) * 9) / 16) * 180) / Math.PI;

export const mapSight = (
  game: Game,
  id: string,
  scene: Pick<Scene, "imageRatio">,
): MapSight | undefined => {
  const layout = game.generation?.layout;
  const view = layout?.views[id];
  if (layout !== undefined && view !== undefined) {
    const x = (view.at.x / layout.side) * 100;
    const y = (1 - view.at.y / layout.side) * 100;
    const half = fieldAcross(scene) / 2;
    // A direction, from the north clockwise, on the map (y down).
    const toward = (degrees: number) => ({
      x: x + Math.sin(rad(degrees)) * REACH,
      y: y - Math.cos(rad(degrees)) * REACH,
    });
    const a = toward(view.heading - half);
    const b = toward(view.heading + half);
    const n = (v: number) => Math.round(v * 100) / 100;
    return {
      x,
      y,
      field: `M${n(x)},${n(y)} L${n(a.x)},${n(a.y)} A${REACH},${REACH} 0 0 1 ${n(b.x)},${n(b.y)} Z`,
    };
  }
  const place = game.generation?.map?.places[id];
  return place === undefined ? undefined : { x: place.x * 100, y: place.y * 100 };
};
