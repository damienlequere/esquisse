// A game's layout (see layout.ts), drawn as it is: grey volumes, no detail.
// From above, north up, it is what the map is painted over (groundPlan), and,
// with its names, what its author validates (layoutSheet); from a scene's
// viewpoint, at eye level, it is what that scene is painted over (viewOf),
// with what is seen from there and where in the image, counted in the drawing
// itself, and told to Claude in words (viewWords).

import type { Layout, LayoutBox, LayoutPoint, LayoutView, PlannedExit } from "@esquisse/engine";
import sharp from "sharp";
import {
  bearing,
  compass,
  cornerOf,
  dayLight,
  distance,
  EYE,
  FIELD,
  heightAt,
  isRound,
  lightWords,
  onMap,
  rad,
  sideWords,
  toPath,
} from "./layout.ts";

type Vec = [number, number, number];

// The greys: the ground, a road, the water, a building, a landmark, the sky at
// the horizon and above.
const GROUND: Vec = [156, 158, 150];
const ROAD: Vec = [122, 116, 106];
const WATER: Vec = [112, 140, 166];
const BUILDING: Vec = [212, 212, 212];
const LANDMARK: Vec = [240, 236, 228];
const HAZE: Vec = [226, 229, 232];
const SKY: Vec = [188, 200, 212];

// ── What is drawn ────────────────────────────────────────────────────────────

// What a pixel may show, besides the bare ground and the sky.
type Item = { kind: "landmark" | "building" | "road" | "water"; id: string; name: string };

const itemsOf = (layout: Layout): Item[] => [
  ...[...new Set(layout.landmarks.map((l) => l.id))].map(
    (id): Item => ({ kind: "landmark", id, name: id }),
  ),
  ...layout.buildings.map((b): Item => ({ kind: "building", id: b.id, name: b.name })),
  ...layout.roads.map((r): Item => ({ kind: "road", id: r.id, name: r.name })),
  ...layout.water.map((w): Item => ({ kind: "water", id: w.id, name: w.name })),
];

// The path a point of the ground is on, the water first: its index among the
// items, or -1.
const pathAt = (layout: Layout, items: Item[], p: LayoutPoint) => {
  const first = items.length - layout.roads.length - layout.water.length;
  for (const [i, w] of layout.water.entries())
    if (toPath(w, p) <= w.width / 2) return first + layout.roads.length + i;
  for (const [i, r] of layout.roads.entries()) if (toPath(r, p) <= r.width / 2) return first + i;
  return -1;
};

// A triangle of the world: its item (-1 for the ground) and its colour.
type Triangle = { points: [Vec, Vec, Vec]; item: number; color: Vec };

// A shape's outline on the ground: a box's corners, or a cylinder's circle.
const outline = (box: LayoutBox, round: boolean): LayoutPoint[] => {
  if (!round)
    return [cornerOf(box, -1, -1), cornerOf(box, 1, -1), cornerOf(box, 1, 1), cornerOf(box, -1, 1)];
  const points: LayoutPoint[] = [];
  for (let i = 0; i < 20; i++) {
    const a = (i / 20) * 2 * Math.PI;
    points.push(cornerOf(box, Math.cos(a), Math.sin(a)));
  }
  return points;
};

