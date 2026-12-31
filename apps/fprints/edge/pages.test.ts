import { describe, expect, it } from "vite-plus/test";

import { blueprintBody, blueprintHead } from "./blueprint-page.ts";
import type { Blueprint } from "./blueprint-page.ts";
import { homePage } from "./home-page.ts";
import { userBody, userHead } from "./user-page.ts";

const id = "52a787cd-4075-401e-946c-de208f4cca37";
const blueprint: Blueprint = {
  id,
  title: 'Belts <b>"fast"</b>',
  description: "A **belt** by [me](https://example.com)</script>",
  image_url: "https://example.com/a.png",
  user_id: "21f17f96-2974-4a13-92f4-4b02ff2369fe",
  user_handle: "ada",
  game_version: "2.0.30",
  components: ["turbo-transport-belt"],
  tags: [{ name: "belts" }],
  created_at: "2026-01-01T00:00:00Z",
  updated_at: "2026-01-02T00:00:00Z",
};

describe(blueprintHead, () => {
  it("names the page and escapes what users wrote", () => {
    const head = blueprintHead(blueprint);

    expect(head).toContain(
      `<link rel="canonical" href="https://fprints.xyz/blueprint/${id}" />`
    );
    expect(head).toContain("Belts &lt;b&gt;&quot;fast&quot;&lt;/b&gt; |");
    expect(head.match(/<\/script>/gu)).toHaveLength(1);
  });

  it("describes a blueprint that has no description", () => {
    expect(blueprintHead({ ...blueprint, description: null })).toContain(
      "by ada"
    );
  });
});

describe(blueprintBody, () => {
  it("says what the page shows, without the user's markup", () => {
    const body = blueprintBody(blueprint);

    expect(body).toContain("<h1>Belts &lt;b&gt;");
    expect(body).toContain("<li>turbo transport belt</li>");
    expect(body).toContain("<li>belts</li>");
    expect(body).toContain("/user/21f17f96-2974-4a13-92f4-4b02ff2369fe");
    expect(body).not.toContain("</script>");
  });

  it("leaves out what is missing", () => {
    const body = blueprintBody({
      ...blueprint,
      image_url: null,
      user_handle: null,
      components: null,
      tags: [],
    });

    expect(body).not.toMatch(/<img|<h2|\/user\//u);
  });
});

describe(userBody, () => {
  it("links the user's blueprints", () => {
    const user = { user_id: id, handle: "a<b" };

    expect(userHead(user)).toContain("a&lt;b's Factorio blueprints");
    expect(userBody(user, [{ id, title: "Belts" }])).toContain(
      `<a href="/blueprint/${id}">Belts</a>`
    );
  });
});

describe(homePage, () => {
  const app = '<head></head><body><div id="root"></div></body>';

  it("lists the blueprints and names its address", () => {
    const page = homePage(app, [{ id, title: "Belts <b>$&</b>" }]);

    expect(page).toContain(
      '<link rel="canonical" href="https://fprints.xyz/" />'
    );
    expect(page).toContain(
      `<a href="/blueprint/${id}">Belts &lt;b&gt;$&amp;&lt;/b&gt;</a>`
    );
  });

  it("fails the build when the app's page has no place for them", () => {
    expect(() => homePage("<head></head>", [])).toThrow("no #root");
  });
});
