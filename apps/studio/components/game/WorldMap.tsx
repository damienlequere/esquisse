"use client";

// A game's map (carte.webp), with the places of its plan on it (world.json's
// generation.map): each scene where the player stands in it, the paths between
// them, its exits. A scene painted is a dot, selected with a click; a scene
// next to one painted, where the player can go from there, a ring, painted
// with a click; the others, further, are not painted yet: the player cannot
// reach them. A game with its world and its first scene painted, and no other,
// has its map drawn here (generate-map).

import type { GeneratedScene } from "@esquisse/engine";
import { useState } from "react";
import type { StudioGame } from "../../lib/types.ts";
import { Button, cx } from "../ui.tsx";
import { type LayoutHover, LayoutLayer, outsideSquare } from "./LayoutLayer.tsx";

// What the map's frame shows: the painted map, the travel map drawn from it
// (the one the game shows), the layout it was painted over on it, or the
// layout alone.
type Show = "map" | "travel" | "both" | "layout";
const SHOWN: { show: Show; label: string }[] = [
  { show: "map", label: "Map" },
  { show: "travel", label: "Travel map" },
  { show: "both", label: "Map + layout" },
  { show: "layout", label: "Layout" },
];

// The scenes of the plan not painted yet that a painted scene leads to: where
// the player can go next.
export const nextScenes = (studio: StudioGame) => {
  const plan = studio.game.generation?.scenes ?? [];
  const painted = new Set(Object.keys(studio.scenes));
  return plan.filter(
    (s) =>
      !painted.has(s.id) &&
      plan.some((p) => painted.has(p.id) && (p.exits ?? []).some((e) => e.to === s.id)),
  );
};

// Whether the map can be drawn now, as generate-map's mapBlocker says.
const canDraw = (studio: StudioGame) => {
  const g = studio.game.generation;
  if (g?.world === undefined || studio.scenes[studio.game.start] === undefined) return false;
  return !g.scenes.some((s) => s.id !== studio.game.start && studio.scenes[s.id] !== undefined);
};

// The paths of the plan, each pair of places once.
const paths = (plan: GeneratedScene[]) => {
  const seen = new Set<string>();
  return plan.flatMap((s) =>
    (s.exits ?? []).flatMap((e) => {
      const key = [s.id, e.to].sort().join(" ");
      if (seen.has(key)) return [];
      seen.add(key);
      return [[s.id, e.to] as const];
    }),
  );
};

