// The animations a scene's background can have (see effects.ts in
// packages/engine), as the studio offers them: what each one does, what the
// painting needs for it, and the id it is given. Those drawn on zones have
// their mask made from them when the scene is saved (see masks.ts in
// packages/generator).

export type EffectInfo = {
  kind: string;
  label: string;
  // Its id, and its mask's file name: base, then base-2…
  id: string;
  zoned: boolean;
  what: string;
  needs: string;
  // Offered by + Animation. Only the rain, the same in any scene: the others
  // are too particular to each one's painting, and kept for those that have them.
  offered: boolean;
};

export const EFFECTS: EffectInfo[] = [
  {
    kind: "firelight",
    label: "Flickering firelight",
    id: "feu",
    zoned: true,
    what: "Lights lit by a fire flicker, each at its own pace, brighter and more orange as the flame rises, with their glow on the wall around them.",
    needs:
      "Draw a zone around each light: lit windows, lanterns, a hearth. They must be painted lit and orange: only their warm, bright pixels move.",
    offered: false,
  },
  {
    kind: "glow",
    label: "Red glow",
    id: "lueur",
    zoned: true,
    what: "A red glow is out most of the time, its reds turned a cold grey, and comes back every 30 seconds: 4 s to rise, 2 s held, 4 s to fade.",
    needs: "Draw a zone around what glows red in the painting: only its red pixels change.",
    offered: false,
  },
  {
    kind: "waterfall",
    label: "Falling water",
    id: "cascade",
    zoned: true,
    what: "Falling water flows down endlessly, with a slight shimmer and paler streaks.",
    needs:
      "Draw a zone around each fall of water, from where it starts to where it ends: only the water, paler than what is around it, moves, fading out at the zone's sides and bottom.",
    offered: false,
  },
  {
    kind: "rain",
    label: "Rain",
    id: "pluie",
    zoned: false,
    what: "Fine rain falls over the whole image, in three depths, never a downpour.",
    needs: "No zone: it covers the whole image. One per scene.",
    offered: true,
  },
  {
    kind: "custom",
    label: "Custom animation",
    id: "animation",
    zoned: false,
    what: "Asked for in words, for this scene: Claude writes it from the painting.",
    needs: "Asked for in + Animation's dialog, then played, kept, changed or discarded.",
    offered: false,
  },
  {
    kind: "sky",
    label: "Drifting sky",
    id: "ciel",
    zoned: false,
    what: "Another sky, painted apart, drifts behind what stands in front of it.",
    needs: "Made by an older generator, with its own images: it can be removed here, not added.",
    offered: false,
  },
];

export const effectInfo = (kind: string) => EFFECTS.find((e) => e.kind === kind);
