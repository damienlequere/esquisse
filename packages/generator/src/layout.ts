// A game's layout (see Layout in packages/engine): its world as simple shapes,
// the one description the map and the scenes are generated from. Here, what is
// computed from it without drawing it: the height of its ground, what stands
// where, the place of a point on the map, the words for a direction and for
// the light of a view, and what is wrong or odd in it. greybox.ts draws it.

import type {
  Layout,
  LayoutBox,
  LayoutPath,
  LayoutPoint,
  LayoutView,
  SkyBody,
  World,
} from "@esquisse/engine";
import { ID } from "./registry.ts";

// The height of the player's eyes above the ground.
export const EYE = 1.7;

// The field of view along the longest side of a scene's image, in degrees.
export const FIELD = 75;

export const rad = (degrees: number) => (degrees * Math.PI) / 180;
const deg = (radians: number) => (radians * 180) / Math.PI;
const clamp = (t: number) => Math.min(1, Math.max(0, t));
const smooth = (t: number) => clamp(t) * clamp(t) * (3 - 2 * clamp(t));

// An angle brought back between -180 (excluded) and 180: negative to the left.
export const turned = (degrees: number) => {
  const a = ((degrees % 360) + 360) % 360;
  return a > 180 ? a - 360 : a;
};

// The direction of b seen from a, in degrees from the north, clockwise.
export const bearing = (a: LayoutPoint, b: LayoutPoint) => deg(Math.atan2(b.x - a.x, b.y - a.y));

export const distance = (a: LayoutPoint, b: LayoutPoint) => Math.hypot(b.x - a.x, b.y - a.y);

// ── The ground ───────────────────────────────────────────────────────────────

// The height of the ground at a point: its shapes, added.
export const heightAt = (layout: Layout, x: number, y: number) => {
  let h = 0;
  for (const g of layout.ground) {
    if (g.kind === "slope") {
      const dx = g.to.x - g.from.x;
      const dy = g.to.y - g.from.y;
      const length = dx * dx + dy * dy;
      if (length > 0) h += g.height * clamp(((x - g.from.x) * dx + (y - g.from.y) * dy) / length);
      continue;
    }
    if (g.radius <= 0) continue;
    const d = Math.hypot(x - g.at.x, y - g.at.y) / g.radius;
    // A plateau is flat on most of its radius, a hill round all along.
    h += g.height * (g.kind === "plateau" ? smooth((1 - d) / 0.3) : smooth(1 - d));
  }
  return h;
};

// ── What stands where ────────────────────────────────────────────────────────

// A point in a box's own axes: along its width, then its depth.
const local = (box: LayoutBox, p: LayoutPoint) => {
  const t = rad(box.turn);
  const dx = p.x - box.at.x;
  const dy = p.y - box.at.y;
  return { u: dx * Math.cos(t) - dy * Math.sin(t), v: dx * Math.sin(t) + dy * Math.cos(t) };
};

// A box's own point (fractions of its half width and half depth) in the world.
export const cornerOf = (box: LayoutBox, u: number, v: number): LayoutPoint => {
  const t = rad(box.turn);
  const a = (u * box.width) / 2;
  const b = (v * box.depth) / 2;
  return {
    x: box.at.x + a * Math.cos(t) + b * Math.sin(t),
    y: box.at.y - a * Math.sin(t) + b * Math.cos(t),
  };
};

// Whether a point is under a shape: a box, or the ellipse of a cylinder or a
// cone.
export const under = (box: LayoutBox, p: LayoutPoint, round = false) => {
  const { u, v } = local(box, p);
  const a = (2 * u) / box.width;
  const b = (2 * v) / box.depth;
  return round ? a * a + b * b <= 1 : Math.abs(a) <= 1 && Math.abs(b) <= 1;
};

export const isRound = (shape: string) => shape !== "box";

// How far a point is from a path's line.
export const toPath = (path: LayoutPath, p: LayoutPoint) => {
  let best = Number.POSITIVE_INFINITY;
  for (let i = 0; i + 1 < path.points.length; i++) {
    const a = path.points[i] as LayoutPoint;
    const b = path.points[i + 1] as LayoutPoint;
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const length = dx * dx + dy * dy;
    const t = length === 0 ? 0 : clamp(((p.x - a.x) * dx + (p.y - a.y) * dy) / length);
    best = Math.min(best, Math.hypot(p.x - a.x - t * dx, p.y - a.y - t * dy));
  }
  return best;
};

