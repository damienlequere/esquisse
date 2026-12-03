"use client";

// What a scene was painted over: its game's layout seen from its viewpoint, in
// grey volumes (see greybox.ts's viewOf), over its painting, as much as the
// slider says, to see what the painting kept of it; then what is seen in it
// and where, and what Claude was told of it. Asked of the server once opened.

import { useEffect, useState } from "react";
import { api } from "../../lib/client/api.ts";
import type { StudioView } from "../../lib/types.ts";

export const PlannedView = ({
  game,
  scene,
  painting,
  orientation,
}: {
  game: string;
  scene: string;
  // The painting's URL.
  painting: string;
  orientation: string;
}) => {
  const [open, setOpen] = useState(false);
  const [view, setView] = useState<StudioView>();
  const [error, setError] = useState<string>();
  const [grey, setGrey] = useState(50);

  useEffect(() => {
    if (!open || view !== undefined) return;
    let cancelled = false;
    api<StudioView>(`/api/worlds/${game}/scenes/${scene}/view`)
      .then((v) => !cancelled && setView(v))
      .catch((e: Error) => !cancelled && setError(e.message));
    return () => {
      cancelled = true;
    };
  }, [open, view, game, scene]);

  return (
    <details
      className="border-b border-zinc-800 px-4 py-3"
      onToggle={(e) => setOpen(e.currentTarget.open)}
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
            {view.image ? (
              <>
                <div
                  className={
                    orientation === "portrait"
                      ? "relative mx-auto aspect-[9/16] w-2/3 overflow-hidden rounded border border-zinc-800"
                      : "relative aspect-video w-full overflow-hidden rounded border border-zinc-800"
                  }
                >
                  <img src={painting} alt="" className="absolute inset-0 size-full object-cover" />
                  <img
                    src={view.image}
                    alt="The layout from this scene's viewpoint, in grey volumes"
                    className="absolute inset-0 size-full object-cover"
                    style={{ opacity: grey / 100 }}
                  />
                </div>
                <label className="flex items-center gap-2 text-xs text-zinc-400">
                  Painting
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={grey}
                    onChange={(e) => setGrey(Number(e.target.value))}
                    className="flex-1 accent-zinc-300"
                  />
                  Layout
                </label>
              </>
            ) : (
              <p className="text-xs text-zinc-500">
                The inside of « {view.inside} »: the layout only says where it stands, not what is
                in it.
              </p>
            )}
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
};
