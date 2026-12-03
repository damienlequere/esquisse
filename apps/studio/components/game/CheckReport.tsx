"use client";

// The game checked as pnpm check-world checks it (checkGame in packages/engine),
// on what is being edited, saved or not.

import { checkGame, type Game, type Scene } from "@esquisse/engine";
import Link from "next/link";
import { useMemo } from "react";
import type { StudioGame } from "../../lib/types.ts";

export const useCheck = (
  studio: StudioGame | undefined,
  game: Game | undefined,
  scenes?: Record<string, Scene>,
) =>
  useMemo(() => {
    if (studio === undefined || game === undefined) return { errors: [], warnings: [] };
    const all =
      scenes ??
      Object.fromEntries(Object.entries(studio.scenes).map(([id, s]) => [id, s.data.scene]));
    const listed = new Set(
      Object.values(studio.scenes)
        .filter((s) => s.missing.length === 0)
        .map((s) => s.id),
    );
    return checkGame(game, all, listed, studio.items);
  }, [studio, game, scenes]);

export const CheckReport = ({ report }: { report: { errors: string[]; warnings: string[] } }) => {
  if (report.errors.length === 0 && report.warnings.length === 0)
    return <p className="text-sm text-emerald-400">✓ The game checks out.</p>;
  return (
    <ul className="flex flex-col gap-1.5 text-xs leading-snug">
      {report.errors.map((e) => (
        <li key={e} className="flex gap-1.5 text-red-300">
          <span>✗</span>
          <span>{e}</span>
        </li>
      ))}
      {report.warnings.map((w) => (
        <li key={w} className="flex gap-1.5 text-zinc-400">
          <span>⚠</span>
          <span>{w}</span>
        </li>
      ))}
    </ul>
  );
};

type Report = { errors: string[]; warnings: string[] };

// Whether a message of the check is about a scene: it starts with its id
// (« place-du-village: … ») or names it (« … « place-du-village » … »), as
// checkGame (packages/engine/src/worlds/check.ts) writes them.
const about = (message: string, scene: string) =>
  message.startsWith(`${scene}: `) || message.includes(`« ${scene} »`);

// A report split between one scene and the rest of its game.
export const splitReport = (report: Report, scene: string) => {
  const here = (m: string) => about(m, scene);
  return {
    scene: { errors: report.errors.filter(here), warnings: report.warnings.filter(here) },
    others:
      report.errors.filter((m) => !here(m)).length + report.warnings.filter((m) => !here(m)).length,
  };
};

// A scene's check as its tab's title says it: its errors, else its warnings,
// else ✓.
export const checkLabel = ({ errors, warnings }: Report) =>
  errors.length > 0 ? `(${errors.length} ✗)` : warnings.length > 0 ? `(${warnings.length} ⚠)` : "✓";

// In the scene editor: this scene's problems, then a line for the rest of the
// game's, checked in full on the game's page.
export const SceneCheckReport = ({
  report,
  game,
}: {
  report: ReturnType<typeof splitReport>;
  game: string;
}) => (
  <div className="flex flex-col gap-3">
    {report.scene.errors.length === 0 && report.scene.warnings.length === 0 ? (
      <p className="text-xs text-zinc-500">Nothing to fix in this scene.</p>
    ) : (
      <CheckReport report={report.scene} />
    )}
    {report.others > 0 && (
      <p className="text-xs text-zinc-500">
        {report.others} problem{report.others > 1 ? "s" : ""} in the game&apos;s other scenes:{" "}
        <Link href={`/worlds/${game}`} className="text-zinc-300 underline hover:text-white">
          see the game&apos;s check
        </Link>
        .
      </p>
    )}
  </div>
);
