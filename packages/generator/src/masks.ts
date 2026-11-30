// The masks of a scene's animations (see effects.ts in packages/engine), made
// from the zones its author draws in the studio, which writes them when the
// scene is saved: <id>.webp in the scene's folder, white where it moves, at the
// background's size.
//
//   firelight  the warm, bright pixels in its zones (a fire's light, already
//              painted), and around them a softer glow on the wall
//   glow       its zones, their edges softened: the shader finds the red in them
//   waterfall  in each zone, the water, paler than what is around it, faded out
//              at the zone's sides and bottom; its top is where it comes from

import { boxPoints, type ObjectBox } from "@esquisse/engine";
import sharp from "sharp";

// The kinds of animation drawn on zones; the others (rain, sky) are not.
export const ZONED_KINDS = ["firelight", "glow", "waterfall"] as const;
export type ZonedKind = (typeof ZONED_KINDS)[number];
export const isZoned = (kind: string): kind is ZonedKind =>
  (ZONED_KINDS as readonly string[]).includes(kind);

type Size = { width: number; height: number };

// The zones, white on black, at a size: one channel, a byte per pixel.
const zonesRaster = async (zones: ObjectBox[], { width, height }: Size, blur = 0) => {
  const shapes = zones
    .map(
      (z) =>
        `<polygon fill="#fff" points="${boxPoints(z)
          .map((p) => `${p.x * width},${p.y * height}`)
          .join(" ")}"/>`,
    )
    .join("");
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"><rect width="100%" height="100%" fill="#000"/>${shapes}</svg>`;
  const image = sharp(Buffer.from(svg)).resize(width, height, { fit: "fill" });
  return (blur > 0 ? image.blur(blur) : image).extractChannel(0).raw().toBuffer();
};

// The background, small, as raw RGB.
const pixels = (background: Buffer, width: number) =>
  sharp(background).resize({ width }).removeAlpha().raw().toBuffer({ resolveWithObject: true });

// ── Firelight ────────────────────────────────────────────────────────────────

// The image is searched small: the lights' outline is softened.
const LIGHTS_WIDTH = 384;
// A fire's light: bright, warm, orange rather than pink (r > g > b).
const BRIGHT = 85;
const WARM = 30;
// The glow around a light, in pixels of the full image, and its strength.
const HALO = 40;
const HALO_STRENGTH = 0.55;

const lightsMask = async (background: Buffer, zones: ObjectBox[], { width, height }: Size) => {
  const { data, info } = await pixels(background, LIGHTS_WIDTH);
  const W = info.width;
  const H = info.height;
  const inside = await zonesRaster(zones, { width: W, height: H });
  const lit = Buffer.alloc(W * H);
  for (let p = 0; p < W * H; p++) {
    if ((inside[p] as number) < 128) continue;
    const r = data[p * 3] as number;
    const g = data[p * 3 + 1] as number;
    const b = data[p * 3 + 2] as number;
    if (r > BRIGHT && r - b > WARM && g > b) lit[p] = 255;
  }
  // The lights, their lattice filled, at the full size; the glow, the same
  // blurred wide; the brighter of the two.
  const core = await sharp(lit, { raw: { width: W, height: H, channels: 1 } })
    .blur(1)
    .threshold(60)
    .resize(width, height, { kernel: "cubic" })
    .blur(3)
    .extractChannel(0)
    .raw()
    .toBuffer();
  const halo = await sharp(core, { raw: { width, height, channels: 1 } })
    .blur(HALO / 2)
    .linear(HALO_STRENGTH * 3, 0)
    .extractChannel(0)
    .raw()
    .toBuffer();
  return core.map((v, p) => Math.max(v, Math.min(255 * HALO_STRENGTH, halo[p] as number)));
};

// ── Glow ─────────────────────────────────────────────────────────────────────

// How far its edges are softened, in pixels of the full image.
const GLOW_SOFT = 30;

const glowMask = (_: Buffer, zones: ObjectBox[], size: Size) =>
  zonesRaster(zones, size, GLOW_SOFT / 2);

// ── Waterfall ────────────────────────────────────────────────────────────────

const WATER_WIDTH = 768;
// Its fade at the zone's sides and bottom, in fractions of the zone.
const SIDE_FADE = 0.15;
const BOTTOM_FADE = 0.2;

// A pixel's light, much less as it is more coloured: water is pale, the rock
// lit around it is not.
const paleness = (data: Buffer, p: number) => {
  const r = data[p * 3] as number;
  const g = data[p * 3 + 1] as number;
  const b = data[p * 3 + 2] as number;
  return 0.3 * r + 0.59 * g + 0.11 * b - 1.5 * (Math.max(r, g, b) - Math.min(r, g, b));
};

const ramp = (v: number) => Math.min(1, Math.max(0, v));

// In each zone, the pixels paler than most of the zone's, faded in from its
// median to its ninth decile.
const waterMask = async (background: Buffer, zones: ObjectBox[], { width, height }: Size) => {
  const { data, info } = await pixels(background, WATER_WIDTH);
  const W = info.width;
  const H = info.height;
  const water = Buffer.alloc(W * H);
  for (const zone of zones) {
    const inside = await zonesRaster([zone], { width: W, height: H });
    const x0 = Math.max(0, Math.floor(zone.x0 * W));
    const x1 = Math.min(W, Math.ceil(zone.x1 * W));
    const y0 = Math.max(0, Math.floor(zone.y0 * H));
    const y1 = Math.min(H, Math.ceil(zone.y1 * H));
    const values: number[] = [];
    for (let y = y0; y < y1; y++)
      for (let x = x0; x < x1; x++)
        if ((inside[y * W + x] as number) >= 128) values.push(paleness(data, y * W + x));
    if (values.length === 0) continue;
    values.sort((a, b) => a - b);
    const low = values[Math.floor(values.length * 0.5)] as number;
    const high = Math.max(low + 1, values[Math.floor(values.length * 0.9)] as number);
    for (let y = y0; y < y1; y++)
      for (let x = x0; x < x1; x++) {
        const p = y * W + x;
        if ((inside[p] as number) < 128) continue;
        const u = (x - x0) / Math.max(1, x1 - x0);
        const v = (y - y0) / Math.max(1, y1 - y0);
        const edge = ramp(Math.min(u, 1 - u) / SIDE_FADE) * ramp((1 - v) / BOTTOM_FADE);
        const w = Math.round(255 * edge * ramp((paleness(data, p) - low) / (high - low)));
        water[p] = Math.max(water[p] as number, w);
      }
  }
  return sharp(water, { raw: { width: W, height: H, channels: 1 } })
    .blur(1.2)
    .resize(width, height, { kernel: "cubic" })
    .blur(2)
    .extractChannel(0)
    .raw()
    .toBuffer();
};

const MASKS = { firelight: lightsMask, glow: glowMask, waterfall: waterMask };

// An animation's mask, from the background (its original, or the apps' image)
// and its zones, at the size of the apps' image: a webp, in greys.
export const effectMask = async (
  kind: ZonedKind,
  zones: ObjectBox[],
  background: Buffer,
  size: Size,
) => {
  const raw = await MASKS[kind](background, zones, size);
  return sharp(raw, { raw: { ...size, channels: 1 } })
    .toColourspace("b-w")
    .webp({ quality: 90 })
    .toBuffer();
};
