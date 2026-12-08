// What the studio's server sends its pages: the games as they are on disk.

import type { Game, GameData, SceneData } from "@esquisse/engine";

// A scene's images, by URL (see media in lib/server/content.ts), as
// content/worlds/images.ts lists them for the apps.
export type StudioImages = {
  background: string;
  night?: string;
  characters: Record<string, string>;
  effects: Record<string, string[]>;
};

export type StudioScene = {
  id: string;
  data: SceneData;
  images: StudioImages;
  // The files the apps need to list it, not there yet: none, it is listed.
  missing: string[];
};

export type StudioGame = {
  id: string;
  game: Game;
  scenes: Record<string, StudioScene>;
  // Its map (carte.webp), if it has one.
  map?: string;
  // Its travel map (carte-voyage.webp), the one the game shows, if it has one.
  travelMap?: string;
};

// What the studio sends its preview (see components/Preview.tsx): the game as
// it is being edited, not saved yet, and what to play: one scene alone, or the
// game from its start. restart changes to play it again from the beginning.
export type PreviewMessage = {
  type: "esquisse:preview";
  id: string;
  game: GameData;
  images: Record<string, StudioImages>;
  scene?: string;
  restart: number;
};

export type StudioSummary = {
  id: string;
  title: string;
  start: string;
  scenes: string[];
  // The scenes of its plan, if generate-world made it.
  planned: string[];
  thumbnail?: string;
  // The start of its first scene's intro, under its title on its card.
  intro?: string;
};

// ── The generator's commands, run by the studio (see lib/server/jobs.ts) ─────

export type Command =
  | "generate-world"
  | "generate-scene"
  | "generate-map"
  | "generate-travel-map"
  | "link-world"
  | "generate-night"
  | "remove-scene"
  | "remove-world"
  | "animate-scene";

export type JobEvent = { seq: number } & (
  | { type: "log"; text: string; error?: boolean }
  | { type: "choose"; question: string; choices: Record<string, string> }
  | { type: "ask"; question: string }
  | { type: "answer"; text: string }
  | { type: "render"; url: string }
  // What the command gives the page that started it (animate-scene: the
  // animation written).
  | { type: "result"; value: unknown }
  | { type: "end"; status: JobStatus; code: number | null }
);

export type JobStatus = "running" | "done" | "failed" | "cancelled";

export type JobSummary = {
  id: string;
  command: Command;
  args: string[];
  game: string;
  scene?: string;
  status: JobStatus;
  // What it waits for, if it asks something.
  waiting: boolean;
  started: number;
};

// What the studio asks the server to run (see argsOf in lib/server/jobs.ts).
export type JobRequest = {
  command: Command;
  game: string;
  scene?: string;
  scenes?: string[];
  orientation?: string;
  brief?: string;
  model?: string;
  // The images' direction (--art), when not the default one.
  artDirection?: string;
  // generate-world: how many scenes the game's plan has, the first one
  // included (--scenes).
  sceneCount?: number;
  // animate-scene: what was asked first, then each change; the animation as
  // it is, when a change is asked for.
  requests?: string[];
  current?: { label: string; what: string; shader: string };
};

// What a scene was painted over, from its game's layout (see the view route):
// the layout seen from its viewpoint, as a data URL, none for an inside; what
// is seen in it, the largest first, and where; and what Claude was told of it.
export type StudioView = {
  image?: string;
  inside?: string;
  seen: {
    kind: "landmark" | "building" | "road" | "water";
    id: string;
    name: string;
    where: string;
  }[];
  words: string;
};
