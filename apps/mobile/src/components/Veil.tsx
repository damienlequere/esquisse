import {
  Canvas,
  ColorMatrix,
  type DataSourceParam,
  Blur as SkBlur,
  Image as SkImage,
  useImage,
} from "@shopify/react-native-skia";
import { Image, type ImageSourcePropType, Platform, View } from "react-native";

// Over the scene while it loads (see Scene.tsx): its background blurred,
// darkened and greyed, as the web site's around its frame and in its own veil
// (#stage::before in apps/web/app/globals.css, .veil in Scene.module.css:
// blur(12px) brightness(0.55) saturate(0.4)), covering the screen. Drawn by
// Skia; on the web build of this app, where Skia is not loaded, by the image's
// own blur, darkened.

// The web's: the blur's radius, how bright and how saturated it stays.
const BLUR = 12;
const BRIGHTNESS = 0.55;
const SATURATION = 0.4;

// CSS's saturate(s) then brightness(b), as a colour matrix.
const veilMatrix = (s: number, b: number) => {
  const r = 0.213;
  const g = 0.715;
  const bl = 0.072;
  // biome-ignore format: a matrix, row by row
  return [
    b * (r + (1 - r) * s), b * (g - g * s), b * (bl - bl * s), 0, 0,
    b * (r - r * s), b * (g + (1 - g) * s), b * (bl - bl * s), 0, 0,
    b * (r - r * s), b * (g - g * s), b * (bl + (1 - bl) * s), 0, 0,
    0, 0, 0, 1, 0,
  ];
};
const MATRIX = veilMatrix(SATURATION, BRIGHTNESS);

export const Veil = ({
  source,
  size,
}: {
  source: ImageSourcePropType;
  size: { width: number; height: number };
}) => (
  <View className="absolute inset-0 bg-stone-950">
    {Platform.OS === "web" ? (
      <>
        <Image source={source} blurRadius={BLUR} resizeMode="cover" style={size} />
        <View
          className="absolute inset-0"
          style={{ backgroundColor: `rgba(0,0,0,${1 - BRIGHTNESS})` }}
        />
      </>
    ) : (
      <Blurred source={source} size={size} />
    )}
  </View>
);

const Blurred = ({
  source,
  size,
}: {
  source: ImageSourcePropType;
  size: { width: number; height: number };
}) => {
  const image = useImage(source as DataSourceParam);
  if (image === null) return null;
  return (
    <Canvas style={size} pointerEvents="none">
      <SkImage image={image} x={0} y={0} width={size.width} height={size.height} fit="cover">
        {/* Clamped: its edges do not fade. */}
        <SkBlur blur={BLUR} mode="clamp" />
        <ColorMatrix matrix={MATRIX} />
      </SkImage>
    </Canvas>
  );
};