// The world's triangles: its ground, finer inside its square than around it,
// then its buildings and its landmarks, standing on it.
const meshOf = (layout: Layout, items: Item[], eye: LayoutPoint) => {
  const { side } = layout;
  const triangles: Triangle[] = [];
  // The lines of the ground's grid along one axis: far around the square,
  // finer inside it, and finest around the eye, where the ground is seen
  // closest.
  const lines = (centre: number) => {
    const ticks: number[] = [];
    for (let i = 0; i < 16; i++) ticks.push(-4 * side + (i * 4 * side) / 16);
    for (let i = 0; i <= 100; i++) ticks.push((i * side) / 100);
    for (let i = 1; i <= 16; i++) ticks.push(side + (i * 4 * side) / 16);
    for (let i = -40; i <= 40; i++) ticks.push(centre + i * 1.5);
    ticks.sort((a, b) => a - b);
    return ticks.filter((t, i) => i === 0 || t - (ticks[i - 1] as number) > 0.2);
  };
  const xs = lines(eye.x);
  const ys = lines(eye.y);
  const heights = xs.map((x) => ys.map((y) => heightAt(layout, x, y)));
  const at = (i: number, j: number): Vec => [
    xs[i] as number,
    ys[j] as number,
    (heights[i] as number[])[j] as number,
  ];
  for (let i = 0; i + 1 < xs.length; i++)
    for (let j = 0; j + 1 < ys.length; j++) {
      const [a, b, c, d] = [at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)];
      triangles.push({ points: [a, b, c], item: -1, color: GROUND });
      triangles.push({ points: [a, c, d], item: -1, color: GROUND });
    }

  const stand = (box: LayoutBox, shape: string, base: number, item: number, color: Vec) => {
    const ring = outline(box, isRound(shape));
    const centre = heightAt(layout, box.at.x, box.at.y);
    // On the ground, its walls go down to the lowest of it.
    const low =
      base > 0
        ? centre + base
        : Math.min(centre, ...ring.map((p) => heightAt(layout, p.x, p.y))) - 0.5;
    const high = centre + base + box.height;
    const top: Vec = [box.at.x, box.at.y, high];
    for (const [i, p] of ring.entries()) {
      const q = ring[(i + 1) % ring.length] as LayoutPoint;
      const [a, b]: [Vec, Vec] = [
        [p.x, p.y, low],
        [q.x, q.y, low],
      ];
      if (shape === "cone") {
        triangles.push({ points: [a, b, top], item, color });
        continue;
      }
      const [c, d]: [Vec, Vec] = [
        [q.x, q.y, high],
        [p.x, p.y, high],
      ];
      triangles.push({ points: [a, b, c], item, color });
      triangles.push({ points: [a, c, d], item, color });
      triangles.push({ points: [d, c, top], item, color });
    }
  };
  for (const b of layout.buildings)
    stand(
      b,
      "box",
      0,
      items.findIndex((i) => i.kind === "building" && i.id === b.id),
      BUILDING,
    );
  for (const l of layout.landmarks)
    stand(
      l,
      l.shape,
      Math.max(0, l.base),
      items.findIndex((i) => i.kind === "landmark" && i.id === l.id),
      LANDMARK,
    );
  return triangles;
};

const sub = (a: Vec, b: Vec): Vec => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a: Vec, b: Vec) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: Vec, b: Vec): Vec => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
const unit = (a: Vec): Vec => {
  const n = Math.hypot(a[0], a[1], a[2]) || 1;
  return [a[0] / n, a[1] / n, a[2] / n];
};
const mix = (a: Vec, b: Vec, t: number): Vec => [
  a[0] + (b[0] - a[0]) * t,
  a[1] + (b[1] - a[1]) * t,
  a[2] + (b[2] - a[2]) * t,
];

// Where the light comes from, for the volumes to read: never lower than a
// morning's sun, whatever the hour.
const lightOf = (layout: Layout): Vec => {
  const { body } = dayLight(layout);
  const e = rad(Math.max(28, body.elevation));
  const a = rad(body.azimuth);
  return [Math.sin(a) * Math.cos(e), Math.cos(a) * Math.cos(e), Math.sin(e)];
};

// ── A view, at eye level ─────────────────────────────────────────────────────

// What is seen of an item in a view: how much of the image, where (fractions
// of the image, from its top left), and how far its nearest point is.
export type Seen = Item & { share: number; x: number; y: number; far: number };

const NEAR = 0.3;

// A view's image: its size, and where its horizon is, from the top (a portrait
// keeps its ground in its lower third, as the scenes are painted).
const FRAMES = {
  landscape: { width: 1280, height: 720, horizon: 0.5 },
  portrait: { width: 720, height: 1280, horizon: 0.62 },
};
export type Orientation = keyof typeof FRAMES;

