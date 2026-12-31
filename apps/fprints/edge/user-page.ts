import { escapeHtml, renderHead, SITE } from "./html.ts";

export interface User {
  user_id: string;
  handle: string;
}

export interface UserBlueprint {
  id: string;
  title: string;
}

export const userHead = ({ user_id, handle }: User) => {
  const url = `${SITE}/user/${user_id}`;
  return renderHead({
    title: `${handle}'s Factorio blueprints | Fprints`,
    description: `Factorio blueprints shared by ${handle} on Fprints.`,
    url,
    type: "profile",
    structuredData: {
      "@context": "https://schema.org",
      "@type": "ProfilePage",
      url,
      mainEntity: { "@type": "Person", name: handle, url },
    },
  });
};

/** The user's public blueprints, linked. */
export const userBody = ({ handle }: User, blueprints: UserBlueprint[]) =>
  [
    `<main><h1>${escapeHtml(handle)}</h1><ul>`,
    ...blueprints.map(
      ({ id, title }) =>
        `<li><a href="/blueprint/${id}">${escapeHtml(title)}</a></li>`
    ),
    `</ul><p><a href="/">More Factorio blueprints</a></p></main>`,
  ].join("");
