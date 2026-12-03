"use client";

// What a scene was painted over: its game's layout seen from its viewpoint, in
// grey volumes (see greybox.ts's viewOf), drawn over the painting on the
// canvas (the Layout guide); here, in the Scene tab, what is seen in it and
// where, and what Claude was told of it. Asked of the server once, when either
// is first wanted.

import { useEffect, useState } from "react";
import { api } from "../../lib/client/api.ts";
import type { StudioView } from "../../lib/types.ts";

export const useSceneView = (game: string, scene: string, wanted: boolean) => {
  const [view, setView] = useState<StudioView>();
  const [error, setError] = useState<string>();
  useEffect(() => {
    if (!wanted || view !== undefined || error !== undefined) return;
    let cancelled = false;
    api<StudioView>(`/api/worlds/${game}/scenes/${scene}/view`)
      .then((v) => !cancelled && setView(v))
      .catch((e: Error) => !cancelled && setError(e.message));
    return () => {
      cancelled = true;
    };
  }, [wanted, view, error, game, scene]);
  return { view, error };
};

export const PlannedView = ({
  view,
  error,
  onOpen,
}: {
  view?: StudioView;
  error?: string;
  onOpen(): void;
}) => (
  <details
    className="border-b border-zinc-800 px-4 py-3"
    onToggle={(e) => e.currentTarget.open && onOpen()}
  >
    <summary className="cursor-pointer text-xs font-semibold tracking-wide text-zinc-500 uppercase select-none hover:text-zinc-300">
      Painted over (the layout from here)
    </summary>
    <div className="mt-2 flex flex-col gap-3">
      {error ? (
        <p className="text-xs text-red-300">{error}</p>
      ) : view === undefined ? (
        <p className="text-xs text-zinc-500">Drawing the layout from here…</p>
      ) : (
        <>
          <p className="text-xs text-zinc-500">
            {view.image
              ? "Shown over the painting with the Layout guide (L), above the canvas."
              : `The inside of « ${view.inside} »: the layout only says where it stands, not what is in it.`}
          </p>
          {view.seen.length > 0 && (
            <ul className="flex flex-col gap-1 text-xs text-zinc-400">
              {view.seen.map((s) => (
                <li key={`${s.kind}-${s.id}`}>
                  <span className="text-zinc-100">{s.name}</span>{" "}
                  <span className="text-zinc-500">({s.kind})</span> — {s.where}
                </li>
              ))}
            </ul>
          )}
          <details>
            <summary className="cursor-pointer text-xs text-zinc-500 select-none hover:text-zinc-300">
              What Claude was told of this view
            </summary>
            <p className="mt-1 text-xs leading-relaxed whitespace-pre-wrap text-zinc-400">
              {view.words}
            </p>
          </details>
        </>
      )}
    </div>
  </details>
);