export const WorldMap = ({
  studio,
  busy,
  selected,
  onSelect,
  onPaint,
  onDraw,
}: {
  studio: StudioGame;
  // A command runs on the game: nothing else starts.
  busy: boolean;
  selected?: string;
  onSelect(scene: string | undefined): void;
  onPaint(scene: string): void;
  onDraw(): void;
}) => {
  const generation = studio.game.generation;
  const plan = generation?.scenes ?? [];
  const places = generation?.map?.places ?? {};
  const next = nextScenes(studio);
  const nextIds = new Set(next.map((s) => s.id));
  const drawable = canDraw(studio);
  const start = studio.game.start;
  const layout = generation?.layout;
  const [chosen, setShow] = useState<Show>("map");
  const [hovered, setHovered] = useState<LayoutHover>();
  // Without a map, only the layout; without a layout, only the map; without a
  // travel map, not it.
  const travel = studio.travelMap;
  const shown = layout === undefined ? "map" : studio.map === undefined ? "layout" : chosen;
  const show: Show = shown === "travel" && travel === undefined ? "map" : shown;

  // Under the frame: what is shown, and what the pointer is on in the layout.
  const legend = layout && (
    <div className="flex flex-col gap-1.5">
      {studio.map !== undefined && (
        <div className="flex gap-1">
          {SHOWN.filter((s) => s.show !== "travel" || travel !== undefined).map(
            ({ show: s, label }) => (
              <Button
                key={s}
                variant={show === s ? "primary" : "ghost"}
                onClick={() => setShow(s)}
                className="text-xs"
              >
                {label}
              </Button>
            ),
          )}
        </div>
      )}
      {(show === "both" || show === "layout") && (
        <p className="min-h-8 text-xs text-zinc-400">
          {hovered ? (
            <>
              <span className="text-zinc-100">{hovered.name}</span> — {hovered.what}
            </>
          ) : (
            <>
              The layout, {Math.round(layout.side)} m a side, north up: buildings and landmarks from
              above, the taller the lighter, roads, water, slopes uphill, and what each scene sees.
              Point at one to name it.
              {outsideSquare(layout).length > 0 &&
                ` Off the square: ${outsideSquare(layout).join(", ")}.`}
            </>
          )}
        </p>
      )}
    </div>
  );
  const layer = layout && (show === "both" || show === "layout") && (
    <LayoutLayer
      layout={layout}
      plan={plan}
      over={show === "both"}
      selected={selected}
      onHover={setHovered}
    />
  );

  if (studio.map === undefined) {
    if (generation?.world === undefined) return null;
    return (
      <div className="flex flex-col gap-4 md:flex-row md:items-start">
        {layout && (
          <div className="flex w-full max-w-[min(100%,calc(100dvh-13rem))] shrink-0 flex-col gap-2">
            <div className="relative aspect-square w-full overflow-hidden rounded-lg border border-zinc-800 bg-zinc-900">
              {layer}
            </div>
            {legend}
          </div>
        )}
        <div className="flex flex-1 flex-col items-start gap-2 rounded-lg border border-dashed border-zinc-700 p-4">
          <p className="text-sm text-zinc-400">
            {drawable
              ? `No map yet. Claude draws it from « ${start} », as painted: the map, and the game's other scenes as places on it, to paint one by one from there.`
              : studio.scenes[start] === undefined
                ? `No map yet: it is drawn from the first scene, « ${start} », once painted.`
                : "No map: it is drawn from the first scene alone, before any other is painted."}
          </p>
          {drawable && (
            <Button variant="primary" onClick={onDraw} disabled={busy}>
              Draw the map from {start}
            </Button>
          )}
        </div>
      </div>
    );
  }

  const at = (id: string) => places[id];
  return (
    <div className="flex flex-col gap-4 md:flex-row md:items-start">
      <div className="flex w-full max-w-[min(100%,calc(100dvh-13rem))] shrink-0 flex-col gap-2">
        <div className="relative aspect-square w-full overflow-hidden rounded-lg border border-zinc-800 bg-zinc-900">
          {show !== "layout" && (
            <img
              src={show === "travel" ? travel : studio.map}
              alt=""
              draggable={false}
              className="size-full object-cover"
            />
          )}
          {layer}
          <svg
            viewBox="0 0 100 100"
            preserveAspectRatio="none"
            className="pointer-events-none absolute inset-0 size-full"
            aria-hidden
          >
            {paths(plan).map(([a, b]) => {
              const p = at(a);
              const q = at(b);
              if (p === undefined || q === undefined) return null;
              const walked = studio.scenes[a] !== undefined && studio.scenes[b] !== undefined;
              return (
                <line
                  key={`${a} ${b}`}
                  x1={p.x * 100}
                  y1={p.y * 100}
                  x2={q.x * 100}
                  y2={q.y * 100}
                  stroke="white"
                  strokeOpacity={walked ? 0.8 : 0.45}
                  strokeWidth={walked ? 2 : 1.5}
                  strokeDasharray={walked ? undefined : "4 4"}
                  vectorEffect="non-scaling-stroke"
                />
              );
            })}
          </svg>
          {plan.map((s) => {
            const p = at(s.id);
            if (p === undefined) return null;
            const painted = studio.scenes[s.id] !== undefined;
            const isNext = nextIds.has(s.id);
            const label = studio.scenes[s.id]?.data.scene.title ?? p.name;
            return (
              <button
                key={s.id}
                type="button"
                disabled={!painted && (!isNext || busy)}
                onClick={() =>
                  painted ? onSelect(selected === s.id ? undefined : s.id) : onPaint(s.id)
                }
                title={
                  painted
                    ? `${label}: click to select it`
                    : isNext
                      ? `${p.name}, ${p.where}: click to paint it`
                      : `${p.name}, ${p.where}: not reachable yet, paint a scene next to it first`
                }
                style={{ left: `${p.x * 100}%`, top: `${p.y * 100}%` }}
                className="group absolute flex -translate-x-1/2 -translate-y-1/2 items-center"
              >
                <span
                  className={cx(
                    "block rounded-full shadow-[0_0_0_2px_rgba(0,0,0,0.6)]",
                    painted && "size-3.5 bg-white",
                    painted && selected === s.id && "outline-2 outline-offset-2 outline-primary",
                    isNext && "size-4 animate-pulse border-[3px] border-emerald-300 bg-black/30",
                    !painted && !isNext && "size-2.5 bg-zinc-400/60",
                  )}
                />
                <span
                  className={cx(
                    "pointer-events-none absolute left-5 rounded bg-black/75 px-1.5 py-0.5 text-[11px] whitespace-nowrap",
                    painted ? "text-white" : isNext ? "text-emerald-200" : "text-zinc-400",
                    !painted && !isNext && "hidden group-hover:block",
                  )}
                >
                  {s.id === start ? "▸ " : ""}
                  {label}
                </span>
              </button>
            );
          })}
        </div>
        {legend}
      </div>
    </div>
  );
};

