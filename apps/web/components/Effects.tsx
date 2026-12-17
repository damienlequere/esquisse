"use client";

import { type Effect, effectShader, NIGHT_FADE, nightEffects } from "@esquisse/engine";
import type { BlendMode, CanvasKit, Image as SkImage, Shader as SkShader } from "canvaskit-wasm";
import type { StaticImageData } from "next/image";
import { useEffect, useRef } from "react";
import styles from "./Scene.module.css";

// The background's animations (see effects.ts in packages/engine), drawn by
// CanvasKit, Skia in WebAssembly, in a canvas over the background: only what
// moves, transparent elsewhere. CanvasKit is about 3 MB: it is loaded once,
// after the page. The scene waits for them (onReady): their images decoded,
// their shaders compiled and drawn once out of sight, so that they start
// without a jolt; if they fail, or never come (see Scene.tsx), the background
// shows still. Nothing moves for whom asks for less motion.
//
// Where the scene has its night, each animation is drawn from the day's image
// and from the night's: when night falls, or the day breaks, the one fades into
// the other as the night's image does over the day's (Scene.module.css), its
// time going on, so that nothing jumps. Those only the day has (see
// nightEffects) fade out with it.

let canvasKit: Promise<CanvasKit> | undefined;
const loadCanvasKit = () => {
  canvasKit ??= import("canvaskit-wasm").then(({ default: init }) =>
    init({ locateFile: () => new URL("canvaskit-wasm/bin/canvaskit.wasm", import.meta.url).href }),
  );
  return canvasKit;
};

const loadImage = (src: string) =>
  new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.onerror = reject;
    image.src = src;
    // Decoded now, apart from the page, not when it is first drawn.
    image.onload = () =>
      image.decode().then(
        () => resolve(image),
        () => resolve(image),
      );
  });

// The longest a frame counts for the animations, in milliseconds: one that
// took longer (the page busy, or away) slows them for a moment instead of
// making them jump.
const MAX_STEP = 50;

// The canvas's pixels: the screen's, but never more than the image's.
const MAX_DPR = 2;

// How far night has come, from 0 to 1, when its fade has gone a part p of
// NIGHT_FADE: CSS's ease-in-out, cubic-bezier(0.42, 0, 0.58, 1), as the
// night's image fades.
const nightFade = (p: number) => {
  let t = p;
  for (let i = 0; i < 8; i++) {
    const x = 3 * (1 - t) * (1 - t) * t * 0.42 + 3 * (1 - t) * t * t * 0.58 + t * t * t;
    const slope = 3 * (1 - t) * (1 - t) * 0.42 + 6 * (1 - t) * t * 0.16 + 3 * t * t * 0.42;
    if (slope < 1e-6) break;
    t = Math.min(1, Math.max(0, t - (x - p) / slope));
  }
  return 3 * (1 - t) * t * t + t * t * t;
};

