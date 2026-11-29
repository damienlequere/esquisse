import { type GameId, games } from "@esquisse/content";
import { type GameImages, gameImages } from "@esquisse/content/worlds/images.ts";
import { APP_NAME, type GameData, gameSummary, TAGLINE } from "@esquisse/engine";
import type { StaticImageData } from "next/image";
import Link from "next/link";

const IMAGES: Record<string, GameImages<StaticImageData>> = gameImages;

// The games, each one to play from its first scene: a card with its first
// scene's background as its cover, its title, the start of its intro.
export default function Home() {
  const ids = Object.keys(games) as GameId[];
  const cover = (id: GameId) => IMAGES[id]?.scenes[games[id].game.start]?.background.src;
  const backdrop = ids[0] && cover(ids[0]);
  return (
    <div className="relative min-h-dvh overflow-hidden bg-stone-950 text-stone-100">
      {backdrop && (
        <div
          aria-hidden
          className="pointer-events-none absolute inset-x-0 -top-16 h-[36rem] bg-cover bg-center opacity-40 blur-2xl saturate-50"
          style={{ backgroundImage: `url(${backdrop})` }}
        />
      )}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-0 h-[40rem] bg-gradient-to-b from-stone-950/30 via-stone-950/80 to-stone-950"
      />
      <main className="relative mx-auto max-w-5xl px-5 pt-20 pb-24 sm:px-8 sm:pt-28">
        <header className="max-w-xl">
          <p className="text-xs font-medium tracking-[0.3em] text-stone-400 uppercase">
            {ids.length} {ids.length === 1 ? "game" : "games"}
          </p>
          <h1 className="mt-3 font-serif text-5xl font-semibold tracking-tight sm:text-6xl">
            {APP_NAME}
          </h1>
          {/* <p className="mt-4 text-lg text-stone-300">{TAGLINE}</p> */}
        </header>
        <ul className="mt-14 grid gap-6 sm:grid-cols-2">
          {ids.map((id) => {
            const { game, scenes }: GameData = games[id];
            const src = cover(id);
            const intro = scenes[game.start]?.scene.intro;
            return (
              <li key={id}>
                <Link
                  href={`/game/${id}`}
                  className="group relative flex aspect-[4/5] flex-col justify-end overflow-hidden rounded-2xl bg-stone-900 shadow-2xl shadow-black/50 ring-1 ring-white/10 transition duration-300 hover:-translate-y-1 hover:ring-white/25 focus-visible:-translate-y-1"
                >
                  {src && (
                    <img
                      src={src}
                      alt=""
                      className="absolute inset-0 size-full object-cover transition duration-700 group-hover:scale-105"
                    />
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-black via-black/60 to-black/0" />
                  <div className="relative p-6">
                    <h2 className="font-serif text-3xl font-semibold leading-tight">
                      {game.title}
                    </h2>
                    {intro && (
                      <p className="mt-2 line-clamp-3 text-sm leading-relaxed text-stone-300">
                        {intro}
                      </p>
                    )}
                    <div className="mt-5 flex items-center justify-between gap-4">
                      <span className="text-xs text-stone-400">{gameSummary(games[id])}</span>
                      <span className="inline-flex shrink-0 items-center gap-2 rounded-full bg-white px-4 py-2 text-sm font-semibold text-stone-950 transition group-hover:gap-3">
                        Play <span aria-hidden>→</span>
                      </span>
                    </div>
                  </div>
                </Link>
              </li>
            );
          })}
        </ul>
      </main>
    </div>
  );
}
