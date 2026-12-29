import { deflateSync } from "node:zlib";

/** A blueprint string for one entity, as the game exports it. */
export const blueprintString = (label: string) => {
  const blueprint = {
    item: "blueprint",
    label,
    icons: [{ signal: { name: "transport-belt" }, index: 1 }],
    entities: [
      {
        entity_number: 1,
        name: "transport-belt",
        position: { x: 0.5, y: 0.5 },
      },
    ],
    version: 562_949_954_076_673,
  };
  return `0${deflateSync(JSON.stringify({ blueprint })).toString("base64")}`;
};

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
