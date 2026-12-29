// Titles and meta tags follow the page. Each page adds the parts it knows; the
// innermost page wins for each part, and leaving it brings back what it hid.

export interface Head {
  title?: string;
  /** `name` or `property` of a meta tag, and its content. */
  meta?: Record<string, string>;
  canonical?: string;
  structuredData?: object;
}

// The served page has a script of its own about the site, which stays. A
// blueprint's comes with this id (functions/blueprint) or is added here.
const STRUCTURED = "page-data";
const entries = new Map<number, Head>();
const added = new Set<Element>();

const selectorOf = (key: string) =>
  `meta[${key.startsWith("og:") ? "property" : "name"}="${key}"]`;

/** The tag served with the page if there is one, else a new one. */
const tag = (selector: string, make: () => Element) => {
  const existing = document.head.querySelector(selector);
  if (existing) {
    return existing;
  }
  const element = make();
  document.head.append(element);
  added.add(element);
  return element;
};

const element = (name: string, attributes: Record<string, string>) => {
  const made = document.createElement(name);
  for (const [key, value] of Object.entries(attributes)) {
    made.setAttribute(key, value);
  }
  return made;
};

const mergeHeads = (heads: Head[]): Head => {
  const merged: Head = {};
  for (const head of heads) {
    Object.assign(merged, head, { meta: { ...merged.meta, ...head.meta } });
  }
  return merged;
};

const apply = () => {
  const inOrder = [...entries].toSorted(([a], [b]) => a - b);
  const head = mergeHeads(inOrder.map(([, entry]) => entry));
  const used = new Set<Element>();

  if (head.title !== undefined) {
    document.title = head.title;
  }
  for (const [key, content] of Object.entries(head.meta ?? {})) {
    const attribute = key.startsWith("og:") ? "property" : "name";
    const meta = tag(selectorOf(key), () =>
      element("meta", { [attribute]: key })
    );
    meta.setAttribute("content", content);
    used.add(meta);
  }
  if (head.canonical !== undefined) {
    const link = tag('link[rel="canonical"]', () =>
      element("link", { rel: "canonical" })
    );
    link.setAttribute("href", head.canonical);
    used.add(link);
  }
  const structured = `script#${STRUCTURED}`;
  if (head.structuredData) {
    const script = tag(structured, () =>
      element("script", { id: STRUCTURED, type: "application/ld+json" })
    );
    script.textContent = JSON.stringify(head.structuredData);
    used.add(script);
  } else {
    document.head.querySelector(structured)?.remove();
  }

  for (const made of added) {
    if (!used.has(made)) {
      made.remove();
      added.delete(made);
    }
  }
};

/** Sets a page's part of the head; higher orders win. Returns how to undo it. */
export const setHead = (order: number, head: Head) => {
  entries.set(order, head);
  apply();
  return () => {
    entries.delete(order);
    apply();
  };
};