// A path's points, one every few metres.
const along = (path: LayoutPath, step: number) => {
  const points: LayoutPoint[] = [];
  for (let i = 0; i + 1 < path.points.length; i++) {
    const a = path.points[i] as LayoutPoint;
    const b = path.points[i + 1] as LayoutPoint;
    const n = Math.max(1, Math.ceil(distance(a, b) / step));
    for (let k = 0; k <= n; k++)
      points.push({ x: a.x + ((b.x - a.x) * k) / n, y: a.y + ((b.y - a.y) * k) / n });
  }
  return points;
};

// ── The map ──────────────────────────────────────────────────────────────────

const thousandth = (v: number) => Math.round(clamp(v) * 1000) / 1000;

// A point of the world on the map, north up: fractions of the image, x from
// the left, y from the top.
export const onMap = (layout: Layout, p: LayoutPoint) => ({
  x: thousandth(p.x / layout.side),
  y: thousandth(1 - p.y / layout.side),
});

// ── The words ────────────────────────────────────────────────────────────────

const COMPASS = [
  "le nord",
  "le nord-est",
  "l'est",
  "le sud-est",
  "le sud",
  "le sud-ouest",
  "l'ouest",
  "le nord-ouest",
];

// A direction of the world, in words: « le nord-ouest ».
export const compass = (degrees: number) =>
  COMPASS[Math.round((((degrees % 360) + 360) % 360) / 45) % 8] as string;

// A direction seen from a view, in words: « devant à gauche ».
export const sideWords = (view: LayoutView, direction: number) => {
  const r = turned(direction - view.heading);
  const a = Math.abs(r);
  const side = r > 0 ? "à droite" : "à gauche";
  if (a <= 20) return "devant";
  if (a <= 70) return `devant ${side}`;
  if (a <= 110) return side;
  if (a <= 160) return `derrière ${side}`;
  return "derrière";
};

// What lights the game's hour: the sun, down to its last glow under the
// horizon, or else the moon.
export const dayLight = (layout: Layout) =>
  layout.sun.elevation > -6
    ? { body: layout.sun, name: "le soleil" }
    : { body: layout.moon, name: "la lune" };

const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

// Where the sun or the moon is for a view, and what it does to its light.
export const lightWords = (view: LayoutView, body: SkyBody, name: string) => {
  const e = body.elevation;
  const height =
    e <= 0
      ? "juste sous l'horizon, où il ne reste que sa lueur"
      : e < 12
        ? "au ras de l'horizon"
        : e < 35
          ? "bas dans le ciel"
          : e < 65
            ? "haut dans le ciel"
            : "presque au zénith";
  const r = turned(body.azimuth - view.heading);
  const a = Math.abs(r);
  const [side, other] = r > 0 ? ["droite", "gauche"] : ["gauche", "droite"];
  const from =
    a <= 25
      ? "face au regard : le décor est à contre-jour, et les ombres viennent vers le joueur"
      : a >= 155
        ? "dans le dos du joueur : le décor est éclairé de face, et les ombres partent vers le fond"
        : `à ${side}${a > 100 ? ", en arrière" : a < 60 ? ", en avant" : ""} : la lumière vient de la ${side}, et les ombres s'allongent vers la ${other}`;
  return `${capital(name)} est ${height}, vers ${compass(body.azimuth)} (azimut ${Math.round(body.azimuth)}°, hauteur ${Math.round(e)}°), ${from}.`;
};

// ── The checks ───────────────────────────────────────────────────────────────

// The plan a layout is checked against: its scenes, with their exits.
export type LayoutPlan = {
  world: World;
  scenes: {
    id: string;
    exits: { id: string; to: string; zone: { x: string; y: string } }[];
    back: string | null;
  }[];
};