// The field of view across the image, in degrees.
export const fieldAcross = (orientation: string) =>
  orientation === "portrait"
    ? (2 * Math.atan((Math.tan(rad(FIELD / 2)) * 9) / 16) * 180) / Math.PI
    : FIELD;

const draw = (layout: Layout, view: LayoutView, orientation: Orientation) => {
  const { width: W, height: H, horizon } = FRAMES[orientation];
  const items = itemsOf(layout);
  const light = lightOf(layout);
  const focal = Math.max(W, H) / 2 / Math.tan(rad(FIELD / 2));
  const cx = W / 2;
  const cy = H * horizon;
  const h = rad(view.heading);
  const eye: Vec = [
    view.at.x,
    view.at.y,
    heightAt(layout, view.at.x, view.at.y) + (view.up ?? 0) + EYE,
  ];
  const right: Vec = [Math.cos(h), -Math.sin(h), 0];
  const ahead: Vec = [Math.sin(h), Math.cos(h), 0];

  const depth = new Float32Array(W * H);
  const item = new Int16Array(W * H).fill(-2);
  const shade = new Float32Array(W * H);
  const wx = new Float32Array(W * H);
  const wy = new Float32Array(W * H);

  // A point seen from the eye: across, up, ahead, and where it is in the world.
  type Seen3 = { x: number; y: number; z: number; wx: number; wy: number };
  const seen = (p: Vec): Seen3 => {
    const d = sub(p, eye);
    return { x: dot(d, right), y: d[2], z: dot(d, ahead), wx: p[0], wy: p[1] };
  };
  const between = (a: Seen3, b: Seen3): Seen3 => {
    const t = (NEAR - a.z) / (b.z - a.z);
    return {
      x: a.x + (b.x - a.x) * t,
      y: a.y + (b.y - a.y) * t,
      z: NEAR,
      wx: a.wx + (b.wx - a.wx) * t,
      wy: a.wy + (b.wy - a.wy) * t,
    };
  };

  for (const triangle of meshOf(layout, items, view.at)) {
    const [p0, p1, p2] = triangle.points;
    const corners = [seen(p0), seen(p1), seen(p2)];
    if (corners.every((c) => c.z < NEAR)) continue;
    // Lit on the side the eye sees.
    let normal = unit(cross(sub(p1, p0), sub(p2, p0)));
    if (dot(normal, sub(eye, p0)) < 0) normal = [-normal[0], -normal[1], -normal[2]];
    const lit = 0.62 + 0.3 * Math.max(0, dot(normal, light)) + 0.08 * Math.max(0, normal[2]);
    // What is behind the eye is cut off.
    const front: Seen3[] = [];
    for (const [i, a] of corners.entries()) {
      const b = corners[(i + 1) % 3] as Seen3;
      if (a.z >= NEAR) front.push(a);
      if (a.z >= NEAR !== b.z >= NEAR) front.push(between(a, b));
    }
    for (let k = 1; k + 1 < front.length; k++) {
      const tri = [front[0] as Seen3, front[k] as Seen3, front[k + 1] as Seen3];
      const s = tri.map((c) => ({
        x: cx + (c.x / c.z) * focal,
        y: cy - (c.y / c.z) * focal,
        i: 1 / c.z,
        wx: c.wx / c.z,
        wy: c.wy / c.z,
      })) as [Flat, Flat, Flat];
      const area = (s[1].x - s[0].x) * (s[2].y - s[0].y) - (s[2].x - s[0].x) * (s[1].y - s[0].y);
      if (Math.abs(area) < 1e-9) continue;
      const x0 = Math.max(0, Math.floor(Math.min(s[0].x, s[1].x, s[2].x)));
      const x1 = Math.min(W - 1, Math.ceil(Math.max(s[0].x, s[1].x, s[2].x)));
      const y0 = Math.max(0, Math.floor(Math.min(s[0].y, s[1].y, s[2].y)));
      const y1 = Math.min(H - 1, Math.ceil(Math.max(s[0].y, s[1].y, s[2].y)));
      for (let y = y0; y <= y1; y++)
        for (let x = x0; x <= x1; x++) {
          const px = x + 0.5;
          const py = y + 0.5;
          const a = ((s[1].x - px) * (s[2].y - py) - (s[2].x - px) * (s[1].y - py)) / area;
          const b = ((s[2].x - px) * (s[0].y - py) - (s[0].x - px) * (s[2].y - py)) / area;
          const c = 1 - a - b;
          if (a < 0 || b < 0 || c < 0) continue;
          const inverse = a * s[0].i + b * s[1].i + c * s[2].i;
          const at = y * W + x;
          if (inverse <= (depth[at] as number)) continue;
          depth[at] = inverse;
          item[at] = triangle.item;
          shade[at] = lit;
          wx[at] = (a * s[0].wx + b * s[1].wx + c * s[2].wx) / inverse;
          wy[at] = (a * s[0].wy + b * s[1].wy + c * s[2].wy) / inverse;
        }
    }
  }

  // The sun or the moon, where it is in the sky, if the view has it.
  const { body } = dayLight(layout);
  const [e, a] = [rad(body.elevation), rad(body.azimuth)];
  const toBody: Vec = [Math.sin(a) * Math.cos(e), Math.cos(a) * Math.cos(e), Math.sin(e)];
  const ahead2 = dot(toBody, ahead);
  const disc =
    ahead2 > 0.05 && body.elevation > 0
      ? {
          x: cx + (dot(toBody, right) / ahead2) * focal,
          y: cy - (toBody[2] / ahead2) * focal,
          r: Math.max(W, H) * 0.022,
        }
      : undefined;

  // The colours, and what is seen.
  const rgb = Buffer.alloc(W * H * 3);
  const counts = items.map(() => ({ n: 0, x: 0, y: 0, far: Number.POSITIVE_INFINITY }));
  const fog = layout.side * 2.5;
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const at = y * W + x;
      let color: Vec;
      let which = item[at] as number;
      if (which === -2) {
        const up = clampUnit((cy - y) / (H * 0.7));
        color = mix(HAZE, SKY, up);
        if (disc !== undefined) {
          const d = Math.hypot(x - disc.x, y - disc.y) / disc.r;
          if (d < 1) color = [255, 255, 255];
          else if (d < 2.2) color = mix([255, 255, 255], color, (d - 1) / 1.2);
        }
      } else {
        const far = 1 / (depth[at] as number);
        if (which === -1)
          which = pathAt(layout, items, { x: wx[at] as number, y: wy[at] as number });
        const kind = which === -1 ? undefined : (items[which] as Item).kind;
        const base =
          kind === "road"
            ? ROAD
            : kind === "water"
              ? WATER
              : kind === "building"
                ? BUILDING
                : kind === "landmark"
                  ? LANDMARK
                  : GROUND;
        const l = shade[at] as number;
        color = mix([base[0] * l, base[1] * l, base[2] * l], HAZE, 1 - Math.exp(-far / fog));
        const count = which === -1 ? undefined : counts[which];
        if (count !== undefined) {
          count.n++;
          count.x += x;
          count.y += y;
          count.far = Math.min(count.far, far);
        }
      }
      rgb[at * 3] = color[0];
      rgb[at * 3 + 1] = color[1];
      rgb[at * 3 + 2] = color[2];
    }
  const seenItems: Seen[] = items.flatMap((it, i) => {
    const c = counts[i] as (typeof counts)[number];
    // A few pixels are not a thing seen.
    if (c.n < 160) return [];
    return [{ ...it, share: c.n / (W * H), x: c.x / c.n / W, y: c.y / c.n / H, far: c.far }];
  });
  return { rgb, width: W, height: H, seen: seenItems };
};