export const Effects = ({
  effects,
  background,
  night,
  nightShown,
  files,
  onReady,
}: {
  effects: Effect[];
  background: StaticImageData;
  // The scene's night, if it has one and shows it here.
  night?: StaticImageData;
  // Whether night has fallen.
  nightShown: boolean;
  // Each effect's own images, by its id (see effectFiles).
  files: Record<string, StaticImageData[]>;
  // Called once they are ready to move, or will not: from then, the scene shows.
  onReady(): void;
}) => {
  const canvas = useRef<HTMLCanvasElement>(null);
  const ready = useRef(onReady);
  ready.current = onReady;
  // Whether night has fallen, read each frame: it does not draw them again.
  const shown = useRef(nightShown && night !== undefined);
  useEffect(() => {
    shown.current = nightShown && night !== undefined;
  }, [nightShown, night]);

  useEffect(() => {
    const element = canvas.current;
    if (
      element === null ||
      effects.length === 0 ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      ready.current();
      return;
    }
    let stopped = false;
    const cleanups: (() => void)[] = [];

    (async () => {
      const [CK, image, nightImage, ...own] = await Promise.all([
        loadCanvasKit(),
        loadImage(background.src),
        night ? loadImage(night.src) : Promise.resolve(null),
        ...effects.map((e) => Promise.all((files[e.id] ?? []).map((f) => loadImage(f.src)))),
      ]);
      if (stopped) return;
      const sk = (i: HTMLImageElement) => CK.MakeImageFromCanvasImageSource(i);
      const skImage = sk(image);
      const skNight = nightImage ? sk(nightImage) : null;
      const atNight = new Set(nightEffects(effects));
      const layers = effects.flatMap((e, k) => {
        const shader = effectShader(e);
        const runtime = shader === undefined ? null : CK.RuntimeEffect.Make(shader);
        return runtime
          ? [{ runtime, images: (own[k] ?? []).map(sk), atNight: atNight.has(e) }]
          : [];
      });
      cleanups.push(() => {
        skImage.delete();
        skNight?.delete();
        for (const l of layers) {
          l.runtime.delete();
          for (const i of l.images) i.delete();
        }
      });

      // The shaders' images, fitted once to the background's own size: the
      // effects are drawn at that size, scaled to the canvas's.
      const W = image.naturalWidth;
      const H = image.naturalHeight;
      const fit = (i: SkImage) =>
        i.makeShaderOptions(
          CK.TileMode.Clamp,
          CK.TileMode.Clamp,
          CK.FilterMode.Linear,
          CK.MipmapMode.None,
          CK.Matrix.scaled(W / i.width(), H / i.height()),
        );
      // Each layer's, by day and by night: the background, then the effect's
      // own images; by night only for those the night has.
      const children = layers.map((l) => ({
        day: [skImage, ...l.images].map(fit),
        night: skNight && l.atNight ? [skNight, ...l.images].map(fit) : null,
      }));

      // One WebGL context for the scene's whole life: only its surface is made
      // again when the canvas's size changes. Without WebGL (turned off, or no
      // graphics card), drawn by the processor.
      const gl = CK.GetWebGLContext(element);
      const gpu = gl ? CK.MakeWebGLContext(gl) : null;
      let surface: ReturnType<CanvasKit["MakeSWCanvasSurface"]> = null;
      const resize = (w: number, h: number) => {
        element.width = w;
        element.height = h;
        surface?.delete();
        surface = gpu
          ? CK.MakeOnScreenGLSurface(gpu, w, h, CK.ColorSpace.SRGB)
          : CK.MakeSWCanvasSurface(element);
      };

      const paint = new CK.Paint();
      // The animations' time, in milliseconds: it goes on with the clock, but
      // never more than MAX_STEP a frame.
      let time = 0;
      let frame = 0;
      // How far the night's fade has gone, from 0 (day) to 1 (night): where it
      // is when they start, then it goes on towards night or day each frame.
      let fade = shown.current ? 1 : 0;
      let last = performance.now();
      // A layer drawn from the day's or the night's image, its opacity given.
      const drawLayer = (k: number, from: SkShader[], opacity: number, blend: BlendMode) => {
        const l = layers[k];
        if (l === undefined) return;
        const shader = l.runtime.makeShaderWithChildren([W, H, time / 1000], from);
        paint.setShader(shader);
        paint.setAlphaf(opacity);
        paint.setBlendMode(blend);
        surface?.getCanvas().drawRect(CK.LTRBRect(0, 0, W, H), paint);
        shader.delete();
      };
      // Each frame, the canvas takes its size on screen (the screen's pixels,
      // but never more than the image's) then is drawn at once: resizing the
      // window never shows it empty. While a capsule moves (see Capsule.tsx), it
      // keeps its size, stretched: a new surface each frame would make it stutter.
      // Warming, every layer is drawn both ways, by day and by night, so that
      // each shader is compiled and each image sent to the graphics card.
      const draw = (warming = false) => {
        if (!warming) frame = requestAnimationFrame(() => draw());
        const dpr = Math.min(window.devicePixelRatio, MAX_DPR);
        const kept = surface !== null && element.closest("[data-moving]") !== null;
        const w = kept
          ? element.width
          : Math.max(1, Math.min(Math.round(element.clientWidth * dpr), W));
        const h = kept
          ? element.height
          : Math.max(1, Math.min(Math.round(element.clientHeight * dpr), H));
        if (w !== element.width || h !== element.height || surface === null) resize(w, h);
        if (surface === null) return;
        const now = performance.now();
        const elapsed = Math.min(now - last, MAX_STEP);
        last = now;
        time += elapsed;
        const step = elapsed / NIGHT_FADE;
        fade = shown.current ? Math.min(1, fade + step) : Math.max(0, fade - step);
        const n = nightFade(fade);
        const canvas = surface.getCanvas();
        canvas.clear(CK.TRANSPARENT);
        canvas.save();
        canvas.scale(w / W, h / H);
        children.forEach(({ day, night }, k) => {
          const byNight = night ? n : 0;
          // Fading, both, the day's under and the night's added to it, apart
          // from the other layers: (1 - n) of the one and n of the other.
          if (warming) {
            drawLayer(k, day, 1, CK.BlendMode.SrcOver);
            if (night) drawLayer(k, night, 1, CK.BlendMode.Plus);
          } else if (byNight > 0 && byNight < 1 && night) {
            canvas.saveLayer();
            drawLayer(k, day, 1 - n, CK.BlendMode.SrcOver);
            drawLayer(k, night, byNight, CK.BlendMode.Plus);
            canvas.restore();
          } else if (byNight >= 1 && night) drawLayer(k, night, 1, CK.BlendMode.SrcOver);
          else if (n < 1) drawLayer(k, day, 1 - n, CK.BlendMode.SrcOver);
        });
        canvas.restore();
        surface.flush();
      };
      cleanups.push(() => {
        cancelAnimationFrame(frame);
        paint.delete();
        for (const c of children) for (const i of [...c.day, ...(c.night ?? [])]) i.delete();
        surface?.delete();
        gpu?.delete();
      });
      // Drawn once out of sight, then given two frames for the graphics card to
      // be done with it, before they start, at their time 0, and show.
      draw(true);
      await new Promise((resolve) => {
        frame = requestAnimationFrame(() => {
          frame = requestAnimationFrame(resolve);
        });
      });
      if (stopped) return;
      time = 0;
      last = performance.now();
      draw();
      element.dataset.ready = "";
      ready.current();
    })().catch((error: unknown) => {
      console.warn("Effects:", error);
      if (!stopped) ready.current();
    });

    return () => {
      stopped = true;
      for (const cleanup of cleanups.reverse()) cleanup();
    };
  }, [effects, background, night, files]);

  return <canvas ref={canvas} className={styles.effects} />;
};
