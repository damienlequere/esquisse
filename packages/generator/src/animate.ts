// A custom animation of a scene's background, asked for in the studio: Claude
// looks at the painting and writes its shader (see effects.ts in
// packages/engine), in SkSL, the body that follows EFFECT_HEADER, with its name
// and what moves. The shader is compiled here by CanvasKit, as the web site
// will; what does not compile is sent back to Claude with its errors, up to
// ATTEMPTS times. A change asked for is written from the shader as it is and
// every request before it.

import { createRequire } from "node:module";
import { EFFECT_HEADER } from "@esquisse/engine/effects";
import type { CanvasKit } from "canvaskit-wasm";
import sharp from "sharp";
import { z } from "zod";
import { apiKey } from "./env.ts";
import { conversation } from "./write-scene.ts";

const ATTEMPTS = 3;

// CanvasKit, loaded once: it finds its wasm next to its script by itself.
let canvasKit: Promise<CanvasKit> | undefined;
const loadCanvasKit = () => {
  if (canvasKit === undefined) {
    const init = createRequire(import.meta.url)("canvaskit-wasm") as () => Promise<CanvasKit>;
    canvasKit = init();
  }
  return canvasKit;
};

// The errors of a shader's body, none if it compiles and takes no more than
// the background, its size and the time, as the apps give them.
export const shaderErrors = async (shader: string) => {
  const CK = await loadCanvasKit();
  let errors = "";
  const effect = CK.RuntimeEffect.Make(`${EFFECT_HEADER}\n${shader}`, (e) => {
    errors = e;
  });
  if (effect === null) return errors || "it does not compile";
  const floats = effect.getUniformFloatCount();
  effect.delete();
  return floats === 3 ? "" : "it declares uniforms of its own: only image, size and time are given";
};

const answer = z.object({
  label: z.string(),
  what: z.string(),
  shader: z.string(),
});
export type Animation = z.infer<typeof answer>;

const system = `Tu animes le décor peint d'une scène d'un jeu d'exploration : une image fixe, sur laquelle on demande de faire bouger quelque chose. Tu écris le shader de cette animation, en SkSL (le langage des shaders de Skia, proche de GLSL ES 1.0), dessiné par-dessus l'image, chaque image du jeu, sur le web (CanvasKit) et sur mobile (React Native Skia).

## Ce que ton shader reçoit

Ce texte le précède, tu ne le répètes pas :

\`\`\`
${EFFECT_HEADER.trim()}
\`\`\`

- image : le décor tel qu'il est peint ; image.eval(xy) donne sa couleur au point xy, en pixels de l'écran.
- size : la taille de l'image à l'écran, en pixels ; xy va de (0, 0), en haut à gauche, à size.
- time : les secondes depuis que la scène est ouverte.
- hash et noise : un bruit, au hasard et lisse.

Tu écris le reste : des constantes et des fonctions si tu veux, puis half4 main(float2 xy). Tu ne déclares aucun uniform.

## Ce qu'il rend

Ce qu'il rend est posé sur le décor : une couleur prémultipliée (rgb déjà multiplié par a). Là où rien ne bouge, il rend half4(0.0), transparent : le décor s'y voit tel qu'il est. Pour faire bouger une chose peinte, il rend l'image déplacée ou changée là où elle est (image.eval d'un autre point, opaque) ; pour en ajouter une (de la pluie, des lucioles, de la fumée), il la dessine par-dessus, plus ou moins transparente.

Les positions : xy / size va de 0 à 1 sur la largeur et la hauteur ; pour une forme ronde, compte en hauteurs d'image (xy / size.y). Tu places l'animation d'après l'image jointe, dont tu as la taille : ses proportions sont celles de l'écran. Elle joue aussi la nuit, sur l'image de nuit : prends les couleurs de l'image plutôt que des couleurs fixes, quand tu le peux.

## Les règles

- Elle tourne sans fin, sans saut : périodique, ou faite de bruit.
- Discrète et lente comme une peinture qui vit, dans la technique du décor ; jamais clignotante.
- Rapide : une sortie au plus tôt, half4(0.0), hors de la zone qui bouge ; peu d'appels à image.eval et à noise par pixel.
- SkSL : les boucles for ont des bornes constantes (pas de while) ; mod() et non % ; les conversions entre float et half sont écrites (half(x), float(h)) ; pas de tableaux initialisés, pas de récursion.

## Ce que tu renvoies

- label : son nom, court, en anglais (« Swinging lantern »).
- what : ce qui bouge et comment, en une ou deux phrases, en anglais.
- shader : le SkSL, sans ce qui le précède, sans balises de code.

Quand on te demande un changement, tu reprends le shader tel qu'il est et tu ne changes que ce qu'on te demande.`;