type Flat = { x: number; y: number; i: number; wx: number; wy: number };
const clampUnit = (t: number) => Math.min(1, Math.max(0, t));

const jpeg = (rgb: Buffer, width: number, height: number) =>
  sharp(rgb, { raw: { width, height, channels: 3 } })
    .jpeg({ quality: 88 })
    .toBuffer();

const orientationOf = (orientation: string): Orientation =>
  orientation === "portrait" ? "portrait" : "landscape";

// A scene's view of the layout: its image (a JPEG) and what is seen in it. An
// inside has none: the layout only says where it is.
export const viewOf = async (layout: Layout, id: string, orientation: string) => {
  const view = layout.views[id];
  if (view === undefined || view.inside !== undefined) return undefined;
  const { rgb, width, height, seen } = draw(layout, view, orientationOf(orientation));
  return { image: await jpeg(rgb, width, height), seen };
};

// Where a thing seen is in the image, in words: « au fond, à gauche, à
// mi-hauteur (à 310 m) ».
export const seenWords = (s: Seen) => {
  const far = s.far < 30 ? "au premier plan" : s.far < 120 ? "à mi-distance" : "au fond";
  const x = s.x < 0.38 ? "à gauche" : s.x > 0.62 ? "à droite" : "au centre";
  const y = s.y < 0.33 ? "en haut" : s.y < 0.6 ? "à mi-hauteur" : "en bas";
  const large = s.share > 0.2 ? ", sur une grande part de l'image" : "";
  return `${far}, ${x}, ${y}${large} (à ${Math.round(s.far)} m)`;
};

