import { deflateSync } from "node:zlib";

const VERSION = 562_949_954_076_673;

const blueprint = (label: string, size: number) => ({
  item: "blueprint",
  label,
  icons: [{ signal: { name: "transport-belt" }, index: 1 }],
  entities: Array.from({ length: size }, (_, i) => ({
    entity_number: i + 1,
    name: "transport-belt",
    position: { x: i + 0.5, y: 0.5 },
  })),
  version: VERSION,
});

const encode = (data: unknown) =>
  `0${deflateSync(JSON.stringify(data)).toString("base64")}`;

/** A blueprint string for one entity, as the game exports it. */
export const blueprintString = (label: string) =>
  encode({ blueprint: blueprint(label, 1) });

/** A book with a blueprint of `size` entities for each of `labels`. */
export const bookString = (label: string, labels: string[], size = 1) =>
  encode({
    blueprint_book: {
      item: "blueprint-book",
      label,
      active_index: 0,
      blueprints: labels.map((name, index) => ({
        index,
        blueprint: blueprint(name, size),
      })),
      version: VERSION,
    },
  });

/** A 1 by 1 pixel PNG. */
export const image = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==",
  "base64"
);

const bin = {
  post: {
    id: "abc123",
    title: "Bin post",
    createdAt: "2026-01-01T00:00:00.000Z",
    expiresAt: null,
    postedBy: null,
  },
  node: {
    index: 0,
    parentIndex: null,
    type: "blueprint",
    name: "From the bin",
    description: "A belt",
    blueprintStringUrl: "https://factoriobin.com/post/abc123/blueprint.txt",
    blueprintStringLength: 100,
    simpleIconUrl: "https://factoriobin.com/icon.png",
    factorioVersion: "2.0.0",
    renderImageUrl: "https://cdn.factoriobin.com/render.png",
    requiresSpaceAge: false,
    numEntities: 1,
    numRequests: 0,
    numTiles: 0,
  },
};

const school = {
  key: "-school1",
  version: { number: 1 },
  title: "From the school",
  blueprintString: {
    sha: "0",
    blueprintString: blueprintString("School belt"),
  },
  imgurImage: { imgurId: "abc", imgurType: "image/png" },
  descriptionMarkdown: "A belt",
  tags: [],
};

/** What the other sites answer, by host and path. */
export const outside: Record<string, () => Response> = {
  "factoriobin.com/post/abc123/info.json": () => Response.json(bin),
  "factoriobin.com/post/abc123/blueprint.txt": () =>
    new Response(blueprintString("Bin belt")),
  "cdn.factoriobin.com/render.png": () =>
    new Response(image, { headers: { "Content-Type": "image/png" } }),
  "www.factorio.school/api/blueprint/-school1": () => Response.json(school),
};