// The background, as Claude sees it: at most 1568 pixels on its longest side.
const LONGEST = 1568;
const forClaude = async (image: Buffer) => {
  const { data, info } = await sharp(image)
    .resize(LONGEST, LONGEST, { fit: "inside", withoutEnlargement: true })
    .jpeg({ quality: 90 })
    .toBuffer({ resolveWithObject: true });
  return { data: data.toString("base64"), width: info.width, height: info.height };
};

// requests: what was asked first, then each change; current: the animation as
// it is, when a change is asked for. Each step is logged.
export const writeAnimation = async ({
  background,
  requests,
  current,
  log = console.log,
}: {
  background: Buffer;
  requests: string[];
  current?: Animation;
  log?: (line: string) => void;
}): Promise<Animation> => {
  const ask = conversation(answer, apiKey("ANTHROPIC_API_KEY"), system);
  const image = await forClaude(background);
  const [first, ...changes] = requests;
  const asked =
    current === undefined || changes.length === 0
      ? `L'animation demandée : ${first}`
      : [
          `L'animation demandée d'abord : ${first}`,
          ...changes.slice(0, -1).map((c) => `Puis : ${c}`),
          `\nElle est maintenant « ${current.label} » : ${current.what}\nSon shader :\n${current.shader}`,
          `\nLe changement demandé : ${changes.at(-1)}`,
        ].join("\n");
  log(`Claude looks at the painting (${image.width} × ${image.height}) and writes the shader.`);
  let output = await ask([
    { type: "image", source: { type: "base64", media_type: "image/jpeg", data: image.data } },
    { type: "text", text: `L'image fait ${image.width} × ${image.height} pixels.\n\n${asked}` },
  ]);
  for (let attempt = 1; ; attempt++) {
    log(`« ${output.label} »: ${output.what}`);
    log(`Compiling its shader (${output.shader.split("\n").length} lines) with CanvasKit…`);
    const errors = await shaderErrors(output.shader);
    if (errors === "") {
      log("✓ It compiles.");
      return output;
    }
    log(`✗ It does not compile:\n${errors}`);
    if (attempt === ATTEMPTS)
      throw new Error(`The shader still does not compile after ${ATTEMPTS} attempts`);
    log(`Sent back to Claude to fix it (attempt ${attempt + 1} of ${ATTEMPTS}).`);
    output = await ask(`Ce shader ne compile pas :\n${errors}\nCorrige-le.`);
  }
};

// The animation over the painting at a few moments, side by side, as a JPEG:
// drawn by CanvasKit as the web site draws it, the image WIDTH pixels wide.
const WIDTH = 640;
export const animationFrames = async (background: Buffer, shader: string, times: number[]) => {
  const CK = await loadCanvasKit();
  const { data, info } = await sharp(background)
    .resize({ width: WIDTH })
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  const W = info.width;
  const H = info.height;
  const rgba = {
    width: W,
    height: H,
    alphaType: CK.AlphaType.Unpremul,
    colorType: CK.ColorType.RGBA_8888,
    colorSpace: CK.ColorSpace.SRGB,
  };
  const image = CK.MakeImage(rgba, data, W * 4);
  const effect = CK.RuntimeEffect.Make(`${EFFECT_HEADER}\n${shader}`);
  if (image === null || effect === null) throw new Error("CanvasKit could not draw it");
  const frames = times.map((time) => {
    const surface = CK.MakeSurface(W, H);
    if (surface === null) throw new Error("CanvasKit could not draw it");
    const canvas = surface.getCanvas();
    canvas.drawImage(image, 0, 0);
    const child = image.makeShaderOptions(
      CK.TileMode.Clamp,
      CK.TileMode.Clamp,
      CK.FilterMode.Linear,
      CK.MipmapMode.None,
    );
    const paint = new CK.Paint();
    const drawn = effect.makeShaderWithChildren([W, H, time], [child]);
    paint.setShader(drawn);
    canvas.drawRect(CK.LTRBRect(0, 0, W, H), paint);
    const pixels = canvas.readPixels(0, 0, rgba) as Uint8Array;
    for (const o of [drawn, child, paint, surface]) o.delete();
    return Buffer.from(pixels);
  });
  image.delete();
  effect.delete();
  const GAP = 8;
  return sharp({
    create: {
      width: times.length * W + (times.length - 1) * GAP,
      height: H,
      channels: 3,
      background: "#18181b",
    },
  })
    .composite(
      frames.map((f, i) => ({
        input: f,
        raw: { width: W, height: H, channels: 4 as const },
        left: i * (W + GAP),
        top: 0,
      })),
    )
    .jpeg({ quality: 88 })
    .toBuffer();
};