// The world's landmarks seen from a scene, as its plan keeps them.
export const seenLandmarks = (seen: Seen[]) =>
  seen.filter((s) => s.kind === "landmark").map((s) => ({ id: s.id, where: seenWords(s) }));

// What Claude is told of a scene's view: where the player stands and looks,
// what is in the image and where, what is not, the ground ahead, the light,
// and where each exit leads.
export const viewWords = (
  layout: Layout,
  id: string,
  seen: Seen[] | undefined,
  exits: PlannedExit[] = [],
) => {
  const view = layout.views[id];
  if (view === undefined) return undefined;
  const lines = [
    "Le plan en volumes du monde est la référence du jeu : ce qui suit en est calculé, et l'emporte sur toute autre indication de lieu, de direction ou de lumière.",
    `Le joueur se tient au point (${Math.round(view.at.x)} ; ${Math.round(view.at.y)}) du monde, en mètres vers l'est et vers le nord,${(view.up ?? 0) > 0 ? ` à ${Math.round(view.up ?? 0)} m au-dessus du sol,` : ""} et regarde vers ${compass(view.heading)} (cap ${Math.round(view.heading)}°).`,
  ];
  const kinds = {
    landmark: "le repère",
    building: "le bâtiment",
    road: "la route",
    water: "l'eau",
  };
  if (view.inside !== undefined) {
    lines.push(
      `La scène est l'intérieur de « ${view.inside} » : le monde n'y est vu que par ses ouvertures.`,
    );
  } else if (seen !== undefined) {
    const shown = [...seen].sort((a, b) => b.share - a.share).slice(0, 14);
    lines.push(
      shown.length === 0
        ? "Rien du plan n'est dans le champ : seulement le sol et le ciel."
        : "Dans l'image, d'après la vue en volumes jointe :",
    );
    for (const s of shown)
      lines.push(
        `- ${kinds[s.kind]} ${s.id}${s.name !== s.id ? ` (${s.name})` : ""} : ${seenWords(s)}`,
      );
    const hidden = [...new Set(layout.landmarks.map((l) => l.id))].filter(
      (l) => !seen.some((s) => s.kind === "landmark" && s.id === l),
    );
    for (const l of hidden) {
      const at = (layout.landmarks.find((s) => s.id === l) as LayoutBox).at;
      lines.push(
        `- le repère ${l} n'est pas visible d'ici : il est ${sideWords(view, bearing(view.at, at))}, à ${Math.round(distance(view.at, at))} m, hors champ ou caché.`,
      );
    }
    const here = heightAt(layout, view.at.x, view.at.y);
    const h = rad(view.heading);
    const rise =
      heightAt(layout, view.at.x + 40 * Math.sin(h), view.at.y + 40 * Math.cos(h)) - here;
    lines.push(
      Math.abs(rise) < 1.5
        ? "Devant le joueur, le sol est à peu près plat."
        : `Devant le joueur, le sol ${rise > 0 ? "monte" : "descend"} de ${Math.abs(rise).toFixed(0)} m sur 40 m.`,
    );
  }
  const { body, name } = dayLight(layout);
  lines.push(lightWords(view, body, name));
  for (const e of exits) {
    const to = layout.views[e.to];
    if (to === undefined) continue;
    lines.push(
      `La sortie « ${e.label} » mène à ${e.to}, qui est ${sideWords(view, bearing(view.at, to.at))}, à ${Math.round(distance(view.at, to.at))} m vers ${compass(bearing(view.at, to.at))}.`,
    );
  }
  return lines.join("\n");
};

