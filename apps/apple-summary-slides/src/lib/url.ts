// A name as a URL segment: "Apple Event April 2021" -> "apple-event-april-2021".
// Brackets and parentheses keep a marker so names stay distinct.
export const encodeUrl = (name: string): string =>
  name
    .toLowerCase()
    .replaceAll("[", "-lb-")
    .replaceAll("]", "-rb-")
    .replaceAll("(", "-lp-")
    .replaceAll(")", "-rp-")
    .replaceAll(/\s+/gu, "-")
    .replaceAll(/[^a-z0-9-]/gu, "")
    .replaceAll(/-+/gu, "-")
    .replaceAll(/^-|-$/gu, "");
