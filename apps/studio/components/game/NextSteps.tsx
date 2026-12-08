"use client";

// What to do next on a game, in its page's right panel, each only when there is
// something to do: link the exits of the plan not made or not linked yet
// (link-world), paint all the scenes of the plan not painted yet (generate-scene,
// one after another), paint the nights missing (generate-night), and, once the map is
// drawn, the places the player can go next (NextPlaces).

import type { StudioGame } from "../../lib/types.ts";
import { Button, cx } from "../ui.tsx";
import { NextPlaces } from "./WorldMap.tsx";

// The scenes painted whose plan's exits are not all made, or not all linked
// where they lead to a scene painted, or whose back button is not the plan's:
// what link-world would do (see packages/generator/src/link-world.ts).
export const unlinkedScenes = (studio: StudioGame) =>
  (studio.game.generation?.scenes ?? []).filter((plan) => {
    const scene = studio.scenes[plan.id]?.data.scene;
    if (scene === undefined) return false;
    if (plan.back !== undefined && scene.back !== plan.back) return true;
    const made = new Set([
      ...(scene.back !== undefined ? [scene.back] : []),
      ...scene.objects.flatMap((o) => (o.actions ?? []).flatMap((a) => (a.exit ? [a.exit] : []))),
    ]);
    return (plan.exits ?? []).some((e) =>
      made.has(e.id)
        ? studio.scenes[e.to] !== undefined && studio.game.links[plan.id]?.[e.id] !== e.to
        : // An object of the same id stops link-world from making it.
          !scene.objects.some((o) => o.id === e.id),
    );
  });

// The scenes of the plan not painted yet.
export const unpainted = (studio: StudioGame) =>
  (studio.game.generation?.scenes ?? []).filter((s) => studio.scenes[s.id] === undefined);

// The scenes painted without their night.
export const nightless = (studio: StudioGame) =>
  Object.keys(studio.scenes).filter((id) => studio.scenes[id]?.images.night === undefined);

const Step = ({
  text,
  action,
  title,
  disabled,
  onClick,
  next = false,
}: {
  text: string;
  action: string;
  title: string;
  disabled: boolean;
  onClick(): void;
  // The step to take first: it stands out, its button too.
  next?: boolean;
}) => (
  <div
    className={cx(
      "flex items-start gap-3 rounded-lg border p-3",
      next ? "border-zinc-500 bg-zinc-800" : "border-zinc-800 bg-zinc-900",
    )}
  >
    <p className={cx("min-w-0 flex-1 text-xs", next ? "text-zinc-200" : "text-zinc-400")}>{text}</p>
    <Button
      variant={next ? "primary" : "default"}
      onClick={onClick}
      disabled={disabled}
      title={title}
    >
      {action}
    </Button>
  </div>
);

export const NextSteps = ({
  studio,
  busy,
  dirty,
  onRun,
  onPaint,
  paintingAll,
  onPaintAll,
  onStopPainting,
}: {
  studio: StudioGame;
  // A command runs on the game: nothing else starts.
  busy: boolean;
  // The game has changes not saved: linking rewrites world.json.
  dirty: boolean;
  onRun(command: "link-world" | "generate-night" | "generate-map"): void;
  onPaint(scene: string): void;
  // Every scene of the plan not painted yet is being painted, one after another.
  paintingAll: boolean;
  onPaintAll(): void;
  // Ends the chain: the scene being painted is still finished.
  onStopPainting(): void;
}) => {
  const unlinked = unlinkedScenes(studio);
  const toPaint = unpainted(studio);
  const nights = nightless(studio);
  const list = (ids: string[]) =>
    ids.length > 4 ? `${ids.slice(0, 3).join(", ")} and ${ids.length - 3} more` : ids.join(", ");
  return (
    <div className="flex flex-col gap-3">
      {unlinked.length > 0 && (
        <Step
          text={`Exits of the plan to make or link in ${unlinked.length} scene${unlinked.length > 1 ? "s" : ""}: ${list(unlinked.map((s) => s.id))}.`}
          action="Link exits"
          title={
            dirty
              ? "Save first: it rewrites world.json"
              : "Finds each planned exit in its scene, makes it an object, and writes the links"
          }
          disabled={busy || dirty}
          onClick={() => onRun("link-world")}
          next
        />
      )}
      {toPaint.length > 0 && (
        <Step
          text={
            paintingAll
              ? `Painting every scene of the plan, one after another: ${toPaint.length} left.`
              : `${toPaint.length} scene${toPaint.length > 1 ? "s" : ""} of the plan not painted yet: ${list(toPaint.map((s) => s.id))}.`
          }
          action={paintingAll ? "Stop" : "Paint all scenes"}
          title={
            paintingAll
              ? "Paints no other scene after this one: the scene being painted is still finished, or cancelled from its console"
              : dirty
                ? "Save first: each scene painted rewrites world.json"
                : "Paints each scene of the plan not painted yet, one after another, those the player can reach first: each one asks to be validated"
          }
          disabled={!paintingAll && (busy || dirty)}
          onClick={paintingAll ? onStopPainting : onPaintAll}
        />
      )}
      {nights.length > 0 && (
        <Step
          text={`${nights.length} scene${nights.length > 1 ? "s have" : " has"} no night yet: ${list(nights)}.`}
          action="Paint nights"
          title="Paints the night of every scene without one"
          disabled={busy}
          onClick={() => onRun("generate-night")}
        />
      )}
      {studio.map !== undefined ? (
        <NextPlaces
          studio={studio}
          busy={busy}
          onPaint={onPaint}
          onDraw={() => onRun("generate-map")}
        />
      ) : (
        unlinked.length === 0 &&
        nights.length === 0 &&
        toPaint.length === 0 && <p className="text-sm text-zinc-500">Nothing to do for now.</p>
      )}
    </div>
  );
};