// ── From above ───────────────────────────────────────────────────────────────

// The ground seen from above, north up: its relief shaded, its roads and its
// water.
const groundFromAbove = (layout: Layout, size: number) => {
  const { side } = layout;
  const items = itemsOf(layout);
  const { body } = dayLight(layout);
  const a = rad(body.azimuth);
  const light = unit([Math.sin(a), Math.cos(a), 1]);
  const step = side / size;
  const rgb = Buffer.alloc(size * size * 3);
  // The heights, one row and one column more, for the slopes.
  const heights = new Float32Array((size + 1) * (size + 1));
  let low = Number.POSITIVE_INFINITY;
  let high = Number.NEGATIVE_INFINITY;
  for (let j = 0; j <= size; j++)
    for (let i = 0; i <= size; i++) {
      const h = heightAt(layout, (i + 0.5) * step, side - (j + 0.5) * step);
      heights[j * (size + 1) + i] = h;
      low = Math.min(low, h);
      high = Math.max(high, h);
    }
  const span = Math.max(1, high - low);
  for (let j = 0; j < size; j++)
    for (let i = 0; i < size; i++) {
      const h = heights[j * (size + 1) + i] as number;
      const east = ((heights[j * (size + 1) + i + 1] as number) - h) / step;
      const north = (h - (heights[(j + 1) * (size + 1) + i] as number)) / step;
      const lit = dot(unit([-east, -north, 1]), light) / light[2];
      const which = pathAt(layout, items, { x: (i + 0.5) * step, y: side - (j + 0.5) * step });
      const kind = which === -1 ? undefined : (items[which] as Item).kind;
      const base = kind === "road" ? ROAD : kind === "water" ? WATER : GROUND;
      // Higher is lighter, and a slope facing the light too.
      const l =
        kind === "water" ? 1 : clampUnit(0.78 + 0.5 * (lit - 1) + (0.24 * (h - low)) / span);
      const at = (j * size + i) * 3;
      rgb[at] = Math.min(255, base[0] * l * 1.1);
      rgb[at + 1] = Math.min(255, base[1] * l * 1.1);
      rgb[at + 2] = Math.min(255, base[2] * l * 1.1);
    }
  return rgb;
};

const points = (layout: Layout, size: number, ps: LayoutPoint[], dx = 0, dy = 0) =>
  ps
    .map((p) => {
      const m = { x: (p.x / layout.side) * size + dx, y: (1 - p.y / layout.side) * size + dy };
      return `${m.x.toFixed(1)},${m.y.toFixed(1)}`;
    })
    .join(" ");