// What is wrong with a layout (errors: nothing can be made from it) and what
// is only odd (warnings: its author sees them, and decides).
export const layoutProblems = (layout: Layout, { world, scenes }: LayoutPlan) => {
  const errors: string[] = [];
  const warnings: string[] = [];
  const { side } = layout;
  if (!(side >= 40 && side <= 20000)) {
    errors.push(`side (${side}) est le côté du monde en mètres, entre 40 et 20000`);
    return { errors, warnings };
  }
  const inside = (p: LayoutPoint) => p.x >= 0 && p.x <= side && p.y >= 0 && p.y <= side;
  const numbers = (what: string, values: number[]) => {
    if (!values.every(Number.isFinite)) errors.push(`${what} : un nombre n'en est pas un`);
  };

  for (const [i, g] of layout.ground.entries()) {
    const what = `ground[${i}] (${g.kind})`;
    if (g.kind === "slope") {
      numbers(what, [g.from.x, g.from.y, g.to.x, g.to.y, g.height]);
      if (distance(g.from, g.to) < 0.5) errors.push(`${what} : from et to sont le même point`);
    } else {
      numbers(what, [g.at.x, g.at.y, g.radius, g.height]);
      if (!(g.radius > 0)) errors.push(`${what} : radius doit être positif`);
    }
  }

  const ids = new Set<string>();
  const named = (what: string, id: string) => {
    if (!ID.test(id)) errors.push(`${what} : l'id n'est pas en minuscules, chiffres et tirets`);
    else if (ids.has(id)) errors.push(`${what} : l'id est donné deux fois`);
    ids.add(id);
  };
  const box = (what: string, b: LayoutBox) => {
    numbers(what, [b.at.x, b.at.y, b.width, b.depth, b.height, b.turn]);
    if (!(b.width > 0 && b.depth > 0 && b.height > 0))
      errors.push(`${what} : width, depth et height doivent être positifs`);
    // Only a landmark seen from afar may stand outside the map's square.
    if (Math.abs(b.at.x - side / 2) > 3.5 * side || Math.abs(b.at.y - side / 2) > 3.5 * side)
      errors.push(`${what} est à plus de trois fois le côté du monde de son carré`);
  };

  for (const b of layout.buildings) {
    named(`le bâtiment « ${b.id} »`, b.id);
    box(`le bâtiment « ${b.id} »`, b);
    if (!inside(b.at))
      errors.push(`le bâtiment « ${b.id} » : son centre est hors du carré (0 à ${side})`);
  }
  const known = new Set(world.landmarks.map((l) => l.id));
  for (const l of layout.landmarks) {
    const what = `le repère « ${l.id} »`;
    box(what, l);
    numbers(what, [l.base]);
    if (!known.has(l.id)) errors.push(`${what} n'est pas un repère du monde`);
    if (ids.has(l.id)) errors.push(`${what} a l'id d'un bâtiment`);
    if (!["box", "cylinder", "cone"].includes(l.shape))
      errors.push(`${what} : shape est box, cylinder ou cone`);
  }
  for (const id of known)
    if (!layout.landmarks.some((l) => l.id === id))
      errors.push(`le repère du monde « ${id} » n'a aucun volume`);
  for (const [kind, paths] of [
    ["la route", layout.roads],
    ["l'eau", layout.water],
  ] as const)
    for (const p of paths) {
      const what = `${kind} « ${p.id} »`;
      named(what, p.id);
      numbers(what, [p.width, ...p.points.flatMap((q) => [q.x, q.y])]);
      if (p.points.length < 2) errors.push(`${what} : il lui faut au moins deux points`);
      if (!(p.width > 0)) errors.push(`${what} : width doit être positif`);
    }
  for (const [name, body] of [
    ["sun", layout.sun],
    ["moon", layout.moon],
  ] as const) {
    numbers(name, [body.azimuth, body.elevation]);
    if (!(body.elevation >= -90 && body.elevation <= 90))
      errors.push(`${name} : elevation est entre -90 et 90`);
  }

  // Every scene of the plan has its view, and only they do.
  const planned = new Set(scenes.map((s) => s.id));
  for (const id of Object.keys(layout.views))
    if (!planned.has(id)) errors.push(`la vue « ${id} » n'est pas une scène du plan`);
  const shapes = [
    ...layout.buildings.map((b) => ({ id: b.id, box: b as LayoutBox, round: false })),
    ...layout.landmarks.map((l) => ({ id: l.id, box: l as LayoutBox, round: isRound(l.shape) })),
  ];
  for (const { id } of scenes) {
    const view = layout.views[id];
    const what = `la vue de « ${id} »`;
    if (view === undefined) {
      errors.push(`la scène « ${id} » n'a pas de vue`);
      continue;
    }
    numbers(what, [view.at.x, view.at.y, view.heading, view.up ?? 0]);
    if ((view.up ?? 0) < 0) errors.push(`${what} : up ne peut pas être négatif`);
    if (!inside(view.at)) errors.push(`${what} est hors du carré (0 à ${side})`);
    if (view.inside !== undefined) {
      const around = shapes.filter((s) => s.id === view.inside);
      if (around.length === 0)
        errors.push(`${what} : inside « ${view.inside} » n'est ni un bâtiment ni un repère`);
      else if (!around.some((s) => under(s.box, view.at, s.round)))
        errors.push(`${what} est dite dans « ${view.inside} », mais son point est dehors`);
      continue;
    }
    // Outside, the player stands in the open, or on what is under their feet.
    const hit = shapes.find(
      (s) => under(s.box, view.at, s.round) && (view.up ?? 0) < s.box.height - 0.5,
    );
    if (hit !== undefined)
      errors.push(
        `${what} est sous « ${hit.id} » : dehors, le joueur se tient à l'air libre, ou dessus, up étant alors sa hauteur (${hit.box.height} m)`,
      );
    const wet = layout.water.find((w) => toPath(w, view.at) < w.width / 2);
    if (wet !== undefined) warnings.push(`${what} est dans l'eau (« ${wet.id} »)`);
    if (layout.roads.length > 0 && !layout.roads.some((r) => toPath(r, view.at) <= 25))
      warnings.push(`${what} est à plus de 25 m de toute route : aucun chemin n'y mène`);
  }
  if (errors.length > 0) return { errors, warnings };

  // The map's square is the size of what the scenes span.
  const all = scenes.map((s) => (layout.views[s.id] as LayoutView).at);
  const span = Math.max(
    Math.max(...all.map((p) => p.x)) - Math.min(...all.map((p) => p.x)),
    Math.max(...all.map((p) => p.y)) - Math.min(...all.map((p) => p.y)),
  );
  if (scenes.length > 1 && span < 0.4 * side)
    warnings.push(
      `les scènes ne s'étendent que sur ${Math.round(span)} m d'un carré de ${Math.round(side)} m : la carte les montrerait toutes au même endroit ; side est au plus ${Math.round(span / 0.5)} m, le carré cadré sur les scènes, les repères lointains pouvant en sortir`,
    );
  const margin = 0.06 * side;
  for (const [i, p] of all.entries())
    if (p.x < margin || p.x > side - margin || p.y < margin || p.y > side - margin)
      warnings.push(`la vue de « ${scenes[i]?.id} » est collée au bord du carré`);

  // Nothing is built on a road or in the water.
  for (const [kind, paths] of [
    ["la route", layout.roads],
    ["l'eau", layout.water],
  ] as const)
    for (const p of paths) {
      const points = along(p, Math.max(1, p.width / 2));
      // Not what spans or bars it: a bridge, a gate, a wall are named, or
      // long and narrow.
      const hit = shapes.find(
        (s) =>
          Math.min(s.box.width, s.box.depth) > 4 &&
          !/pont|portail|porte|passerelle|gue|arche/.test(s.id) &&
          points.some((q) => under(s.box, q, s.round)),
      );
      if (hit !== undefined) warnings.push(`« ${hit.id} » est sur ${kind} « ${p.id} »`);
    }

  // Two scenes are two places; an exit's side is the side of where it leads.
  for (const [i, a] of scenes.entries()) {
    const from = layout.views[a.id] as LayoutView;
    for (const b of scenes.slice(i + 1)) {
      const d = distance(from.at, (layout.views[b.id] as LayoutView).at);
      if (d < 6)
        warnings.push(`« ${a.id} » et « ${b.id} » sont vues du même endroit (à ${d.toFixed(1)} m)`);
    }
    if (from.inside !== undefined) continue;
    for (const e of a.exits) {
      const to = layout.views[e.to];
      if (to === undefined || e.id === a.back) continue;
      const r = turned(bearing(from.at, to.at) - from.heading);
      const wrong =
        (e.zone.x === "left" && r > 25) ||
        (e.zone.x === "right" && r < -25) ||
        (e.zone.x === "center" && Math.abs(r) > 60) ||
        Math.abs(r) > 120;
      if (wrong)
        warnings.push(
          `« ${a.id} » : la sortie « ${e.id} » est ${e.zone.x === "left" ? "à gauche" : e.zone.x === "right" ? "à droite" : "au centre"} de l'image, mais « ${e.to} » est ${sideWords(from, bearing(from.at, to.at))} (${Math.round(r)}° du regard)`,
        );
    }
  }
  return { errors, warnings };
};
