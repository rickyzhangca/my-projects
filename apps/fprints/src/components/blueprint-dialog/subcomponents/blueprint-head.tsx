import { useHead } from "@/lib/head";
import type { IBlueprintDetails } from "@/supabase";
import { getPermalink } from "@/utils";

const keywordsOf = ({ tags }: IBlueprintDetails) =>
  [
    "factorio",
    "blueprint",
    ...(tags ?? []).map((tag) => (tag as { name: string }).name),
  ].join(",");

/** The title and meta tags of a blueprint's page. */
export const BlueprintHead = ({
  blueprint,
}: {
  blueprint: IBlueprintDetails;
}) => {
  const title = `${blueprint.title} | Fprints`;
  useHead({
    title,
    meta: {
      description:
        blueprint.description ||
        `Factorio blueprint: ${blueprint.title}. Created by ${blueprint.user_handle}`,
      keywords: keywordsOf(blueprint),
      ...(blueprint.user_handle && { author: blueprint.user_handle }),
      "og:title": title,
      "og:description":
        blueprint.description ||
        `Factorio blueprint created by ${blueprint.user_handle}`,
      "og:image": blueprint.image_url || "",
      "og:url": getPermalink(blueprint.id || ""),
      "og:type": "article",
    },
    canonical: `https://fprints.xyz/blueprint/${blueprint.id}`,
    structuredData: {
      "@context": "https://schema.org",
      "@type": "CreativeWork",
      name: blueprint.title,
      description: blueprint.description,
      image: blueprint.image_url,
      dateCreated: blueprint.created_at,
      dateModified: blueprint.updated_at,
      author: { "@type": "Person", name: blueprint.user_handle },
    },
  });
  return null;
};
