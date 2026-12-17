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
// They fade in as they start, so the lights do not jump. Nothing moves for whom
// asks for less motion. Not on the web build of this app: Skia would need
// CanvasKit loaded there first.
//
// Where the scene has its night, each animation is drawn from the day's image
// and from the night's: when night falls, or the day breaks, the one fades into
// the other as the night's image does over the day's (NightImage in
// Scene.tsx), their time going on, so that nothing jumps. Those only the day
// has (see nightEffects) fade out with it. Both are drawn only while it fades.

// The fade in, in milliseconds.
const FADE = 1500;

type Size = { width: number; height: number };

export const Effects = ({
  effects,
  background,
  night,
  nightShown,
  files,
  size,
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
}) => {
  const reduced = useReducedMotion();
  const image = useImage(background as DataSourceParam);
  const nightImage = useImage((night ?? null) as DataSourceParam);
  const clock = useClock();
  const fade = useDerivedValue(() => Math.min(1, clock.value / FADE));
  const shown = nightShown && night !== undefined;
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
      <Group opacity={fade}>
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
                    clock={clock}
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
                    clock={clock}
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
  clock,
}: {
  effect: Effect;
  image: SkImage;
  files: ImageSourcePropType[];
  size: Size;
  // The scene's, the same for the day's and the night's, so that they move
  // together.
  clock: SharedValue<number>;
}) => {
  const source = useMemo(() => {
    const sksl = effectShader(effect);
    return sksl === undefined ? null : Skia.RuntimeEffect.Make(sksl);
  }, [effect]);
  const first = useImage(files[0] as DataSourceParam);
  const second = useImage(files[1] as DataSourceParam);
  const own = [first, second].slice(0, files.length);
  const { width, height } = size;
  const uniforms = useDerivedValue(() => ({ size: [width, height], time: clock.value / 1000 }));
  if (source === null || own.some((i) => i === null)) return null;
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
