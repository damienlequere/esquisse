"use client";

// A scene, edited: its image with its objects and characters on it, what is
// selected in fields, and the scene played beside it as it is being edited.
// Saved, it is its scene.json, objects.json and characters.json, the masks of
// its animations, and the lists of both apps. Its background and its night are
// painted again from here.

import type { Box, Character, Effect, SceneData, SceneObject } from "@esquisse/engine";
import type { Animation } from "@esquisse/generator/animate";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { api, send } from "../../lib/client/api.ts";
import { useGame } from "../../lib/client/useGame.ts";
import type { JobEvent, JobSummary, StudioGame } from "../../lib/types.ts";
import { checkLabel, SceneCheckReport, splitReport, useCheck } from "../game/CheckReport.tsx";
import { PlannedScene } from "../game/Generation.tsx";
import { useJobs } from "../jobs/Jobs.tsx";
import { draftGame, usePlayWindow } from "../Preview.tsx";
import { Button, cx, Dialog, Field, FoldedSection, PAGE, Section, TextArea } from "../ui.tsx";
import {
  boxOf,
  Canvas,
  type Guides,
  isExit,
  type Selection,
  selectionTarget,
  type Tool,
  translateBox,
  withBox,
} from "./Canvas.tsx";
import { AskAnimation, CustomEffectForm } from "./CustomAnimation.tsx";
import { EFFECTS, effectInfo } from "./effects.ts";
import { useHistory } from "./history.ts";
import { CharacterForm, EffectForm, ObjectForm, SceneForm } from "./Inspector.tsx";
import { PlannedView, useSceneView } from "./PlannedView.tsx";

const EMPTY: SceneData = {
  scene: {
    title: "",
    intro: "",
    imageRatio: "9:16",
    safe: { x0: 0, y0: 0, x1: 1, y1: 1 },
    style: "",
    light: "",
    background: { prompt: "" },
    objects: [],
    characters: [],
  },
  objects: {},
  aspects: {},
};

// A free id: base, then base-2, base-3…
const freeId = (base: string, taken: string[]) => {
  if (!taken.includes(base)) return base;
  for (let n = 2; ; n++) if (!taken.includes(`${base}-${n}`)) return `${base}-${n}`;
};

// An id from a name: kebab-case, plain letters.
const slug = (name: string) => {
  const id = name
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^[^a-z]+|-+$/g, "");
  return id === "" ? "animation" : id;
};

// What a job gives the page that started it (a "result" among its events),
// once it is over; nothing if it gave nothing.
const jobResult = (id: string) =>
  new Promise<unknown>((resolve) => {
    let value: unknown;
    const source = new EventSource(`/api/jobs/${id}/events`);
    source.onmessage = (message) => {
      const event = JSON.parse(message.data) as JobEvent;
      if (event.type === "result") value = event.value;
      if (event.type === "end") {
        source.close();
        resolve(value);
      }
    };
    // Gone (the studio's server started again): nothing.
    source.onerror = () => {
      if (source.readyState === EventSource.CLOSED) resolve(undefined);
    };
  });

const typing = (e: KeyboardEvent) => {
  const t = e.target as HTMLElement | null;
  return (
    t !== null &&
    (t.tagName === "INPUT" ||
      t.tagName === "TEXTAREA" ||
      t.tagName === "SELECT" ||
      t.isContentEditable)
  );
};

