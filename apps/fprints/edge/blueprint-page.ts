import { escapeHtml, plainText, renderHead, SITE } from "./html.ts";

export interface Blueprint {
  id: string;
  title: string;
  description: string | null;
  image_url: string | null;
  user_id: string | null;
  user_handle: string | null;
  game_version: string | null;
  components: string[] | null;
  tags: { name: string }[] | null;
  created_at: string | null;
  updated_at: string | null;
}

export const BLUEPRINT_COLUMNS =
  "id,title,description,image_url,user_id,user_handle,game_version,components,tags,created_at,updated_at";

export const blueprintHead = (blueprint: Blueprint) => {
  const url = `${SITE}/blueprint/${blueprint.id}`;
  const by =
    blueprint.user_handle === null ? "" : ` by ${blueprint.user_handle}`;
  const summary = plainText(blueprint.description ?? "", 160);
  const description =
    summary === "" ? `Factorio blueprint: ${blueprint.title}${by}` : summary;

  return renderHead({
    title: `${blueprint.title} | Fprints`,
    description,
    url,
    type: "article",
    image: blueprint.image_url,
    structuredData: {
      "@context": "https://schema.org",
      "@type": "CreativeWork",
      name: blueprint.title,
      description,
      image: blueprint.image_url,
      url,
      dateCreated: blueprint.created_at,
      dateModified: blueprint.updated_at,
      author: { "@type": "Person", name: blueprint.user_handle },
    },
  });
};

/** What the blueprint's page says, as plain HTML. */
export const blueprintBody = (blueprint: Blueprint) => {
  const section = (heading: string, items: string[]) =>
    items.length === 0
      ? ""
      : `<h2>${heading}</h2><ul>${items.map((item) => `<li>${escapeHtml(item)}</li>`).join("")}</ul>`;
  const title = escapeHtml(blueprint.title);
  const description = plainText(blueprint.description ?? "", 5000);

  return [
    `<main><h1>${title}</h1>`,
    blueprint.image_url === null
      ? ""
      : `<img src="${escapeHtml(blueprint.image_url)}" alt="Blueprint preview: ${title}" />`,
    description === "" ? "" : `<p>${escapeHtml(description)}</p>`,
    section(
      "Components",
      (blueprint.components ?? []).map((name) => name.replaceAll("-", " "))
    ),
    section(
      "Tags",
      (blueprint.tags ?? []).map(({ name }) => name)
    ),
    blueprint.game_version === null
      ? ""
      : `<p>Factorio ${escapeHtml(blueprint.game_version)}</p>`,
    blueprint.user_id === null || blueprint.user_handle === null
      ? ""
      : `<p>By <a href="/user/${blueprint.user_id}">${escapeHtml(blueprint.user_handle)}</a></p>`,
    `<p><a href="/">More Factorio blueprints</a></p></main>`,
  ].join("");
};
