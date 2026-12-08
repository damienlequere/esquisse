"use client";

import type { Effect } from "@esquisse/engine";
import { useState } from "react";
import { Button, Field, FoldedSection, Section, TextArea } from "../ui.tsx";

// A custom animation, asked for in words: Claude writes it from the painting
// (pnpm animate-scene, in its console, see animate-scene.ts in
// packages/generator), in a minute or less. It is added to
// the scene as it is edited, on trial: ▶ Play scene shows it at once; it is
// kept, changed or discarded.

// What is asked, in + Animation's dialog.
export const AskAnimation = ({
  writing,
  error,
  onAsk,
}: {
  writing: boolean;
  error?: string;
  onAsk(request: string): void;
}) => {
  const [request, setRequest] = useState("");
  return (
    <form
      className="flex flex-col gap-2 border-t border-zinc-800 pt-3"
      onSubmit={(e) => {
        e.preventDefault();
        if (request.trim() !== "") onAsk(request.trim());
      }}
    >
      <Field
        label="Or ask for an animation of this scene"
        hint="Claude looks at the painting and writes it, in its console; you see it played before keeping it."
      >
        {(id) => (
          <TextArea
            id={id}
            value={request}
            onChange={setRequest}
            rows={3}
            placeholder="The lantern on the left sways gently in the wind; mist drifts slowly across the bottom…"
            readOnly={writing}
          />
        )}
      </Field>
      {error && <p className="text-xs text-red-300">{error}</p>}
      <div>
        <Button type="submit" variant="primary" disabled={writing || request.trim() === ""}>
          {writing ? "Writing… (see its console)" : "Write it"}
        </Button>
      </div>
    </form>
  );
};

export const CustomEffectForm = ({
  effect,
  trying,
  writing,
  error,
  playing,
  onPlay,
  onKeep,
  onDiscard,
  onAskChange,
}: {
  effect: Effect;
  // Written, not kept yet.
  trying: boolean;
  writing: boolean;
  error?: string;
  // Whether the scene plays in its window.
  playing: boolean;
  onPlay(): void;
  onKeep(): void;
  onDiscard(): void;
  onAskChange(change: string): void;
}) => {
  const [change, setChange] = useState("");
  const requests = effect.request ?? [];
  return (
    <Section title={`${effect.label ?? "Custom animation"} · ${effect.id}`}>
      <div className="flex flex-col gap-3">
        {effect.what && <p className="text-xs text-zinc-300">{effect.what}</p>}
        {trying && (
          <div className="flex flex-col gap-2 rounded-md border border-primary-700 bg-primary-500/10 p-3">
            <p className="text-xs text-primary-100">
              On trial: {playing ? "it plays in the scene's window." : "play the scene to see it."}{" "}
              Keep it, ask for a change, or discard it.
            </p>
            <div className="flex gap-2">
              {!playing && (
                <Button className="text-xs" onClick={onPlay}>
                  ▶ Play scene
                </Button>
              )}
              <Button variant="primary" className="text-xs" onClick={onKeep} disabled={writing}>
                Keep it
              </Button>
              <Button variant="danger" className="text-xs" onClick={onDiscard} disabled={writing}>
                Discard
              </Button>
            </div>
          </div>
        )}
        {requests.length > 0 && (
          <Field label="Asked for">
            {() => (
              <ol className="flex list-decimal flex-col gap-1 pl-4 text-xs text-zinc-300">
                {requests.map((r, i) => (
                  <li key={i}>{r}</li>
                ))}
              </ol>
            )}
          </Field>
        )}
        <form
          className="flex flex-col gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (change.trim() === "") return;
            onAskChange(change.trim());
            setChange("");
          }}
        >
          <Field label="Ask for a change" hint="Written again from it as it is, then on trial.">
            {(id) => (
              <TextArea
                id={id}
                value={change}
                onChange={setChange}
                placeholder="Slower, and only the top of the tree…"
                readOnly={writing}
              />
            )}
          </Field>
          {error && <p className="text-xs text-red-300">{error}</p>}
          <div>
            <Button type="submit" className="text-xs" disabled={writing || change.trim() === ""}>
              {writing ? "Writing… (see its console)" : "Write it again"}
            </Button>
          </div>
        </form>
        {effect.shader && (
          <FoldedSection title="Its shader (SkSL)">
            <pre className="max-h-96 overflow-auto rounded bg-zinc-950 p-2 text-[11px] leading-snug text-zinc-400">
              {effect.shader}
            </pre>
          </FoldedSection>
        )}
        <p className="text-xs text-zinc-500">
          It plays by day and at night, over the whole image; saving the scene keeps it.
        </p>
      </div>
    </Section>
  );
};