export const SceneEditor = ({ gameId, sceneId }: { gameId: string; sceneId: string }) => {
  const history = useHistory<SceneData>(EMPTY);
  const doc = history.value;
  const [base, setBase] = useState<string>();
  const dirty = base !== undefined && JSON.stringify(doc) !== base;
  const { game: studio, setGame, error, reload, stale } = useGame(gameId, dirty);
  const [selection, setSelection] = useState<Selection>();
  const [tool, setTool] = useState<Tool>("select");
  const [guides, setGuides] = useState<Guides>({
    safe: true,
    phone: false,
    tablet: false,
    night: false,
    layout: false,
  });
  // The layout from this scene's viewpoint: how much shows over the painting,
  // and whether it was asked for, by the guide or the Scene tab.
  const [layoutOpacity, setLayoutOpacity] = useState(0.5);
  const [viewOpened, setViewOpened] = useState(false);
  const sceneView = useSceneView(gameId, sceneId, guides.layout || viewOpened);
  // A scene seen from outside in the layout: an inside has no view to draw.
  const layoutView = studio?.game.generation?.layout?.views[sceneId];
  const overlayable = layoutView !== undefined && layoutView.inside === undefined;
  const [tab, setTab] = useState<"selection" | "scene" | "check">("scene");
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string>();
  const [dialog, setDialog] = useState<"repaint" | "animation" | "remove">();
  // The custom animations being written (by id, "" for a new one), the last
  // writing's error, and those written but not kept yet.
  const [writing, setWriting] = useState<string>();
  const [writeError, setWriteError] = useState<{ id: string; text: string }>();
  const [trying, setTrying] = useState<string[]>([]);
  const jobs = useJobs();
  const running = jobs.running(gameId);
  const router = useRouter();

  const studioScene = studio?.scenes[sceneId];

  // The scene as on disk: taken as it is unless it is being edited.
  useEffect(() => {
    if (studioScene === undefined) return;
    const json = JSON.stringify(studioScene.data);
    if (!dirty || base === undefined) history.reset(JSON.parse(json));
    setBase(json);
  }, [studioScene]);

  const change = useCallback(
    (next: SceneData, key?: string) => history.set(next, key),
    [history.set],
  );

  const select = (next: Selection) => {
    setSelection(next);
    if (next !== undefined) setTab("selection");
  };

  const save = useCallback(async () => {
    setSaving(true);
    setMessage(undefined);
    try {
      const next = await send<StudioGame>(`/api/worlds/${gameId}/scenes/${sceneId}`, "PUT", doc);
      // Taken back as written: what it now is on disk. The animations on
      // trial are kept.
      setBase(undefined);
      setTrying([]);
      setGame(next);
    } catch (e) {
      setMessage((e as Error).message);
    } finally {
      setSaving(false);
    }
  }, [doc, gameId, sceneId, setGame]);

  const objectIds = doc.scene.objects.map((o) => o.id);
  const characterIds = doc.scene.characters.map((c) => c.id);
  const effects = doc.scene.effects ?? [];
  // The names of the scene's images, which a character's layer or an
  // animation's mask must not take.
  const fileIds = [
    "fond",
    "nuit",
    ...characterIds,
    ...effects.flatMap((e) => [e.id, `${e.id}-devant`]),
  ];
  const setEffects = (next: Effect[], key?: string) => {
    const { effects: _, ...scene } = doc.scene;
    change({ ...doc, scene: next.length > 0 ? { ...scene, effects: next } : scene }, key);
  };

  // A new animation: one drawn on zones is selected for its first zone to be
  // drawn at once.
  const createEffect = (kind: string) => {
    const info = effectInfo(kind);
    if (info === undefined) return;
    const id = freeId(info.id, fileIds);
    setEffects([...effects, { id, kind, ...(info.zoned ? { zones: [] } : {}) }]);
    select({ kind: "effect", id });
    setTool(info.zoned ? "zone" : "select");
  };

  // The scene as it is now, once Claude has written: it may have been edited
  // in the meantime.
  const latest = useRef(doc);
  latest.current = doc;

  // A custom animation written by Claude, from what was asked: a new one, or
  // one written again; on trial until it is kept. pnpm animate-scene writes it,
  // in its console (see animate-scene.ts in packages/generator), and gives it
  // back among its events.
  const askAnimation = async (requests: string[], effect?: Effect) => {
    const id = effect?.id ?? "";
    setWriteError(undefined);
    setMessage(undefined);
    const fail = (text: string) =>
      effect === undefined ? setMessage(text) : setWriteError({ id, text });
    let job: JobSummary;
    try {
      job = await jobs.start({
        command: "animate-scene",
        game: gameId,
        scene: sceneId,
        requests,
        ...(effect?.shader === undefined
          ? {}
          : {
              current: {
                label: effect.label ?? "",
                what: effect.what ?? "",
                shader: effect.shader,
              },
            }),
      });
    } catch (e) {
      // Refused: said where it was asked.
      setWriteError({ id, text: (e as Error).message });
      return;
    }
    setDialog(undefined);
    setWriting(id);
    const a = (await jobResult(job.id)) as Animation | undefined;
    setWriting(undefined);
    if (a === undefined) {
      fail("No animation written: see its console.");
      return;
    }
    const now = latest.current;
    const all = now.scene.effects ?? [];
    const { effects: _, ...scene } = now.scene;
    const written = {
      kind: "custom",
      label: a.label,
      what: a.what,
      request: requests,
      shader: a.shader,
    };
    let next: Effect[];
    let at = id;
    if (effect !== undefined && all.some((e) => e.id === id)) {
      next = all.map((e) => (e.id === id ? { id, ...written } : e));
    } else {
      const taken = ["fond", "nuit", ...now.scene.characters.map((c) => c.id)];
      at = freeId(slug(a.label), [...taken, ...all.flatMap((e) => [e.id, `${e.id}-devant`])]);
      next = [...all, { id: at, ...written }];
    }
    change({ ...now, scene: { ...scene, effects: next } });
    setTrying((t) => [...t.filter((x) => x !== at), at]);
    select({ kind: "effect", id: at });
    setTool("select");
  };
  const keep = (id: string) => setTrying((t) => t.filter((x) => x !== id));

  const createZone = (effect: string, box: Box) => {
    const zones = effects.find((e) => e.id === effect)?.zones ?? [];
    setEffects(effects.map((e) => (e.id === effect ? { ...e, zones: [...zones, box] } : e)));
    select({ kind: "effect", id: effect, zone: zones.length });
    setTool("select");
  };

  const createObject = (box: Box) => {
    const id = freeId("objet", objectIds);
    const object: SceneObject = { id, zone: box, paint: "", detect: "", label: "Objet", text: "" };
    change({
      ...doc,
      scene: { ...doc.scene, objects: [...doc.scene.objects, object] },
      objects: { ...doc.objects, [id]: box },
    });
    select({ kind: "object", id });
    setTool("select");
  };

  const createCharacter = (anchor: { x: number; y: number }) => {
    const id = freeId("personnage", fileIds);
    const character: Character = {
      id,
      name: "Personnage",
      anchor,
      height: 0.3,
      paint: "",
      dialogue: { greeting: "", topics: [], farewell: "" },
    };
    change({ ...doc, scene: { ...doc.scene, characters: [...doc.scene.characters, character] } });
    select({ kind: "character", id });
    setTool("select");
  };

  const remove = (target: Selection) => {
    if (target === undefined) return;
    if (target.kind === "effect") {
      if (target.zone !== undefined) {
        setEffects(
          effects.map((e) =>
            e.id === target.id
              ? { ...e, zones: (e.zones ?? []).filter((_, i) => i !== target.zone) }
              : e,
          ),
        );
        setSelection({ kind: "effect", id: target.id });
      } else {
        setEffects(effects.filter((e) => e.id !== target.id));
        setTrying((t) => t.filter((x) => x !== target.id));
        setSelection(undefined);
      }
      return;
    }
    if (target.kind === "object") {
      const { [target.id]: _, ...objects } = doc.objects;
      change({
        ...doc,
        scene: { ...doc.scene, objects: doc.scene.objects.filter((o) => o.id !== target.id) },
        objects,
      });
    } else {
      const { [target.id]: _, ...aspects } = doc.aspects;
      change({
        ...doc,
        scene: { ...doc.scene, characters: doc.scene.characters.filter((c) => c.id !== target.id) },
        aspects,
      });
    }
    setSelection(undefined);
  };

  const duplicate = (target: Selection) => {
    if (target?.kind !== "object") return;
    const object = doc.scene.objects.find((o) => o.id === target.id);
    const box = doc.objects[target.id];
    if (object === undefined) return;
    const id = freeId(object.id, objectIds);
    const moved = box && translateBox(box, 0.02, 0.02);
    change({
      ...doc,
      scene: { ...doc.scene, objects: [...doc.scene.objects, { ...structuredClone(object), id }] },
      objects: moved ? { ...doc.objects, [id]: moved } : doc.objects,
    });
    select({ kind: "object", id });
  };

  const nudge = (dx: number, dy: number) => {
    const target = selectionTarget(selection);
    if (target !== undefined) {
      const b = boxOf(doc, target);
      if (b === undefined) return;
      change(withBox(doc, target, translateBox(b, dx, dy)), `nudge:${JSON.stringify(target)}`);
    } else if (selection?.kind === "character") {
      change(
        {
          ...doc,
          scene: {
            ...doc.scene,
            characters: doc.scene.characters.map((c) =>
              c.id === selection.id
                ? {
                    ...c,
                    anchor: {
                      x: Math.round((c.anchor.x + dx) * 1000) / 1000,
                      y: Math.round((c.anchor.y + dy) * 1000) / 1000,
                    },
                  }
                : c,
            ),
          },
        },
        `nudge:${selection.id}`,
      );
    }
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const mod = e.metaKey || e.ctrlKey;
      if (mod && e.key === "s") {
        e.preventDefault();
        if (dirty && !saving) save();
        return;
      }
      if (typing(e)) return;
      if (mod && e.key.toLowerCase() === "z") {
        e.preventDefault();
        if (e.shiftKey) history.redo();
        else history.undo();
      } else if (mod && e.key === "y") {
        e.preventDefault();
        history.redo();
      } else if (mod && e.key === "d") {
        e.preventDefault();
        duplicate(selection);
      } else if ((e.key === "Delete" || e.key === "Backspace") && selection !== undefined) {
        e.preventDefault();
        remove(selection);
      } else if (e.key === "Escape") {
        setSelection(undefined);
        setTool("select");
      } else if (e.key.startsWith("Arrow") && selection) {
        e.preventDefault();
        const step = e.shiftKey ? 0.01 : 0.002;
        nudge(
          e.key === "ArrowLeft" ? -step : e.key === "ArrowRight" ? step : 0,
          e.key === "ArrowUp" ? -step : e.key === "ArrowDown" ? step : 0,
        );
      } else if (!mod && e.key === "v") setTool("select");
      else if (!mod && e.key === "o") setTool("object");
      else if (!mod && e.key === "c") setTool("character");
      else if (!mod && e.key === "n") setGuides((g) => ({ ...g, night: !g.night }));
      else if (!mod && e.key === "l" && overlayable)
        setGuides((g) => ({ ...g, layout: !g.layout }));
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  // Leaving with changes not saved asks first.
  useEffect(() => {
    if (!dirty) return;
    const onLeave = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", onLeave);
    return () => window.removeEventListener("beforeunload", onLeave);
  }, [dirty]);

  const sceneTexts = useMemo(
    () =>
      studio
        ? {
            ...Object.fromEntries(
              Object.entries(studio.scenes).map(([id, s]) => [id, s.data.scene]),
            ),
            [sceneId]: doc.scene,
          }
        : undefined,
    [studio, sceneId, doc.scene],
  );
  // The game checked with this scene as edited: this scene's part here, the
  // rest on the game's page.
  const report = splitReport(useCheck(studio, studio?.game, sceneTexts), sceneId);
  const flags = useMemo(
    () =>
      [
        ...new Set(
          Object.values(sceneTexts ?? {}).flatMap((s) =>
            s.objects.flatMap((o) =>
              (o.actions ?? []).flatMap((a) =>
                [a.sets, a.requires].filter((f): f is string => !!f),
              ),
            ),
          ),
        ),
      ].sort(),
    [sceneTexts],
  );
  const preview = useMemo(
    () =>
      studio
        ? draftGame(studio, { scenes: { ...draftGame(studio).scenes, [sceneId]: doc } })
        : undefined,
    [studio, sceneId, doc],
  );
  // The scene played alone in its own window, as it is edited.
  const player = usePlayWindow({
    studio,
    game: preview,
    scene: sceneId,
    landscape: doc.scene.imageRatio === "16:9",
  });

  if (error) return <p className="p-6 text-sm text-red-300">{error}</p>;
  if (studio === undefined || preview === undefined)
    return <p className="p-6 text-sm text-zinc-500">Loading…</p>;
  if (studioScene === undefined)
    return (
      <p className="p-6 text-sm text-zinc-400">
        No scene « {sceneId} » in {gameId}.{" "}
        <Link className="underline" href={`/worlds/${gameId}`}>
          Back to the game
        </Link>
      </p>
    );

  const selectedObject =
    selection?.kind === "object" ? doc.scene.objects.find((o) => o.id === selection.id) : undefined;
  const selectedCharacter =
    selection?.kind === "character"
      ? doc.scene.characters.find((c) => c.id === selection.id)
      : undefined;
  const selectedEffect =
    selection?.kind === "effect" ? effects.find((e) => e.id === selection.id) : undefined;
  const landscape = doc.scene.imageRatio === "16:9";
  // What the game's plan says of this scene, if generate-world made it.
  const plan = studio.game.generation?.scenes.find((s) => s.id === sceneId);

  const upload = async (id: string, file: File) => {
    setMessage(undefined);
    try {
      const next = await api<StudioGame>(`/api/worlds/${gameId}/scenes/${sceneId}/layers/${id}`, {
        method: "PUT",
        body: file,
      });
      const aspect = next.scenes[sceneId]?.data.aspects[id];
      if (aspect !== undefined) change({ ...doc, aspects: { ...doc.aspects, [id]: aspect } });
      setGame(next);
    } catch (e) {
      setMessage((e as Error).message);
    }
  };

  const start = async (request: Parameters<typeof jobs.start>[0]) => {
    setMessage(undefined);
    try {
      await jobs.start(request);
    } catch (e) {
      setMessage((e as Error).message);
    }
  };

  const toolButton = (t: Tool, label: string, key: string) => (
    <button
      type="button"
      onClick={() => setTool(t)}
      title={`${label} (${key})`}
      className={cx(
        "rounded px-2 py-1 text-xs",
        tool === t ? "bg-zinc-200 text-zinc-900" : "text-zinc-300 hover:bg-zinc-800",
      )}
    >
      {label}
    </button>
  );
  const guide = (g: keyof Guides, label: string, disabled?: boolean) => (
    <label
      className={cx("flex items-center gap-1 text-xs text-zinc-400", disabled && "opacity-40")}
    >
      <input
        type="checkbox"
        disabled={disabled}
        checked={guides[g]}
        onChange={(e) => setGuides({ ...guides, [g]: e.target.checked })}
      />
      {label}
    </label>
  );

  return (
    <div className={cx(PAGE, "flex h-dvh flex-col border-x border-zinc-800")}>
      <header className="flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-zinc-800 px-4 py-2">
        <Link href="/" className="text-sm text-zinc-500 hover:text-zinc-200">
          Studio
        </Link>
        <span className="text-zinc-700">/</span>
        <Link href={`/worlds/${gameId}`} className="text-sm text-zinc-400 hover:text-zinc-100">
          {studio.game.title}
        </Link>
        <span className="text-zinc-700">/</span>
        <span className="truncate text-sm font-semibold text-zinc-100">
          {doc.scene.title || sceneId}
        </span>
        <span className="text-xs text-zinc-600">{sceneId}</span>
        {studioScene.missing.length > 0 && (
          <span
            className="rounded bg-red-950 px-1.5 py-0.5 text-[11px] text-red-200"
            title={studioScene.missing.join(", ")}
          >
            not listed by the apps: {studioScene.missing.join(", ")}
          </span>
        )}
        <span className="flex-1" />
        {stale && (
          <Button variant="ghost" onClick={reload} className="text-xs text-sky-300">
            Changed on disk: reload, losing edits
          </Button>
        )}
        {message && (
          <span className="max-w-96 truncate text-xs text-red-300" title={message}>
            {message}
          </span>
        )}
        <Button
          variant="ghost"
          disabled={!history.canUndo}
          onClick={history.undo}
          title="Undo (Ctrl+Z)"
        >
          ↶
        </Button>
        <Button
          variant="ghost"
          disabled={!history.canRedo}
          onClick={history.redo}
          title="Redo (Ctrl+Shift+Z)"
        >
          ↷
        </Button>
        <Button
          variant="ghost"
          disabled={!dirty}
          onClick={() => base && history.reset(JSON.parse(base))}
        >
          Revert
        </Button>
        <Button variant="primary" disabled={!dirty || saving} onClick={save} title="Ctrl+S">
          {saving ? "Saving…" : dirty ? "Save" : "Saved"}
        </Button>
      </header>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 border-b border-zinc-800 px-4 py-1.5">
        <div className="flex gap-0.5">
          {toolButton("select", "Select", "V")}
          {toolButton("object", "+ Object", "O")}
          {toolButton("character", "+ Character", "C")}
          <button
            type="button"
            onClick={() => setDialog("animation")}
            title="Animates a part of the image, or the whole of it"
            className="rounded px-2 py-1 text-xs text-zinc-300 hover:bg-zinc-800"
          >
            + Animation
          </button>
        </div>
        <span className="h-4 w-px bg-zinc-800" />
        {guide("safe", "Safe zone")}
        {guide("phone", "Phone crop")}
        {guide("tablet", "Tablet crop")}
        {guide("night", "Night (N)", studioScene.images.night === undefined)}
        {guide("layout", "Layout (L)", !overlayable)}
        {guides.layout && overlayable && (
          <input
            type="range"
            min={0}
            max={1}
            step={0.05}
            value={layoutOpacity}
            onChange={(e) => setLayoutOpacity(Number(e.target.value))}
            title="How much of the layout shows over the painting"
            className="w-24 accent-zinc-300"
          />
        )}
        {guides.layout && sceneView.error && (
          <span className="text-xs text-red-300">{sceneView.error}</span>
        )}
        <span className="flex-1" />
        <Button onClick={() => setDialog("repaint")} disabled={running !== undefined}>
          Repaint…
        </Button>
        <Button
          onClick={() => start({ command: "generate-night", game: gameId, scenes: [sceneId] })}
          disabled={running !== undefined || dirty}
          title={
            dirty ? "Save first: it rewrites scene.json" : "Paints its night from its background"
          }
        >
          {doc.scene.night ? "Repaint night" : "Paint night"}
        </Button>
        <Button
          onClick={player.playing ? player.restart : player.play}
          title="Plays the scene alone in its own window, as it is edited, saved or not"
        >
          {player.playing ? "↺ Play again" : "▶ Play scene"}
        </Button>
        <Button
          variant="danger"
          onClick={() => setDialog("remove")}
          disabled={running !== undefined}
        >
          Remove
        </Button>
      </div>

      {/* The canvas, and its panel: below it on a narrow screen, beside it on a wider one. */}
      <div className="flex min-h-0 flex-1 flex-col md:flex-row">
        <Canvas
          doc={doc}
          images={studioScene.images}
          selection={selection}
          tool={tool}
          guides={guides}
          layout={
            sceneView.view?.image
              ? { image: sceneView.view.image, opacity: layoutOpacity }
              : undefined
          }
          onSelect={select}
          onChange={change}
          onCreateObject={createObject}
          onCreateCharacter={createCharacter}
          onCreateZone={createZone}
        />
        <aside className="flex h-[45%] w-full shrink-0 flex-col border-t border-zinc-800 md:h-auto md:w-80 md:border-t-0 md:border-l lg:w-96">
          <nav className="flex border-b border-zinc-800 px-2">
            {(
              [
                ["selection", "Selection"],
                ["scene", "Scene"],
                ["check", `Check ${checkLabel(report.scene)}`],
              ] as const
            ).map(([t, label]) => (
              <button
                key={t}
                type="button"
                onClick={() => setTab(t)}
                className={cx(
                  "border-b-2 px-3 py-2 text-xs font-medium",
                  tab === t
                    ? "border-zinc-200 text-zinc-100"
                    : "border-transparent text-zinc-500 hover:text-zinc-300",
                )}
              >
                {label}
              </button>
            ))}
          </nav>
          <div className="min-h-0 flex-1 overflow-y-auto">
            {tab === "selection" && (
              <Outline
                doc={doc}
                selection={selection}
                onSelect={select}
                missingLayers={(id) => studioScene.images.characters[id] === undefined}
                savedMasks={studioScene.images.effects}
                trying={trying}
              />
            )}
            {tab === "selection" &&
              (selectedObject ? (
                <ObjectForm
                  key={selectedObject.id}
                  doc={doc}
                  object={selectedObject}
                  items={studio.items}
                  flags={flags}
                  links={studio.game.links[sceneId] ?? {}}
                  onChange={change}
                  onSelect={(id) => setSelection({ kind: "object", id })}
                />
              ) : selectedCharacter ? (
                <CharacterForm
                  key={selectedCharacter.id}
                  doc={doc}
                  character={selectedCharacter}
                  hasLayer={studioScene.images.characters[selectedCharacter.id] !== undefined}
                  onChange={change}
                  onSelect={(id) => setSelection({ kind: "character", id })}
                  onUpload={(file) => upload(selectedCharacter.id, file)}
                />
              ) : selectedEffect?.kind === "custom" ? (
                <CustomEffectForm
                  key={selectedEffect.id}
                  effect={selectedEffect}
                  trying={trying.includes(selectedEffect.id)}
                  writing={writing === selectedEffect.id || running !== undefined}
                  error={writeError?.id === selectedEffect.id ? writeError.text : undefined}
                  playing={player.playing}
                  onPlay={player.play}
                  onKeep={() => keep(selectedEffect.id)}
                  onDiscard={() => remove({ kind: "effect", id: selectedEffect.id })}
                  onAskChange={(c) =>
                    askAnimation([...(selectedEffect.request ?? []), c], selectedEffect)
                  }
                />
              ) : selectedEffect && selection?.kind === "effect" ? (
                <EffectForm
                  key={selectedEffect.id}
                  doc={doc}
                  effect={selectedEffect}
                  zone={selection.zone}
                  drawing={tool === "zone"}
                  saved={studioScene.images.effects[selectedEffect.id] !== undefined}
                  onChange={change}
                  onDraw={() => setTool(tool === "zone" ? "select" : "zone")}
                  onSelectZone={(zone) =>
                    setSelection({ kind: "effect", id: selectedEffect.id, zone })
                  }
                  onRemove={() => remove({ kind: "effect", id: selectedEffect.id })}
                />
              ) : (
                <p className="p-4 text-sm text-zinc-500">
                  Select an object, a character or an animation, on the image or in the list. Draw a
                  new object with <b>+ Object</b> (O); place a character with <b>+ Character</b>{" "}
                  (C).
                </p>
              ))}
            {tab === "scene" && (
              <>
                <SceneForm doc={doc} onChange={change} />
                {plan && layoutView !== undefined && (
                  <PlannedView
                    view={sceneView.view}
                    error={sceneView.error}
                    onOpen={() => setViewOpened(true)}
                  />
                )}
                {plan && (
                  <FoldedSection title="In the game's plan (world.json)">
                    <p className="mb-3 text-xs text-zinc-500">
                      As Generate a world wrote it, once: read-only.
                    </p>
                    <PlannedScene plan={plan} world={studio.game.generation?.world} />
                  </FoldedSection>
                )}
              </>
            )}
            {tab === "check" && (
              <Section title={`This scene${dirty ? ", unsaved" : ""}`}>
                <SceneCheckReport report={report} game={gameId} />
              </Section>
            )}
          </div>
          {selection && tab === "selection" && (
            <div className="flex gap-2 border-t border-zinc-800 px-4 py-2">
              {selection.kind === "object" && (
                <Button variant="ghost" className="text-xs" onClick={() => duplicate(selection)}>
                  Duplicate (Ctrl+D)
                </Button>
              )}
              <span className="flex-1" />
              <Button variant="danger" className="text-xs" onClick={() => remove(selection)}>
                {selection.kind === "effect"
                  ? selection.zone !== undefined
                    ? "Delete zone"
                    : "Delete animation"
                  : "Delete"}
              </Button>
            </div>
          )}
        </aside>
      </div>

      <Dialog open={dialog === "repaint"} onClose={() => setDialog(undefined)} wide>
        <Repaint
          brief={doc.scene.brief ?? ""}
          landscape={landscape}
          onSubmit={(orientation, brief) => {
            setDialog(undefined);
            start({ command: "generate-scene", game: gameId, scene: sceneId, orientation, brief });
          }}
        />
      </Dialog>
      <Dialog open={dialog === "animation"} onClose={() => setDialog(undefined)} wide>
        <AnimationPicker
          taken={effects.map((e) => e.kind)}
          onPick={(kind) => {
            setDialog(undefined);
            createEffect(kind);
          }}
        />
        <AskAnimation
          writing={writing !== undefined || running !== undefined}
          error={writeError?.id === "" ? writeError.text : undefined}
          onAsk={(request) => askAnimation([request])}
        />
      </Dialog>
      <Dialog open={dialog === "remove"} onClose={() => setDialog(undefined)}>
        <p className="text-sm font-medium text-zinc-100">Are you sure?</p>
        <p className="mt-2 text-sm text-zinc-400">
          <b className="text-zinc-200">{doc.scene.title || sceneId}</b> will be removed: its texts,
          its images and their originals. Only git can bring it back.
        </p>
        <div className="mt-4 flex justify-end gap-2">
          <Button autoFocus onClick={() => setDialog(undefined)}>
            Cancel
          </Button>
          <Button
            variant="danger"
            onClick={async () => {
              setDialog(undefined);
              await start({ command: "remove-scene", game: gameId, scene: sceneId });
              const off = jobs.onDone(gameId, () => {
                off();
                router.push(`/worlds/${gameId}`);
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

// The scene's objects, characters and animations, listed at the top of the
// Selection tab; those without a box, or without a layer, said so.
const Outline = ({
  doc,
  selection,
  onSelect,
  missingLayers,
  savedMasks,
  trying,
}: {
  doc: SceneData;
  selection: Selection;
  onSelect(s: Selection): void;
  missingLayers(id: string): boolean;
  // The masks on disk, by animation.
  savedMasks: Record<string, string[]>;
  // The custom animations on trial.
  trying: string[];
}) => {
  const row = (
    kind: "object" | "character" | "effect",
    id: string,
    label: string,
    note: string | undefined,
    color: string,
  ) => {
    const on = selection?.kind === kind && selection.id === id;
    return (
      <li key={`${kind}:${id}`}>
        <button
          type="button"
          onClick={() => onSelect({ kind, id } as Selection)}
          className={cx(
            "flex w-full items-center gap-2 px-3 py-1 text-left text-xs",
            on ? "bg-zinc-800 text-white" : "text-zinc-300 hover:bg-zinc-900",
          )}
        >
          <span className={cx("size-2 shrink-0 rounded-sm", color)} />
          <span className="min-w-0 flex-1 truncate">{label}</span>
          {note && <span className="shrink-0 text-[10px] text-red-300">{note}</span>}
        </button>
      </li>
    );
  };
  return (
    <div className="border-b border-zinc-800 py-2">
      <h3 className="px-3 pb-1 text-[11px] font-semibold tracking-wide text-zinc-500 uppercase">
        Objects ({doc.scene.objects.length})
      </h3>
      <ul className="mb-3">
        {doc.scene.objects.map((o) =>
          row(
            "object",
            o.id,
            o.id,
            doc.objects[o.id] ? undefined : "no box",
            isExit(o) ? "bg-emerald-400" : "bg-zinc-300",
          ),
        )}
      </ul>
      <h3 className="px-3 pb-1 text-[11px] font-semibold tracking-wide text-zinc-500 uppercase">
        Characters ({doc.scene.characters.length})
      </h3>
      <ul className="mb-3">
        {doc.scene.characters.map((c) =>
          row(
            "character",
            c.id,
            c.name || c.id,
            missingLayers(c.id) ? "no layer" : undefined,
            "bg-violet-400",
          ),
        )}
      </ul>
      <h3 className="px-3 pb-1 text-[11px] font-semibold tracking-wide text-zinc-500 uppercase">
        Animations ({(doc.scene.effects ?? []).length})
      </h3>
      <ul className="mb-3">
        {(doc.scene.effects ?? []).map((e) =>
          row(
            "effect",
            e.id,
            `${e.id} · ${e.label ?? effectInfo(e.kind)?.label ?? e.kind}`,
            trying.includes(e.id)
              ? "on trial"
              : e.zones !== undefined && e.zones.length === 0
                ? "no zone"
                : e.zones !== undefined && savedMasks[e.id] === undefined
                  ? "not saved"
                  : undefined,
            "bg-fuchsia-400",
          ),
        )}
      </ul>
      <p className="px-3 text-[11px] leading-snug text-zinc-600">
        <span className="text-emerald-400">■</span> exit · <span className="text-zinc-300">■</span>{" "}
        object · <span className="text-violet-400">■</span> character ·{" "}
        <span className="text-fuchsia-400">■</span> animation
        <br />
        Arrows nudge (Shift: more), Delete removes, Ctrl+Z undoes.
      </p>
    </div>
  );
};

const Repaint = ({
  brief: initial,
  landscape,
  onSubmit,
}: {
  brief: string;
  landscape: boolean;
  onSubmit(orientation: string, brief: string): void;
}) => {
  const [brief, setBrief] = useState(initial);
  const [orientation, setOrientation] = useState(landscape ? "landscape" : "portrait");
  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        onSubmit(orientation, brief);
      }}
    >
      <p className="text-sm text-zinc-300">
        The scene is started over from its brief, as <code>pnpm generate-scene</code> does: once you
        confirm in the console, its objects, characters and night are lost. Link its exits and paint
        its night again from the game&apos;s page after.
      </p>
      <Field label="Orientation">
        {(id) => (
          <select
            id={id}
            value={orientation}
            onChange={(e) => setOrientation(e.target.value)}
            className="w-48"
          >
            <option value="portrait">portrait 9:16</option>
            <option value="landscape">landscape 16:9</option>
          </select>
        )}
      </Field>
      <Field label="Brief">
        {(id) => <TextArea id={id} value={brief} onChange={setBrief} rows={5} />}
      </Field>
      <div>
        <Button type="submit" variant="primary" disabled={brief.trim() === ""}>
          Repaint
        </Button>
      </div>
    </form>
  );
};

// The animations + Animation adds, each with what it does and what the
// painting needs for it; rain only once.
const AnimationPicker = ({ taken, onPick }: { taken: string[]; onPick(kind: string): void }) => (
  <div className="flex flex-col gap-2">
    <p className="text-sm text-zinc-300">What should move?</p>
    {EFFECTS.filter((e) => e.offered).map((e) => {
      const once = e.kind === "rain" && taken.includes("rain");
      return (
        <button
          key={e.kind}
          type="button"
          disabled={once}
          onClick={() => onPick(e.kind)}
          className="flex flex-col gap-1 rounded-md border border-zinc-800 px-3 py-2 text-left hover:border-zinc-600 hover:bg-zinc-900 disabled:opacity-40 disabled:hover:bg-transparent"
        >
          <span className="text-sm font-medium text-zinc-100">
            {e.label}
            {once && <span className="ml-2 text-xs text-zinc-500">already there</span>}
          </span>
          <span className="text-xs text-zinc-400">{e.what}</span>
          <span className="text-xs text-zinc-500">{e.needs}</span>
        </button>
      );
    })}
  </div>
);
