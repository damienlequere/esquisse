"use client";

// What a game was generated from, as world.json keeps it: its author's brief
// and, in "generation", how pnpm generate-world made it (the models, the changes
// asked to the plan, the world, its layout, its map, and each scene's plan,
// then what was painted).
// Shown as it was written, once: the scenes' scene.json is what changes after.
// The game's page shows the game's own (GameGeneration), its brief and its
// world open, the rest folded; each scene's plan
// (PlannedScene) is shown with the scene selected, and on the scene's page.

import type { Game, GeneratedScene, World } from "@esquisse/engine";
import type { ReactNode } from "react";

const X: Record<string, string> = { left: "left", center: "center", right: "right" };
const Y: Record<string, string> = { middle: "middle", bottom: "bottom" };

// A prompt, under its label; folded, only its label until opened.
const Block = ({
  label,
  folded,
  children,
}: {
  label: string;
  folded?: boolean;
  children: ReactNode;
}) => {
  const body = (
    <div className="text-xs leading-relaxed whitespace-pre-wrap text-zinc-300">{children}</div>
  );
  const title = "text-[11px] font-semibold tracking-wide text-zinc-500 uppercase";
  return folded ? (
    <details className="flex flex-col gap-1">
      <summary className={`${title} cursor-pointer select-none hover:text-zinc-300`}>
        {label}
      </summary>
      <div className="mt-1">{body}</div>
    </details>
  ) : (
    <div className="flex flex-col gap-1">
      <p className={title}>{label}</p>
      {body}
    </div>
  );
};

const Changes = ({
  changes,
  label,
  folded,
}: {
  changes?: string[];
  label: string;
  folded?: boolean;
}) =>
  changes && changes.length > 0 ? (
    <Block label={label} folded={folded}>
      <ol className="flex list-decimal flex-col gap-1 pl-4">
        {changes.map((c, i) => (
          // Changes are kept in order, and may repeat.
          <li key={`${i}:${c}`}>{c}</li>
        ))}
      </ol>
    </Block>
  ) : null;

// One scene of the plan: where it stands in the world and what it leads to,
// then, once painted and validated, what Claude wrote for it.
export const PlannedScene = ({ plan, world }: { plan: GeneratedScene; world?: World }) => (
  <div className="flex flex-col gap-3">
    <p className="text-xs text-zinc-500">
      {plan.orientation}
      {plan.opening ? ", opens on its title" : ", no opening"}
      {plan.background === undefined && " · not painted from the plan yet"}
    </p>
    {plan.viewpoint && <Block label="Viewpoint">{plan.viewpoint}</Block>}
    <Block label="Brief">{plan.brief}</Block>
    {plan.landmarks && plan.landmarks.length > 0 && (
      <Block label="Landmarks seen">
        <ul className="flex flex-col gap-1">
          {plan.landmarks.map((l) => (
            <li key={l.id}>
              <span className="text-zinc-100">{l.id}</span> — {l.where}
              {world?.landmarks.find((w) => w.id === l.id) === undefined && (
                <span className="text-red-300"> (not in the world)</span>
              )}
            </li>
          ))}
        </ul>
      </Block>
    )}
    {plan.exits && plan.exits.length > 0 && (
      <Block label="Exits">
        <ul className="flex flex-col gap-1.5">
          {plan.exits.map((e) => (
            <li key={e.id}>
              <span className="text-emerald-300">{e.id}</span> « {e.label} » →{" "}
              <span className="text-zinc-100">{e.to}</span>
              <span className="text-zinc-500">
                {" "}
                ({X[e.zone.x] ?? e.zone.x}, {Y[e.zone.y] ?? e.zone.y}
                {e.id === plan.back ? ", back button" : ""}
                {e.oneWay ? ", one way" : ""})
              </span>
              <br />
              {e.threshold}
            </li>
          ))}
        </ul>
      </Block>
    )}
    <Changes changes={plan.changes} label="Changes asked to its background" />
    {plan.title && <Block label="Title, as painted">{plan.title}</Block>}
    {plan.intro && <Block label="Intro">{plan.intro}</Block>}
    {plan.light && <Block label="Light">{plan.light}</Block>}
    {plan.background && <Block label="Decor (Gemini's prompt)">{plan.background}</Block>}
    {plan.style && <Block label="Style">{plan.style}</Block>}
  </div>
);

// Where the game is kept, its id as the scripts take it (--game <id>).
const Folder = ({ id }: { id: string }) => (
  <p className="text-xs text-zinc-500">
    In <span className="font-mono text-zinc-300 select-all">content/worlds/{id}</span>
  </p>
);

export const GameGeneration = ({ id, game }: { id: string; game: Game }) => {
  const g = game.generation;
  if (game.brief === undefined && game.artDirection === undefined && g === undefined)
    return (
      <div className="flex flex-col gap-4">
        <Folder id={id} />
        <p className="text-sm text-zinc-500">
          This game keeps no prompt: it was not made by Generate a world. Each scene keeps its own,
          on its page.
        </p>
      </div>
    );
  // Only the game's own: each scene's plan is shown with it, once selected.
  return (
    <div className="flex flex-col gap-4">
      <Folder id={id} />
      <p className="text-xs text-zinc-500">
        As world.json keeps it, written once{g ? ` by ${g.command} on ${g.date}` : ""}: read-only.
        {g && (
          <>
            <br />
            Text: {g.textModel} · Images: {g.imageModel}
          </>
        )}
      </p>
      {game.brief && <Block label="The game's brief">{game.brief}</Block>}
      {game.artDirection && (
        <Block folded label={`Art direction: ${game.artDirection.label ?? "the author's own"}`}>
          {game.artDirection.direction}
        </Block>
      )}
      <Changes folded changes={g?.changes} label="Changes asked to the plan" />
      {g?.world && (
        <>
          <Block label="World">{g.world.setting}</Block>
          {g.world.landmarks.length > 0 && (
            <Block folded label="Landmarks">
              <ul className="flex flex-col gap-1.5">
                {g.world.landmarks.map((l) => (
                  <li key={l.id}>
                    <span className="text-zinc-100">{l.id}</span> — {l.description}{" "}
                    <span className="text-zinc-500">({l.where})</span>
                  </li>
                ))}
              </ul>
            </Block>
          )}
        </>
      )}
      {g?.layout && (
        <>
          <Block folded label="Layout (what the map and the scenes are painted from)">
            A square of {Math.round(g.layout.side)} m: {g.layout.ground.length} ground shapes,{" "}
            {g.layout.buildings.length} buildings, {g.layout.roads.length} roads,{" "}
            {g.layout.water.length} waters, {new Set(g.layout.landmarks.map((l) => l.id)).size}{" "}
            landmarks, {Object.keys(g.layout.views).length} views.
            <br />
            Sun at {Math.round(g.layout.sun.azimuth)}° from the north,{" "}
            {Math.round(g.layout.sun.elevation)}° up; moon at {Math.round(g.layout.moon.azimuth)}°,{" "}
            {Math.round(g.layout.moon.elevation)}° up.
          </Block>
          <Changes folded changes={g.layout.changes} label="Changes asked to the layout" />
        </>
      )}
      {g?.map && (
        <>
          <Block folded label="Map (Gemini's prompt)">
            {g.map.prompt}
          </Block>
          <Changes folded changes={g.map.changes} label="Changes asked to the map" />
        </>
      )}
    </div>
  );
};