// Beside the game's page (in its right panel): where the player can go next,
// from the scenes painted, each to paint from there, and the map to draw again.
export const NextPlaces = ({
  studio,
  busy,
  onPaint,
  onDraw,
  onDrawTravel,
}: {
  studio: StudioGame;
  // A command runs on the game: nothing else starts.
  busy: boolean;
  onPaint(scene: string): void;
  onDraw(): void;
  // Draws the travel map, the one the game shows, from the painted map.
  onDrawTravel(): void;
}) => {
  const generation = studio.game.generation;
  const plan = generation?.scenes ?? [];
  const places = generation?.map?.places ?? {};
  const next = nextScenes(studio);
  const drawable = canDraw(studio);
  const start = studio.game.start;
  const at = (id: string) => places[id];
  return (
    <div className="flex min-w-0 flex-1 flex-col gap-3">
      {Object.keys(places).length === 0 ? (
        <p className="text-sm text-zinc-500">
          This map has no places: it was not drawn from the first scene.
        </p>
      ) : next.length === 0 ? (
        <p className="text-sm text-zinc-500">
          {plan.every((s) => studio.scenes[s.id] !== undefined)
            ? "Every place of the map is painted."
            : "No place to go next: no painted scene leads to one not painted yet."}
        </p>
      ) : (
        <div className="flex flex-col gap-2">
          <p className="text-xs text-zinc-500">
            Where the player can go next, from the scenes painted: each one painted with the world,
            its place on the map and the scenes next to it.
          </p>
          {next.map((s) => {
            const p = at(s.id);
            const from = plan
              .filter(
                (o) =>
                  studio.scenes[o.id] !== undefined && (o.exits ?? []).some((e) => e.to === s.id),
              )
              .map((o) => o.id);
            return (
              <div
                key={s.id}
                className="flex items-start gap-3 rounded-lg border border-zinc-800 bg-zinc-900 p-3"
              >
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium text-zinc-100">{p?.name ?? s.id}</p>
                  <p className="text-xs text-zinc-500">
                    {s.id} · {s.orientation}
                    {p ? ` · ${p.where}` : ""} · from {from.join(", ")}
                  </p>
                  <p className="mt-1 line-clamp-3 text-xs text-zinc-400" title={s.brief}>
                    {s.brief}
                  </p>
                </div>
                <Button onClick={() => onPaint(s.id)} disabled={busy}>
                  Paint
                </Button>
              </div>
            );
          })}
        </div>
      )}
      <p className="text-xs text-zinc-600">
        Once a scene is painted, its exits are found in it by Link exits, proposed here.
      </p>
      <div className="flex flex-wrap gap-1">
        {generation?.layout !== undefined && (
          <Button
            variant="ghost"
            onClick={onDrawTravel}
            disabled={busy}
            className="text-xs"
            title="The map as a traveller's paper map, without text: the one the game shows"
          >
            {studio.travelMap === undefined ? "Draw the travel map" : "Draw the travel map again"}
          </Button>
        )}
        {drawable && (
          <Button variant="ghost" onClick={onDraw} disabled={busy} className="text-xs">
            Draw the map again from {start}
          </Button>
        )}
      </div>
    </div>
  );
};
