"use client";

// A game's layout (world.json's generation.layout, see Layout in
// packages/engine) drawn from above, north up, in the square the map shows: its
// ground's hills and slopes, its roads and its water, its buildings and its
// landmarks as footprints, where each scene is seen from and what it sees, and
// where the sun and the moon are. The map is painted over this same view
// (greybox.ts's groundPlan), so it is drawn over the map, to see what the
// painting kept of it, or alone. Drawn here from the data, without the
// generator's layout.ts, which reads the disk.

import type { GeneratedScene, Layout, LayoutBox, LayoutPoint, SkyBody } from "@esquisse/engine";
import { useState } from "react";

// What the pointer is on, in words: its name, then what it is.
export type LayoutHover = { name: string; what: string };

// The field of view across a scene's image, as greybox.ts's fieldAcross: 75°
// along its longest side.
const FIELD = 75;
const rad = (degrees: number) => (degrees * Math.PI) / 180;
const fieldAcross = (orientation?: string) =>
  orientation === "portrait"
    ? (2 * Math.atan((Math.tan(rad(FIELD / 2)) * 9) / 16) * 180) / Math.PI
    : FIELD;

const m = (v: number) => `${Math.round(v * 10) / 10} m`;

// A direction of the world, from the north clockwise, on the screen (y down).
const toward = (degrees: number) => ({ x: Math.sin(rad(degrees)), y: -Math.cos(rad(degrees)) });

const COLORS = {
  ground: "#a1a1aa",
  road: "#8a8378",
  water: "#6f8ca6",
  building: "#d4d4d4",
  landmark: "#f4f1ea",
  outline: "#18181b",
  view: "#ffffff",
  // What the pointer is on: highlighted in white.
  hot: "#ffffff",
};

const sky = (name: string, body: SkyBody) =>
  `${name} at ${Math.round(body.azimuth)}° from the north, ${
    body.elevation < 0
      ? `${Math.round(-body.elevation)}° below the horizon`
      : `${Math.round(body.elevation)}° up`
  }`;

