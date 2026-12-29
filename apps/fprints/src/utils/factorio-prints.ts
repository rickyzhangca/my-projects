import { z } from "zod";

import { getImgurSrcUrl, getImgurSrcUrlFromId } from "./imgur";

// Only what the import uses: Factorio Prints leaves other fields out of some
// blueprints, and newer ones have `image` but no `imageUrl`.
const factorioPrintsSchema = z.object({
  blueprintString: z.string().min(1),
  descriptionMarkdown: z.string().nullish(),
  image: z.object({ id: z.string().min(1) }).nullish(),
  imageUrl: z.string().url().nullish(),
  title: z.string().min(1),
});

const getImageUrl = ({
  image,
  imageUrl,
}: z.infer<typeof factorioPrintsSchema>) => {
  if (typeof imageUrl === "string") {
    return getImgurSrcUrl(imageUrl);
  }
  return image ? getImgurSrcUrlFromId(image.id) : undefined;
};

export const parseFactorioPrints = (data: unknown) => {
  const blueprint = factorioPrintsSchema.parse(data);
  return {
    blueprintString: blueprint.blueprintString,
    description: blueprint.descriptionMarkdown ?? "",
    imageUrl: getImageUrl(blueprint),
    title: blueprint.title,
  };
};

/** The blueprint's id in a factorioprints.com/view/ address. */
export const getFactorioPrintsId = (url: string) =>
  new URL(url).pathname.split("/").find((part) => part && part !== "view");