// The buildings and the landmarks from above, each with its shadow, longer
// for a taller one.
const volumesFromAbove = (layout: Layout, size: number) => {
  const { body } = dayLight(layout);
  const a = rad(body.azimuth);
  const scale = size / layout.side;
  const shapes = [
    ...layout.buildings.map((b) => ({
      box: b as LayoutBox,
      shape: "box",
      top: b.height,
      mark: false,
    })),
    ...layout.landmarks.map((l) => ({
      box: l as LayoutBox,
      shape: l.shape,
      top: Math.max(0, l.base) + l.height,
      mark: true,
    })),
  ].sort((p, q) => p.top - q.top);
  const shadows = shapes.map(({ box, shape, top }) => {
    const reach = Math.min(top * 0.6, layout.side * 0.06) * scale;
    return `<polygon points="${points(layout, size, outline(box, isRound(shape)), -Math.sin(a) * reach, Math.cos(a) * reach)}" fill="#000" fill-opacity="0.22"/>`;
  });
  const volumes = shapes.map(({ box, shape, mark }) => {
    const centre = points(layout, size, [box.at]).split(",");
    const tip =
      shape === "cone"
        ? `<circle cx="${centre[0]}" cy="${centre[1]}" r="${Math.max(2, size / 400)}" fill="#555"/>`
        : "";
    return `<polygon points="${points(layout, size, outline(box, isRound(shape)))}" fill="${mark ? "#f0ece4" : "#d6d6d6"}" stroke="${mark ? "#4a4a4a" : "#7a7a7a"}" stroke-width="${mark ? 2.5 : 1.5}"/>${tip}`;
  });
  return [...shadows, ...volumes].join("\n  ");
};

const fromAbove = async (layout: Layout, size: number, marks = "") => {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}">\n  ${volumesFromAbove(layout, size)}\n  ${marks}\n</svg>`;
  return sharp(groundFromAbove(layout, size), { raw: { width: size, height: size, channels: 3 } })
    .composite([{ input: Buffer.from(svg) }])
    .jpeg({ quality: 88 })
    .toBuffer();
};

// The layout from above, north up, with no name on it: what the map is
// painted over.
export const groundPlan = (layout: Layout) => fromAbove(layout, 1280);

const escaped = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

const label = (x: number, y: number, text: string, big = false) => {
  const f = big ? 20 : 14;
  return `<text x="${x.toFixed(1)}" y="${y.toFixed(1)}" font-size="${f}" font-family="sans-serif" font-weight="bold" fill="#fff" stroke="#000" stroke-opacity="0.75" stroke-width="${big ? 5 : 4}" paint-order="stroke" stroke-linejoin="round">${escaped(text)}</text>`;
};

// The names on the plan from above: each thing's id, each scene's view and its
// field, the sun and the moon at the edge, on their side of the world, the
// north and the scale.
const marksFromAbove = (
  layout: Layout,
  size: number,
  scenes: { id: string; orientation: string }[],
) => {
  const at = (p: LayoutPoint) => ({
    x: (p.x / layout.side) * size,
    y: (1 - p.y / layout.side) * size,
  });
  const marks: string[] = [];
  for (const b of layout.buildings) {
    const p = at(b.at);
    marks.push(label(p.x - b.id.length * 3.6, p.y + 5, b.id));
  }
  for (const path of [...layout.roads, ...layout.water]) {
    const p = at(path.points[Math.floor((path.points.length - 1) / 2)] as LayoutPoint);
    marks.push(label(p.x + 6, p.y - 6, path.id));
  }
  for (const id of new Set(layout.landmarks.map((l) => l.id))) {
    const p = at((layout.landmarks.find((l) => l.id === id) as LayoutBox).at);
    marks.push(label(p.x + 10, p.y - 10, `◆ ${id}`, true));
  }
  for (const [i, s] of scenes.entries()) {
    const view = layout.views[s.id];
    if (view === undefined) continue;
    const p = at(view.at);
    if (view.inside === undefined) {
      const half = fieldAcross(s.orientation) / 2;
      const reach = size * 0.09;
      const edge = (d: number) =>
        `${(p.x + Math.sin(rad(view.heading + d)) * reach).toFixed(1)},${(p.y - Math.cos(rad(view.heading + d)) * reach).toFixed(1)}`;
      marks.push(
        `<polygon points="${p.x.toFixed(1)},${p.y.toFixed(1)} ${edge(-half)} ${edge(0)} ${edge(half)}" fill="#34d399" fill-opacity="0.3" stroke="#34d399" stroke-width="2"/>`,
      );
    }
    marks.push(
      `<circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="9" fill="${i === 0 ? "#fff" : "#34d399"}" stroke="#000" stroke-width="2.5"/>`,
    );
    // Its number, as beside its view: scenes next to each other stay legible.
    marks.push(label(p.x + 12, p.y + 20, `${i + 1}`, true));
  }
  const sky = (azimuth: number, text: string, fill: string) => {
    const x = size / 2 + Math.sin(rad(azimuth)) * size * 0.46;
    const y = size / 2 - Math.cos(rad(azimuth)) * size * 0.46;
    marks.push(
      `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="16" fill="${fill}" stroke="#000" stroke-width="2.5"/>`,
    );
    marks.push(label(x > size * 0.75 ? x - 24 - text.length * 11 : x + 22, y + 7, text, true));
  };
  sky(layout.moon.azimuth, `lune ${Math.round(layout.moon.elevation)}°`, "#93c5fd");
  sky(layout.sun.azimuth, `soleil ${Math.round(layout.sun.elevation)}°`, "#fff");
  // The north, and a scale of a round length.
  marks.push(
    `<polygon points="40,24 52,60 40,52 28,60" fill="#fff" stroke="#000" stroke-width="2.5"/>`,
  );
  marks.push(label(33, 86, "N", true));
  const round = [1, 2, 5, 10, 20, 50, 100, 200, 500, 1000, 2000, 5000].findLast(
    (m) => m <= layout.side / 4,
  ) as number;
  const bar = (round / layout.side) * size;
  marks.push(
    `<rect x="24" y="${size - 34}" width="${bar.toFixed(1)}" height="8" fill="#fff" stroke="#000" stroke-width="2.5"/>`,
  );
  marks.push(label(24, size - 44, `${round} m`, true));
  return marks.join("\n  ");
};

