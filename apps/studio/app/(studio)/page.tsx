"use client";

import { ART_DIRECTIONS } from "@esquisse/generator/art";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { useJobs } from "../../components/jobs/Jobs.tsx";
import { Button, cx, Dialog, Field, PAGE, TextArea } from "../../components/ui.tsx";
import { api } from "../../lib/client/api.ts";
import type { StudioSummary } from "../../lib/types.ts";

const ID = /^[a-z][a-z0-9]*(-[a-z0-9]+)*$/;

const DEFAULT_ART_ID = ART_DIRECTIONS[0].id;
const CUSTOM = "custom";

// The images' direction, sent as --art: a preset's id, or a text of the
// author's own (see packages/generator/src/art.ts).
const ArtField = ({ value, onChange }: { value: string; onChange(value: string): void }) => {
  const preset = ART_DIRECTIONS.find((a) => a.id === value);
  const [text, setText] = useState("");
  return (
    <Field
      label="Art direction"
      hint={
        preset
          ? preset.direction
          : "In your own words: what the images are, their technique, what they never are."
      }
    >
      {(fid) => (
        <div className="flex flex-col gap-2">
          <select
            id={fid}
            value={preset ? preset.id : CUSTOM}
            onChange={(e) => onChange(e.target.value === CUSTOM ? text : e.target.value)}
          >
            {ART_DIRECTIONS.map((a) => (
              <option key={a.id} value={a.id}>
                {a.label}
              </option>
            ))}
            <option value={CUSTOM}>Your own…</option>
          </select>
          {!preset && (
            <TextArea
              value={text}
              onChange={(t) => {
                setText(t);
                onChange(t);
              }}
              rows={3}
            />
          )}
        </div>
      )}
    </Field>
  );
};

const MODELS = ["claude-opus-5-5", "claude-fable-5-2", "claude-sonnet-5-5", "claude-haiku-5-5"];

