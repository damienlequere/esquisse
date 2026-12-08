"use client";

// A game: its title and first scene, its scenes as cards, where they are linked, the
// check of what is being edited, and the game played in its own window. Its scenes are
// painted, linked and lit by night from here, by the generator's commands.

import type { Game } from "@esquisse/engine";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { type ReactNode, useEffect, useMemo, useRef, useState } from "react";
import { api, send } from "../../lib/client/api.ts";
import { useGame } from "../../lib/client/useGame.ts";
import type { StudioGame } from "../../lib/types.ts";
import { useJobs } from "../jobs/Jobs.tsx";
import { draftGame, usePlayWindow } from "../Preview.tsx";
import { Button, cx, Dialog, Field, PAGE, TextArea } from "../ui.tsx";
import { CheckReport, checkLabel, useCheck } from "./CheckReport.tsx";
import { GameGeneration } from "./Generation.tsx";
import { NextSteps, unpainted } from "./NextSteps.tsx";
import { SceneCards } from "./SceneCards.tsx";
import { nextScenes, WorldMap } from "./WorldMap.tsx";

const ID = /^[a-z][a-z0-9]*(-[a-z0-9]+)*$/;

export const GameWorkspace = ({ id }: { id: string }) => {
  const [draft, setDraft] = useState<Game>();
  const [savedJson, setSavedJson] = useState("");
  const dirty = draft !== undefined && JSON.stringify(draft) !== savedJson;
  const { game: studio, setGame, error, reload, stale } = useGame(id, dirty);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string>();
  const [playing, setPlaying] = useState<string>();
  // The selected scene: its card grows, with a button to edit it.
  const [selected, setSelected] = useState<string>();
  const [dialog, setDialog] = useState<"scene" | "remove" | "check">();
  // The right panel's tab: what to do next, or the game's prompts.
  const [panel, setPanel] = useState<"next" | "prompts">("next");
  const jobs = useJobs();
  const running = jobs.running(id);
  const router = useRouter();
  // Paint all scenes: each scene of the plan not painted yet, one job after
  // another. The chain stops when a job fails or is cancelled, when its scene is
  // not painted after all (the author left), or when the page holds changes.
  const [paintingAll, setPaintingAll] = useState(false);
  // A scene painted in the chain, the game not read again yet.
  const [awaiting, setAwaiting] = useState(false);
  const chain = useRef<{ scene?: string; after?: StudioGame }>({});
  const studioRef = useRef(studio);
  studioRef.current = studio;
  const dirtyRef = useRef(dirty);
  dirtyRef.current = dirty;

  // The draft follows the disk, unless it holds changes.
  useEffect(() => {
    if (studio === undefined) return;
    const json = JSON.stringify(studio.game);
    setSavedJson(json);
    setDraft(JSON.parse(json));
  }, [studio]);

  const report = useCheck(studio, draft);
  const preview = useMemo(
    () => (studio && draft ? draftGame(studio, { game: draft }) : undefined),
    [studio, draft],
  );
  const playingScene = playing !== undefined ? studio?.scenes[playing] : undefined;
  const startScene = draft !== undefined ? studio?.scenes[draft.start] : undefined;
  const player = usePlayWindow({
    studio,
    game: preview,
    scene: playing,
    landscape: (playingScene ?? startScene)?.data.scene.imageRatio === "16:9",
  });
  // Its window closed, the scene played alone is forgotten.
  useEffect(() => {
    if (!player.playing) setPlaying(undefined);
  }, [player.playing]);
  // Plays one scene alone, or the game, in its window, opened from the click.
  const play = (scene: string | undefined) => {
    setPlaying(scene);
    player.play();
  };

  const save = async () => {
    if (draft === undefined) return;
    setSaving(true);
    setSaveError(undefined);
    try {
      setGame(await send<StudioGame>(`/api/worlds/${id}`, "PUT", draft));
    } catch (e) {
      setSaveError((e as Error).message);
    } finally {
      setSaving(false);
    }
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && selected !== undefined && dialog === undefined) {
        setSelected(undefined);
        return;
      }
      if ((e.metaKey || e.ctrlKey) && e.key === "s") {
        e.preventDefault();
        if (dirty) save();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const start = async (request: Parameters<typeof jobs.start>[0]) => {
    try {
      await jobs.start(request);
      return true;
    } catch (e) {
      setSaveError((e as Error).message);
      return false;
    }
  };
  const paintPlanned = (scene: string, game = studio) => {
    const plan = game?.game.generation?.scenes.find((s) => s.id === scene);
    if (plan === undefined) return Promise.resolve(false);
    return start({
      command: "generate-scene",
      game: id,
      scene,
      orientation: plan.orientation,
      brief: plan.brief,
    });
  };
  // The next scene of the plan not painted yet, one the player can reach first.
  const paintNext = (game: StudioGame) => {
    const reachable = new Set(nextScenes(game).map((s) => s.id));
    const left = unpainted(game);
    const next = left.find((s) => reachable.has(s.id)) ?? left[0];
    chain.current = { scene: next?.id };
    if (next === undefined) setPaintingAll(false);
    else paintPlanned(next.id, game).then((started) => started || setPaintingAll(false));
  };
  // The paint of a scene over, the next one, once the game is read again.
  useEffect(() => {
    if (!paintingAll) return;
    return jobs.onDone(id, (job) => {
      if (job.command !== "generate-scene" || job.status !== "done" || dirtyRef.current) {
        setPaintingAll(false);
        return;
      }
      chain.current.after = studioRef.current;
      setAwaiting(true);
    });
  }, [paintingAll, id, jobs.onDone]);
  useEffect(() => {
    if (!awaiting || studio === undefined || studio === chain.current.after) return;
    setAwaiting(false);
    const { scene } = chain.current;
    if (scene !== undefined && studio.scenes[scene] === undefined) setPaintingAll(false);
    else paintNext(studio);
  });

  if (error) return <p className="p-6 text-sm text-red-300">{error}</p>;
  if (studio === undefined || draft === undefined || preview === undefined)
    return <p className="p-6 text-sm text-zinc-500">Loading…</p>;

  const painted = Object.keys(studio.scenes);
  const paintAll = () => {
    setPaintingAll(true);
    paintNext(studio);
  };

  return (
    <div className="min-h-dvh">
      <div className="sticky top-0 z-10 border-b border-zinc-800 bg-zinc-950/95 backdrop-blur">
        <header className={cx(PAGE, "flex items-center gap-3 px-6 py-2")}>
          <Link href="/" className="text-sm text-zinc-500 hover:text-zinc-200">
            Studio
          </Link>
          <span className="text-zinc-700">/</span>
          <input
            value={draft.title}
            onChange={(e) => setDraft({ ...draft, title: e.target.value })}
            className="w-64 border-transparent bg-transparent text-base font-semibold hover:border-zinc-700"
            aria-label="Title"
          />
          <span className="text-xs text-zinc-600">{id}</span>
          <label className="ml-2 flex items-center gap-1.5 text-xs text-zinc-400">
            Starts in
            <select
              value={draft.start}
              onChange={(e) => setDraft({ ...draft, start: e.target.value })}
            >
              {!painted.includes(draft.start) && (
                <option value={draft.start}>{draft.start} (missing)</option>
              )}
              {painted.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </label>
          <span className="flex-1" />
          {stale && (
            <Button variant="ghost" onClick={reload} className="text-xs text-sky-300">
              Changed on disk: reload, losing edits
            </Button>
          )}
          {saveError && <span className="max-w-80 truncate text-xs text-red-300">{saveError}</span>}
          <Button variant="ghost" disabled={!dirty} onClick={() => setDraft(JSON.parse(savedJson))}>
            Revert
          </Button>
          <Button variant="primary" disabled={!dirty || saving} onClick={save}>
            {saving ? "Saving…" : dirty ? "Save" : "Saved"}
          </Button>
        </header>
        <div className={cx(PAGE, "flex items-center gap-2 px-6 pb-2")}>
          <Button onClick={() => setDialog("scene")} disabled={running !== undefined}>
            + New scene
          </Button>
          <span className="flex-1" />
          <Button
            onClick={() => setDialog("check")}
            title="The game checked as pnpm check-world checks it, on what is being edited"
            className={cx(
              report.errors.length > 0
                ? "text-red-300"
                : report.warnings.length > 0
                  ? "text-zinc-300"
                  : "text-emerald-400",
            )}
          >
            Check {checkLabel(report)}
          </Button>
          <Button
            onClick={() =>
              player.playing && playing === undefined ? player.restart() : play(undefined)
            }
            disabled={painted.length === 0}
            title="Plays the game from its start in its own window, as it is edited"
          >
            {player.playing && playing === undefined ? "↺ Play again" : "▶ Play the game"}
          </Button>
          <Button
            variant="danger"
            onClick={() => setDialog("remove")}
            disabled={running !== undefined}
          >
            Remove game
          </Button>
        </div>
      </div>
      <main className={cx(PAGE, "flex flex-col gap-6 px-6 py-6 lg:flex-row lg:items-start")}>
        <div className="flex min-w-0 flex-1 flex-col gap-6">
          {(studio.map !== undefined || studio.game.generation?.world !== undefined) && (
            <section className="flex flex-col gap-2">
              <Heading>Map</Heading>
              <WorldMap
                studio={studio}
                busy={running !== undefined}
                selected={selected}
                onSelect={setSelected}
                onPaint={paintPlanned}
                onDraw={() => start({ command: "generate-map", game: id })}
              />
            </section>
          )}
          <section className="flex flex-col gap-2">
            <Heading>Scenes</Heading>
            <SceneCards
              studio={studio}
              game={draft}
              onChange={setDraft}
              onPlay={play}
              onPaint={paintPlanned}
              reachable={new Set(nextScenes(studio).map((s) => s.id))}
              playing={playing}
              selected={selected}
            />
          </section>
        </div>
        {/* On the right, kept in view below the bars, in two tabs: what to do next, or the game's prompts. */}
        <aside className="flex shrink-0 flex-col gap-6 lg:sticky lg:top-[6.75rem] lg:max-h-[calc(100dvh-8.25rem)] lg:w-[26rem] lg:overflow-y-auto lg:border-l lg:border-zinc-800 lg:pl-6">
          <div role="tablist" className="flex gap-1">
            {PANELS.map(({ panel: p, label }) => (
              <Button
                key={p}
                role="tab"
                aria-selected={panel === p}
                variant={panel === p ? "primary" : "ghost"}
                onClick={() => setPanel(p)}
                className="text-xs"
              >
                {label}
              </Button>
            ))}
          </div>
          {panel === "next" && (
            <section className="flex flex-col gap-2">
              <Heading>Next steps</Heading>
              <NextSteps
                studio={studio}
                busy={running !== undefined}
                dirty={dirty}
                onRun={(command) => start({ command, game: id })}
                onPaint={paintPlanned}
                paintingAll={paintingAll}
                onPaintAll={paintAll}
                onStopPainting={() => {
                  setPaintingAll(false);
                  setAwaiting(false);
                  // The scene being painted is cancelled too.
                  if (running?.command === "generate-scene")
                    api(`/api/jobs/${running.id}`, { method: "DELETE" }).catch((e: Error) =>
                      setSaveError(e.message),
                    );
                }}
              />
            </section>
          )}
          {panel === "prompts" && <GameGeneration game={studio.game} />}
        </aside>
      </main>
      <Dialog open={dialog === "scene"} onClose={() => setDialog(undefined)} wide>
        <NewScene
          taken={painted}
          onSubmit={(scene, orientation, brief) => {
            setDialog(undefined);
            start({ command: "generate-scene", game: id, scene, orientation, brief });
          }}
        />
      </Dialog>
      <Dialog open={dialog === "check"} onClose={() => setDialog(undefined)}>
        <div className="flex flex-col gap-3">
          <Heading>Check{dirty ? " (unsaved)" : ""}</Heading>
          <CheckReport report={report} />
        </div>
      </Dialog>
      <Dialog open={dialog === "remove"} onClose={() => setDialog(undefined)}>
        <p className="text-sm font-medium text-zinc-100">Are you sure?</p>
        <p className="mt-2 text-sm text-zinc-400">
          <b className="text-zinc-200">{studio.game.title}</b> will be removed entirely: its
          world.json and its {painted.length} scene(s) with their images and originals. Only git can
          bring it back.
        </p>
        <div className="mt-4 flex justify-end gap-2">
          <Button autoFocus onClick={() => setDialog(undefined)}>
            Cancel
          </Button>
          <Button
            variant="danger"
            onClick={async () => {
              setDialog(undefined);
              await start({ command: "remove-world", game: id });
              const off = jobs.onDone(id, () => {
                off();
                router.push("/");
              });
            }}
          >
            Yes, remove it
          </Button>
        </div>
      </Dialog>
    </div>
  );
};

// The right panel's tabs.
const PANELS = [
  { panel: "next", label: "Next steps" },
  { panel: "prompts", label: "Prompts" },
] as const;

const Heading = ({ children }: { children: ReactNode }) => (
  <h2 className="text-xs font-semibold tracking-wide text-zinc-500 uppercase">{children}</h2>
);

const NewScene = ({
  taken,
  onSubmit,
}: {
  taken: string[];
  onSubmit(id: string, orientation: string, brief: string): void;
}) => {
  const [id, setId] = useState("");
  const [orientation, setOrientation] = useState("portrait");
  const [brief, setBrief] = useState("");
  const invalid = !ID.test(id) ? "kebab-case: a-z, 0-9, dashes" : taken.includes(id) ? "taken" : "";
  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        onSubmit(id, orientation, brief);
      }}
    >
      <p className="text-sm text-zinc-400">
        Claude writes the background from the brief, Gemini paints it, and you validate it on its
        render, as <code>pnpm generate-scene</code> does. A game with a plan keeps its style.
      </p>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Scene id" hint={id && invalid}>
          {(fid) => <input id={fid} value={id} onChange={(e) => setId(e.target.value)} />}
        </Field>
        <Field label="Orientation">
          {(fid) => (
            <select id={fid} value={orientation} onChange={(e) => setOrientation(e.target.value)}>
              <option value="portrait">portrait 9:16</option>
              <option value="landscape">landscape 16:9</option>
            </select>
          )}
        </Field>
      </div>
      <Field label="Brief">
        {(fid) => <TextArea id={fid} value={brief} onChange={setBrief} rows={5} />}
      </Field>
      <div>
        <Button type="submit" variant="primary" disabled={invalid !== "" || brief.trim() === ""}>
          Paint it
        </Button>
      </div>
    </form>
  );
};