export const LayoutLayer = ({
  layout,
  plan,
  over,
  selected,
  onHover,
}: {
  layout: Layout;
  plan: GeneratedScene[];
  // Drawn over the map: lighter, to see the painting through it.
  over: boolean;
  selected?: string;
  onHover(hover: LayoutHover | undefined): void;
}) => {
  const S = layout.side;
  // A point of the world in the drawing: y to the south.
  const P = (p: LayoutPoint) => ({ x: p.x, y: S - p.y });
  const line = (points: LayoutPoint[]) =>
    points
      .map(P)
      .map((p) => `${p.x},${p.y}`)
      .join(" ");
  // What the pointer is on, highlighted: all the shapes of a landmark at once.
  const [hot, setHot] = useState<string>();
  const hover = (key: string, name: string, what: string) => ({
    onPointerEnter: () => {
      setHot(key);
      onHover({ name, what });
    },
    onPointerLeave: () => {
      setHot(undefined);
      onHover(undefined);
    },
    style: { pointerEvents: "auto" as const },
  });
  const box = (b: LayoutBox) => {
    const c = P(b.at);
    return {
      x: c.x - b.width / 2,
      y: c.y - b.depth / 2,
      width: b.width,
      height: b.depth,
      transform: b.turn ? `rotate(${b.turn} ${c.x} ${c.y})` : undefined,
    };
  };
  const font = S * 0.028;
  const thin = { vectorEffect: "non-scaling-stroke" as const };

  // The sun and the moon, on the edge of the square toward them.
  const body = (name: string, b: SkyBody, filled: boolean) => {
    const d = toward(b.azimuth);
    const c = { x: S / 2 + d.x * S * 0.45, y: S / 2 + d.y * S * 0.45 };
    const r = S * 0.022;
    const below = b.elevation < 0;
    return (
      <g key={name} opacity={below ? 0.45 : 1} {...hover(name, name, sky(name, b))}>
        <line
          x1={S / 2 + d.x * S * 0.36}
          y1={S / 2 + d.y * S * 0.36}
          x2={c.x - d.x * r * 1.6}
          y2={c.y - d.y * r * 1.6}
          stroke={COLORS.view}
          strokeWidth={1}
          strokeDasharray="3 3"
          {...thin}
        />
        <circle
          cx={c.x}
          cy={c.y}
          r={r}
          fill={filled ? COLORS.view : COLORS.outline}
          stroke={hot === name ? COLORS.hot : COLORS.view}
          strokeWidth={hot === name ? 3 : 1.5}
          {...thin}
        />
        <text
          x={c.x}
          y={c.y + (d.y > 0.5 ? -r * 1.8 : r * 2.8)}
          fontSize={font}
          textAnchor="middle"
          fill={COLORS.view}
          stroke={COLORS.outline}
          strokeWidth={font * 0.25}
          paintOrder="stroke"
        >
          {name} {Math.round(b.elevation)}°
        </text>
      </g>
    );
  };

  const orientation = (scene: string) => plan.find((s) => s.id === scene)?.orientation;

  return (
    <svg
      viewBox={`0 0 ${S} ${S}`}
      className="absolute inset-0 size-full"
      style={{ pointerEvents: "none" }}
      role="img"
      aria-label="The game's layout, from above, north up"
    >
      {!over && <rect width={S} height={S} fill="#3f3f46" />}

      {/* The ground: hills, hollows and plateaus as rings, slopes as arrows, uphill. */}
      <defs>
        <marker
          id="layout-up"
          viewBox="0 0 10 10"
          refX="8"
          refY="5"
          markerWidth="5"
          markerHeight="5"
          orient="auto"
        >
          <path d="M0,0 L10,5 L0,10 z" fill={COLORS.ground} />
        </marker>
      </defs>
      {layout.ground.map((g, i) => {
        const sign = g.height < 0 ? "−" : "+";
        const rise = `${sign}${m(Math.abs(g.height))}`;
        if (g.kind === "slope") {
          const a = P(g.from);
          const b = P(g.to);
          return (
            // Ground shapes have no id, and keep their order.
            <g
              key={`ground-${i}`}
              {...hover(
                `ground-${i}`,
                `slope ${rise}`,
                `the ground rises by ${m(g.height)} from here to there`,
              )}
            >
              <line
                x1={a.x}
                y1={a.y}
                x2={b.x}
                y2={b.y}
                stroke={hot === `ground-${i}` ? COLORS.hot : COLORS.ground}
                strokeWidth={hot === `ground-${i}` ? 3 : 2}
                strokeDasharray="5 3"
                markerEnd="url(#layout-up)"
                {...thin}
              />
            </g>
          );
        }
        const c = P(g.at);
        return (
          <g
            key={`ground-${i}`}
            {...hover(
              `ground-${i}`,
              `${g.height < 0 ? "hollow" : g.kind} ${rise}`,
              `${m(g.radius)} across its radius`,
            )}
          >
            <circle
              cx={c.x}
              cy={c.y}
              r={g.radius}
              fill={COLORS.ground}
              fillOpacity={hot === `ground-${i}` ? 0.3 : over ? 0.08 : 0.15}
              stroke={hot === `ground-${i}` ? COLORS.hot : COLORS.ground}
              strokeWidth={hot === `ground-${i}` ? 3 : 1.5}
              strokeDasharray={g.kind === "plateau" ? undefined : "5 3"}
              {...thin}
            />
          </g>
        );
      })}

      {/* Water, then roads, at their width. */}
      {[
        ...layout.water.map((p) => ({ p, color: COLORS.water, what: "water" })),
        ...layout.roads.map((p) => ({ p, color: COLORS.road, what: "road" })),
      ].map(({ p, color, what }) => (
        <polyline
          key={`${what}-${p.id}`}
          points={line(p.points)}
          fill="none"
          stroke={hot === `${what}-${p.id}` ? COLORS.hot : color}
          strokeOpacity={hot === `${what}-${p.id}` ? 0.85 : over ? 0.55 : 1}
          strokeWidth={p.width}
          strokeLinecap="round"
          strokeLinejoin="round"
          {...hover(`${what}-${p.id}`, p.name, `${what}, ${m(p.width)} wide`)}
        />
      ))}

      {/* Buildings, then landmarks, as footprints: the taller, the lighter. */}
      {layout.buildings.map((b) => (
        <rect
          key={`building-${b.id}`}
          {...box(b)}
          fill={COLORS.building}
          fillOpacity={
            hot === `building-${b.id}` ? 0.85 : over ? 0.45 : 0.55 + Math.min(0.45, b.height / 40)
          }
          stroke={hot === `building-${b.id}` ? COLORS.hot : over ? COLORS.view : COLORS.outline}
          strokeWidth={hot === `building-${b.id}` ? 3 : 1}
          {...thin}
          {...hover(
            `building-${b.id}`,
            b.name,
            `building, ${m(b.width)} × ${m(b.depth)}, ${m(b.height)} high`,
          )}
        />
      ))}
      {layout.landmarks.map((l, i) => {
        const what = `landmark ${l.id}, a ${l.shape} of ${m(l.width)} × ${m(l.depth)}, ${m(l.height)} high${
          l.base ? `, on ${m(l.base)}` : ""
        }`;
        const common = {
          fill: COLORS.landmark,
          fillOpacity: over ? 0.6 : 1,
          stroke: hot === `landmark-${l.id}` ? COLORS.hot : COLORS.outline,
          strokeWidth: hot === `landmark-${l.id}` ? 3 : 1.5,
          ...thin,
          ...hover(`landmark-${l.id}`, l.id, what),
        };
        const c = P(l.at);
        // A landmark may be several shapes, one on another.
        const key = `landmark-${l.id}-${i}`;
        return l.shape === "box" ? (
          <rect key={key} {...box(l)} {...common} />
        ) : (
          <ellipse
            key={key}
            cx={c.x}
            cy={c.y}
            rx={l.width / 2}
            ry={l.depth / 2}
            transform={l.turn ? `rotate(${l.turn} ${c.x} ${c.y})` : undefined}
            {...common}
          />
        );
      })}

      {/* Where each scene is seen from: what it sees, across its image. */}
      {Object.entries(layout.views).map(([scene, v]) => {
        const c = P(v.at);
        const half = fieldAcross(orientation(scene)) / 2;
        const reach = S * 0.09;
        const a = toward(v.heading - half);
        const b = toward(v.heading + half);
        const isSelected = selected === scene;
        return (
          <path
            key={`view-${scene}`}
            d={`M${c.x},${c.y} L${c.x + a.x * reach},${c.y + a.y * reach} A${reach},${reach} 0 0 1 ${c.x + b.x * reach},${c.y + b.y * reach} Z`}
            fill={COLORS.view}
            fillOpacity={hot === `view-${scene}` || isSelected ? 0.4 : 0.18}
            stroke={hot === `view-${scene}` ? COLORS.hot : COLORS.view}
            // Selected, in the theme's primary color (its classes win over the
            // attributes); hovered, in white.
            className={
              isSelected && hot !== `view-${scene}` ? "fill-primary stroke-primary" : undefined
            }
            strokeOpacity={hot === `view-${scene}` || isSelected ? 1 : 0.7}
            strokeWidth={hot === `view-${scene}` ? 3 : isSelected ? 2 : 1}
            {...thin}
            {...hover(
              `view-${scene}`,
              scene,
              `seen from here, looking ${Math.round(v.heading)}° from the north${v.inside ? `, inside ${v.inside}` : ""}${
                v.up ? `, ${m(v.up)} up` : ""
              }`,
            )}
          />
        );
      })}

      {/* The ground's heights, last, over all that stands on it. */}
      {layout.ground.map((g, i) => {
        const at =
          g.kind === "slope"
            ? P({ x: (g.from.x + g.to.x) / 2, y: (g.from.y + g.to.y) / 2 })
            : P(g.at);
        // Kept inside the square, for a hill whose top is off it.
        const inside = (v: number) => Math.min(S - font * 1.6, Math.max(font * 1.6, v));
        return (
          <text
            // Ground shapes have no id, and keep their order.
            key={`height-${i}`}
            x={inside(at.x)}
            y={inside(at.y)}
            fontSize={font * 0.9}
            textAnchor="middle"
            dominantBaseline="middle"
            fill="#e4e4e7"
            stroke={COLORS.outline}
            strokeWidth={font * 0.25}
            paintOrder="stroke"
          >
            {g.height < 0 ? "−" : "+"}
            {m(Math.abs(g.height))}
          </text>
        );
      })}

      {body("moon", layout.moon, false)}
      {body("sun", layout.sun, true)}
    </svg>
  );
};

// What lies outside the square the map shows: far landmarks, drawn off it.
export const outsideSquare = (layout: Layout) => [
  ...new Set(
    layout.landmarks
      .filter((l) => l.at.x < 0 || l.at.y < 0 || l.at.x > layout.side || l.at.y > layout.side)
      .map((l) => l.id),
  ),
];
