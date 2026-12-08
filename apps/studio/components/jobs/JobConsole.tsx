"use client";

// A job's console, in a window of its own on the right of the screen
// (openConsole, app/(console)/jobs/[id]): what the command prints, its renders,
// and its questions, as buttons (its choices) or a text field; Stop while it
// runs.

import { useEffect, useRef, useState } from "react";
import { api, send } from "../../lib/client/api.ts";
import type { JobEvent, JobSummary } from "../../lib/types.ts";
import { Button, TextArea } from "../ui.tsx";
import { jobLabel } from "./Jobs.tsx";

// The console's window: 44rem wide, the screen's height, on its right.
const WIDTH = 704;
const consoles = new Map<string, Window>();

// Opens a console's window, blank until its job is known (see Jobs' start: it
// is opened at the click, before the server answers, for the browser to allow
// it), or brings it to the front.
export const openConsole = (id?: string): Window | null => {
  const opened = id !== undefined ? consoles.get(id) : undefined;
  if (opened !== undefined && !opened.closed) {
    opened.focus();
    return opened;
  }
  const { availWidth, availHeight } = window.screen;
  const left =
    ((window.screen as Screen & { availLeft?: number }).availLeft ?? 0) + availWidth - WIDTH;
  const w = window.open(
    id !== undefined ? `/jobs/${id}` : "",
    "_blank",
    `popup,width=${WIDTH},height=${availHeight},left=${left},top=0`,
  );
  if (w !== null && id !== undefined) consoles.set(id, w);
  return w;
};

// Shows a job in a window opened blank for it.
export const showConsole = (w: Window, id: string) => {
  w.location.href = `/jobs/${id}`;
  consoles.set(id, w);
};

const useEvents = (id: string) => {
  const [events, setEvents] = useState<JobEvent[]>([]);
  useEffect(() => {
    setEvents([]);
    const source = new EventSource(`/api/jobs/${id}/events`);
    source.onmessage = (message) => {
      const event = JSON.parse(message.data) as JobEvent;
      setEvents((list) => (list.some((e) => e.seq === event.seq) ? list : [...list, event]));
      if (event.type === "end") source.close();
    };
    return () => source.close();
  }, [id]);
  return events;
};

// The job, as the server lists it: its command and its arguments.
const useJob = (id: string) => {
  const [job, setJob] = useState<JobSummary>();
  useEffect(() => {
    api<JobSummary[]>("/api/jobs")
      .then((list) => setJob(list.find((j) => j.id === id)))
      .catch(() => undefined);
  }, [id]);
  useEffect(() => {
    if (job !== undefined) document.title = jobLabel(job);
  }, [job]);
  return job;
};

export const JobConsole = ({ id }: { id: string }) => {
  const job = useJob(id);
  const events = useEvents(id);
  const bottom = useRef<HTMLDivElement>(null);
  const [error, setError] = useState<string>();
  const [text, setText] = useState("");
  const [zoom, setZoom] = useState<string>();

  // The question asked last, if nothing answered it since.
  const last = events.at(-1);
  const question = last?.type === "choose" || last?.type === "ask" ? last : undefined;
  const end = events.find((e) => e.type === "end");

  useEffect(() => {
    bottom.current?.scrollIntoView({ block: "end" });
  }, [events.length]);

  const answer = async (value: string) => {
    setError(undefined);
    try {
      await send(`/api/jobs/${id}`, "POST", { answer: value });
      setText("");
    } catch (e) {
      setError((e as Error).message);
    }
  };

  return (
    <div className="flex h-full flex-col bg-zinc-900">
      <header className="flex items-start gap-3 border-b border-zinc-800 px-4 py-2.5">
        <p className="flex-1 self-center break-all font-mono text-xs text-zinc-500">
          {job !== undefined &&
            `$ pnpm ${job.command} ${job.args.map((a) => (/\s/.test(a) ? JSON.stringify(a) : a)).join(" ")}`}
        </p>
        {!end && (job?.status === "running" || events.length > 0) && (
          <Button variant="danger" onClick={() => api(`/api/jobs/${id}`, { method: "DELETE" })}>
            Stop
          </Button>
        )}
      </header>
      <div className="flex-1 overflow-y-auto px-4 py-3 font-mono text-xs leading-relaxed">
        {events.map((event) => {
          switch (event.type) {
            case "log":
              return (
                <p
                  key={event.seq}
                  className={
                    event.error ? "whitespace-pre-wrap text-red-300" : "whitespace-pre-wrap"
                  }
                >
                  {event.text}
                </p>
              );
            case "render":
              return (
                <button
                  key={event.seq}
                  type="button"
                  onClick={() => setZoom(event.url)}
                  className="my-2 block w-full cursor-zoom-in"
                >
                  <img
                    src={event.url}
                    alt="Render"
                    className="mx-auto max-h-[60vh] rounded border border-zinc-700"
                  />
                </button>
              );
            case "choose":
            case "ask":
              return (
                <p key={event.seq} className="mt-2 font-sans text-sm font-semibold text-zinc-100">
                  {event.question.trim()}
                </p>
              );
            case "answer":
              return (
                <p key={event.seq} className="text-primary-300">
                  › {event.text}
                </p>
              );
            case "end":
              return (
                <p
                  key={event.seq}
                  className={
                    event.status === "done" ? "mt-2 text-emerald-400" : "mt-2 text-red-300"
                  }
                >
                  {event.status === "done"
                    ? "✓ Done"
                    : event.status === "cancelled"
                      ? "Stopped"
                      : `✗ Failed (exit ${event.code})`}
                </p>
              );
            default:
              return null;
          }
        })}
        <div ref={bottom} />
      </div>
      {question && !end && (
        <footer className="border-t border-zinc-800 px-4 py-3">
          {question.type === "choose" ? (
            <div className="flex flex-wrap gap-2">
              {Object.entries(question.choices).map(([key, label]) => (
                <Button
                  key={key}
                  variant={key === "v" || key === "o" ? "primary" : "default"}
                  onClick={() => answer(key)}
                >
                  {label}
                </Button>
              ))}
            </div>
          ) : (
            <form
              className="flex flex-col gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                if (text.trim() !== "") answer(text);
              }}
            >
              <TextArea value={text} onChange={setText} rows={3} placeholder="Your answer…" />
              <div>
                <Button type="submit" variant="primary" disabled={text.trim() === ""}>
                  Send
                </Button>
              </div>
            </form>
          )}
          {error && <p className="mt-2 text-xs text-red-300">{error}</p>}
        </footer>
      )}
      {zoom && (
        <button
          type="button"
          onClick={() => setZoom(undefined)}
          onKeyDown={(e) => e.key === "Escape" && setZoom(undefined)}
          className="fixed inset-0 z-50 flex cursor-zoom-out items-center justify-center bg-black/90 p-4"
        >
          <img src={zoom} alt="Render" className="max-h-full max-w-full" />
        </button>
      )}
    </div>
  );
};
