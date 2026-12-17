import { type Effect, effectShader, NIGHT_FADE, nightEffects } from "@esquisse/engine";
import {
  Canvas,
  type DataSourceParam,
  Fill,
  Group,
  ImageShader,
  Shader,
  type SkImage,
  Skia,
  useClock,
  useImage,
} from "@shopify/react-native-skia";
import { useEffect, useMemo, useRef, useState } from "react";
import type { ImageSourcePropType } from "react-native";
import {
  type SharedValue,
  useDerivedValue,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";

// The background's animations (see effects.ts in packages/engine), drawn by
// React Native Skia over the background, the same shaders as the web site's
// (apps/web/components/Effects.tsx): only what moves, transparent elsewhere.
// The scene waits for them (onReady), under its veil (see Scene.tsx): their
// images loaded and their shaders drawn for a few frames, they start at their
// time 0, so that nothing starts with a jolt. Nothing moves for whom asks for
// less motion. Not on the web build of this app: Skia would need CanvasKit
// loaded there first.
//
// Where the scene has its night, each animation is drawn from the day's image
// and from the night's: when night falls, or the day breaks, the one fades into
// the other as the night's image does over the day's (NightImage in
// Scene.tsx), their time going on, so that nothing jumps. Those only the day
// has (see nightEffects) fade out with it. Both are drawn only while it fades.

// The frames they are drawn for, compiling their shaders, before the scene
// shows.
const WARM_FRAMES = 3;

type Size = { width: number; height: number };

export const Effects = ({
  effects,
  background,
  night,
  nightShown,
  files,
  size,
  onReady,
}: {
  effects: Effect[];
  background: ImageSourcePropType;
  // The scene's night, if it has one.
  night?: ImageSourcePropType;
  // Whether night has fallen.
  nightShown: boolean;
  // Each effect's own images, by its id (see effectFiles).
  files: Record<string, ImageSourcePropType[]>;
  size: Size;
  // Called once they are ready to move, or will not: from then, the scene shows.
  onReady(): void;
}) => {
  const reduced = useReducedMotion();
  const image = useImage(background as DataSourceParam);
  const nightImage = useImage((night ?? null) as DataSourceParam);
  const clock = useClock();
  const shown = nightShown && night !== undefined;
  // Their time, in milliseconds: from when they are ready, 0 until then.
  const start = useSharedValue(-1);
  const time = useDerivedValue(() => (start.value < 0 ? 0 : clock.value - start.value));
  // The layers whose images have come; ready once all those drawn have (not
  // the day's alone by night), and the background's and the night's, then
  // drawn WARM_FRAMES frames.
  const [loaded, setLoaded] = useState<ReadonlySet<string>>(new Set());
  const onLoaded = useMemo(
    () => (id: string) => setLoaded((had) => (had.has(id) ? had : new Set([...had, id]))),
    [],
  );
  const ready = useRef(onReady);
  ready.current = onReady;
  const started = useRef(false);
  const allLoaded =
    image !== null &&
    (night === undefined || nightImage !== null) &&
    effects.every((e) => loaded.has(e.id) || (shown && !nightEffects([e]).length));
  useEffect(() => {
    if (started.current) return;
    if (reduced) {
      started.current = true;
      ready.current();
      return;
    }
    if (!allLoaded) return;
    let frame = 0;
    let left = WARM_FRAMES;
    const warm = () => {
      if (--left > 0) {
        frame = requestAnimationFrame(warm);
        return;
      }
      started.current = true;
      start.value = clock.value;
      ready.current();
    };
    frame = requestAnimationFrame(warm);
    return () => cancelAnimationFrame(frame);
  }, [reduced, allLoaded, start, clock]);
  // How far night has come, from 0 to 1, as the night's image (NightImage).
  const byNight = useSharedValue(shown ? 1 : 0);
  const byDay = useDerivedValue(() => 1 - byNight.value);
  // Whether it is fading, from night falling or the day breaking until
  // NIGHT_FADE later: both are drawn meanwhile, only the one shown otherwise.
  const [fading, setFading] = useState(false);
  const before = useRef(shown);
  useEffect(() => {
    if (before.current === shown) return;
    before.current = shown;
    byNight.value = withTiming(shown ? 1 : 0, { duration: NIGHT_FADE });
    setFading(true);
    const done = setTimeout(() => setFading(false), NIGHT_FADE + 100);
    return () => clearTimeout(done);
  }, [shown, byNight]);
  const atNight = useMemo(() => new Set(nightEffects(effects)), [effects]);
  if (reduced || image === null) return null;
  return (
    <Canvas style={{ position: "absolute", ...size }} pointerEvents="none">
      <Group>
        {effects.map((e) => {
          const hasNight = nightImage !== null && atNight.has(e);
          const day = !shown || fading;
          const dark = hasNight && (shown || fading);
          return (
            // Both: the day's under, the night's added to it, apart from the
            // other layers: (1 - n) of the one and n of the other.
            <Group key={e.id} layer={day && dark}>
              {day && (
                <Group opacity={byDay}>
                  <Layer
                    effect={e}
                    image={image}
                    files={files[e.id] ?? []}
                    size={size}
                    time={time}
                    onLoaded={onLoaded}
                  />
                </Group>
              )}
              {dark && nightImage && (
                <Group opacity={byNight} blendMode={day ? "plus" : "srcOver"}>
                  <Layer
                    effect={e}
                    image={nightImage}
                    files={files[e.id] ?? []}
                    size={size}
                    time={time}
                    onLoaded={onLoaded}
                  />
                </Group>
              )}
            </Group>
          );
        })}
      </Group>
    </Canvas>
  );
};

// An effect has up to two images of its own (see effectFiles): both are
// asked for, maybe for none.
const Layer = ({
  effect,
  image,
  files,
  size,
  time,
  onLoaded,
}: {
  effect: Effect;
  image: SkImage;
  files: ImageSourcePropType[];
  size: Size;
  // The scene's, the same for the day's and the night's, so that they move
  // together.
  time: SharedValue<number>;
  onLoaded(id: string): void;
}) => {
  const source = useMemo(() => {
    const sksl = effectShader(effect);
    return sksl === undefined ? null : Skia.RuntimeEffect.Make(sksl);
  }, [effect]);
  const first = useImage(files[0] as DataSourceParam);
  const second = useImage(files[1] as DataSourceParam);
  const own = [first, second].slice(0, files.length);
  const { width, height } = size;
  const uniforms = useDerivedValue(() => ({ size: [width, height], time: time.value / 1000 }));
  const missing = source !== null && own.some((i) => i === null);
  // A layer that cannot be drawn waits for nothing.
  useEffect(() => {
    if (!missing) onLoaded(effect.id);
  }, [missing, onLoaded, effect.id]);
  if (source === null || missing) return null;
  const rect = { x: 0, y: 0, width, height };
  return (
    <Fill>
      <Shader source={source} uniforms={uniforms}>
        {[image, ...own].map((i, k) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: the images' order is the shader's
          <ImageShader key={k} image={i} fit="fill" rect={rect} />
        ))}
      </Shader>
    </Fill>
  );
};