// The games on disk, each to open; a new one, generated from a brief.
export default function Home() {
  const [games, setGames] = useState<StudioSummary[]>();
  const [error, setError] = useState<string>();
  const [creating, setCreating] = useState(false);
  const { onDone, jobs } = useJobs();

  const reload = useCallback(
    () =>
      api<StudioSummary[]>("/api/worlds")
        .then(setGames)
        .catch((e: Error) => setError(e.message)),
    [],
  );
  useEffect(() => {
    reload();
  }, [reload]);
  // A new game appears as soon as its plan is written; refreshed at each job's end.
  const ids = [...new Set(jobs.map((j) => j.game))].join(" ");
  useEffect(() => {
    const offs = ids.split(" ").map((id) => onDone(id, reload));
    return () => {
      for (const off of offs) off();
    };
  }, [ids, onDone, reload]);

  const backdrop = games?.find((g) => g.thumbnail)?.thumbnail;
  return (
    <div className="relative min-h-dvh overflow-hidden">
      {backdrop && (
        <div
          aria-hidden
          className="pointer-events-none absolute inset-x-0 -top-16 h-[36rem] bg-cover bg-center opacity-40 blur-2xl saturate-50"
          style={{ backgroundImage: `url(${backdrop})` }}
        />
      )}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-0 h-[40rem] bg-gradient-to-b from-zinc-950/30 via-zinc-950/80 to-zinc-950"
      />
      <main className={cx(PAGE, "relative px-6 pt-16 pb-20 sm:px-8 sm:pt-20")}>
        <header className="flex flex-wrap items-start justify-between gap-6">
          <div className="max-w-xl">
            <h1 className="font-serif text-5xl font-semibold tracking-tight text-white">
              Esquisse Studio
            </h1>
            {games && (
              <p className="mt-3 text-xs font-medium tracking-[0.3em] text-zinc-400 uppercase">
                {games.length} {games.length === 1 ? "world" : "worlds"}
              </p>
            )}
          </div>
          <Button
            variant="primary"
            className="sm:px-3.5 sm:py-1.5 lg:px-4 lg:py-2 lg:text-base"
            onClick={() => setCreating(true)}
          >
            Generate a world
          </Button>
        </header>
        {error && <p className="mt-6 text-sm text-red-300">{error}</p>}
        <ul className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
          {games?.map((g) => {
            const planned = g.planned.length - g.scenes.length;
            return (
              <li key={g.id}>
                <Link
                  href={`/worlds/${g.id}`}
                  className="group relative flex aspect-[4/5] flex-col justify-end overflow-hidden rounded-2xl bg-zinc-900 shadow-2xl shadow-black/50 ring-1 ring-white/10"
                >
                  {g.thumbnail && (
                    <img
                      src={g.thumbnail}
                      alt=""
                      className="absolute inset-0 size-full object-cover transition duration-700 group-hover:scale-105"
                    />
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-black via-black/60 to-black/0" />
                  <div className="relative p-6">
                    <h2 className="font-serif text-3xl font-semibold leading-tight text-white">
                      {g.title}
                    </h2>
                    {g.intro && (
                      <p className="mt-2 line-clamp-3 text-sm leading-relaxed text-zinc-300">
                        {g.intro}
                      </p>
                    )}
                    <div className="mt-5 flex items-center justify-between gap-4">
                      <span className="text-xs text-zinc-400">
                        {g.id} · {g.scenes.length} scene{g.scenes.length === 1 ? "" : "s"}
                        {planned > 0 && ` · ${planned} planned`}
                      </span>
                      <span className="inline-flex shrink-0 items-center gap-2 rounded-full bg-white px-4 py-2 text-sm font-semibold text-zinc-950 transition-colors group-hover:bg-zinc-200">
                        Open <span aria-hidden>→</span>
                      </span>
                    </div>
                  </div>
                </Link>
              </li>
            );
          })}
        </ul>
      </main>
      <Dialog open={creating} onClose={() => setCreating(false)} wide>
        {creating && (
          <NewGame taken={games?.map((g) => g.id) ?? []} onStarted={() => setCreating(false)} />
        )}
      </Dialog>
    </div>
  );
}

const NewGame = ({ taken, onStarted }: { taken: string[]; onStarted(): void }) => {
  const { start } = useJobs();
  const [id, setId] = useState("");
  const [brief, setBrief] = useState("");
  const [model, setModel] = useState(MODELS[0] ?? "");
  const [art, setArt] = useState<string>(DEFAULT_ART_ID);
  // How many scenes the game's plan has, the first one included.
  const [scenes, setScenes] = useState(5);
  const [error, setError] = useState<string>();
  const badCount = !Number.isInteger(scenes) || scenes < 2 || scenes > 12;
  const invalid = !ID.test(id) ? "kebab-case: a-z, 0-9, dashes" : taken.includes(id) ? "taken" : "";
  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={async (e) => {
        e.preventDefault();
        try {
          await start({
            command: "generate-world",
            game: id,
            brief,
            model,
            artDirection: art,
            sceneCount: scenes,
          });
          onStarted();
        } catch (err) {
          setError((err as Error).message);
        }
      }}
    >
      <ol className="flex list-decimal flex-col gap-1 pl-5 text-sm text-zinc-400">
        <li>
          Claude writes the world and its first scene, where the game starts; you validate it.
        </li>
        <li>The first scene is painted; you validate it, have it painted again, or change it.</li>
        <li>
          The studio proposes to draw the game&apos;s map from it: the other scenes become places on
          it, as many as asked in all; you validate it.
        </li>
        <li>
          From the game&apos;s page, each next scene is painted from the map, where the player can
          go from those painted. Then link its exits and paint its nights.
        </li>
      </ol>
      <div className="grid grid-cols-[1fr_14rem_7rem] gap-3">
        <Field label="Game id" hint={id && invalid}>
          {(fid) => (
            <input
              id={fid}
              value={id}
              onChange={(e) => setId(e.target.value)}
              placeholder="tristram6"
            />
          )}
        </Field>
        <Field label="Model">
          {(fid) => (
            <select id={fid} value={model} onChange={(e) => setModel(e.target.value)}>
              {MODELS.map((m) => (
                <option key={m}>{m}</option>
              ))}
            </select>
          )}
        </Field>
        <Field label="Scenes" hint={badCount ? "2 to 12" : "the first included"}>
          {(fid) => (
            <input
              id={fid}
              type="number"
              min={2}
              max={12}
              step={1}
              value={Number.isNaN(scenes) ? "" : scenes}
              onChange={(e) => setScenes(e.target.valueAsNumber)}
            />
          )}
        </Field>
      </div>
      <Field
        label="Brief"
        hint="Say what the world is, and where it starts: the first scene, its orientation, what the player sees there. The map and the other scenes come after it."
      >
        {(fid) => <TextArea id={fid} value={brief} onChange={setBrief} rows={6} />}
      </Field>
      <ArtField value={art} onChange={setArt} />
      {error && <p className="text-sm text-red-300">{error}</p>}
      <div>
        <Button
          type="submit"
          variant="primary"
          disabled={invalid !== "" || brief.trim() === "" || art.trim() === "" || badCount}
        >
          Write the world and its first scene
        </Button>
      </div>
    </form>
  );
};