// What the layout's author validates: the plan from above with its names, and
// each scene's view beside it.
export const layoutSheet = async (
  layout: Layout,
  scenes: { id: string; orientation: string }[],
) => {
  const SIZE = 1200;
  const CELL = { width: 560, height: 400 };
  const plan = await fromAbove(layout, SIZE, marksFromAbove(layout, SIZE, scenes));
  const columns = Math.max(1, Math.ceil(scenes.length / 3));
  const tiles = await Promise.all(
    scenes.map(async (s, i) => {
      const left = SIZE + Math.floor(i / 3) * CELL.width;
      const top = (i % 3) * CELL.height;
      const view = await viewOf(layout, s.id, s.orientation);
      const title = `${i + 1}. ${s.id}${view === undefined ? " (intérieur)" : ""}`;
      const text = {
        input: Buffer.from(
          `<svg xmlns="http://www.w3.org/2000/svg" width="${CELL.width}" height="${CELL.height}">${label(12, 26, title, true)}</svg>`,
        ),
        left,
        top,
      };
      if (view === undefined) return [text];
      const image = await sharp(view.image)
        .resize(CELL.width - 16, CELL.height - 44, { fit: "inside" })
        .toBuffer({ resolveWithObject: true });
      return [
        {
          input: image.data,
          left: left + Math.round((CELL.width - image.info.width) / 2),
          top: top + 36,
        },
        text,
      ];
    }),
  );
  return sharp({
    create: {
      width: SIZE + columns * CELL.width,
      height: SIZE,
      channels: 3,
      background: "#18181b",
    },
  })
    .composite([{ input: plan, left: 0, top: 0 }, ...tiles.flat()])
    .jpeg({ quality: 86 })
    .toBuffer();
};

// A place of the plan on the map, from its view.
export const placeOnMap = (layout: Layout, id: string) => {
  const view = layout.views[id];
  return view === undefined ? undefined : onMap(layout, view.at);
};

// What is seen from each scene, for the plan and the checks: by scene, nothing
// for an inside.
export const allSeen = async (layout: Layout, scenes: { id: string; orientation: string }[]) => {
  const seen: Record<string, Seen[] | undefined> = {};
  for (const s of scenes) seen[s.id] = (await viewOf(layout, s.id, s.orientation))?.seen;
  return seen;
};
