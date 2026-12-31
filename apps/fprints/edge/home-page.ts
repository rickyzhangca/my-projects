import { escapeHtml, offscreen, SITE } from "./html.ts";

export interface HomeBlueprint {
  id: string;
  title: string;
}

/** The blueprints the home page opens with. */
export const HOME_QUERY =
  "blueprint_card?select=id,title&is_public=eq.true&order=updated_at.desc&limit=30";

export const HOME_HEAD = [
  `<link rel="canonical" href="${SITE}/" />`,
  `<meta property="og:url" content="${SITE}/" />`,
].join("\n");

const homeBody = (blueprints: HomeBlueprint[]) =>
  [
    "<main><h1>Fprints: Factorio blueprints</h1><ul>",
    ...blueprints.map(
      ({ id, title }) =>
        `<li><a href="/blueprint/${id}">${escapeHtml(title)}</a></li>`
    ),
    "</ul></main>",
  ].join("");

const ROOT = '<div id="root">';

/** The app's page as the home page: its address and what it lists. */
export const homePage = (app: string, blueprints: HomeBlueprint[]) => {
  if (!app.includes(ROOT) || !app.includes("</head>")) {
    throw new Error("index.html has no #root or no head to fill in");
  }
  // Functions: in a string, a title's "$&" would be a pattern.
  return app
    .replace("</head>", () => `${HOME_HEAD}\n</head>`)
    .replace(ROOT, () => `${ROOT}${offscreen(homeBody(blueprints))}`);
};
