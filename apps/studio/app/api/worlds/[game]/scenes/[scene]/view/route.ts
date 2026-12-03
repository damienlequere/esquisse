import { seenWords, viewOf, viewWords } from "@esquisse/generator/greybox";
import { HttpError, readGame } from "../../../../../../../lib/server/content.ts";
import { handle } from "../../../../../../../lib/server/http.ts";
import type { StudioView } from "../../../../../../../lib/types.ts";

// What a scene was painted over, from its game's layout (see greybox.ts): the
// layout seen from its viewpoint, as a JPEG, unless it is an inside; what is
// seen in it and where; and the words Claude was told of it.
export const GET = (
  _: Request,
  { params }: RouteContext<"/api/worlds/[game]/scenes/[scene]/view">,
) =>
  handle(async (): Promise<StudioView> => {
    const { game, scene } = await params;
    const generation = readGame(game).game.generation;
    const layout = generation?.layout;
    const plan = generation?.scenes.find((s) => s.id === scene);
    if (layout === undefined || plan === undefined || layout.views[scene] === undefined)
      throw new HttpError(404, `No view of « ${scene} » in the layout of « ${game} »`);
    const view = await viewOf(layout, scene, plan.orientation);
    return {
      image: view && `data:image/jpeg;base64,${view.image.toString("base64")}`,
      inside: layout.views[scene].inside,
      seen: [...(view?.seen ?? [])]
        .sort((a, b) => b.share - a.share)
        .map((s) => ({ kind: s.kind, id: s.id, name: s.name, where: seenWords(s) })),
      words: viewWords(layout, scene, view?.seen, plan.exits) ?? "",
    };
  });
