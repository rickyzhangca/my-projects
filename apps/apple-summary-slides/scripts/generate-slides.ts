// Writes src/data/slides.json from the slide images in ./slides, named
// "[Event]-[Product]-[Title].webp". Events run newest first; slides keep the
// folder's order within an event. The images are Apple's and stay out of git:
// upload new ones to the CDN, then run `pnpm slides`.
import { readdirSync, writeFileSync } from "node:fs";

interface RawSlide {
  event: string;
  product: string;
  title: string;
}

const FILENAME = /^\[(.*?)\]-\[(.*?)\]-\[(.*?)\]\.webp$/u;
const YEAR = /\d{4}/u;
const MONTHS = [
  "january",
  "february",
  "march",
  "april",
  "may",
  "june",
  "july",
  "august",
  "september",
  "october",
  "november",
  "december",
];

const eventTime = (event: string): number => {
  const year = Number(YEAR.exec(event)?.[0] ?? 2020);
  const lower = event.toLowerCase();
  // WWDC is always in June.
  const month = lower.startsWith("wwdc")
    ? 5
    : Math.max(
        0,
        MONTHS.findIndex((name) => lower.includes(name))
      );
  return new Date(year, month).getTime();
};

const directory = process.argv[2] ?? "slides";
const byEvent = new Map<string, RawSlide[]>();
for (const file of readdirSync(directory).toSorted()) {
  const match = FILENAME.exec(file);
  if (match === null) {
    console.warn(`Skipping ${file}: not "[Event]-[Product]-[Title].webp"`);
    continue;
  }
  const [, event = "", product = "", title = ""] = match;
  byEvent.set(event, [
    ...(byEvent.get(event) ?? []),
    { event, product, title },
  ]);
}

const slides = [...byEvent.keys()]
  .toSorted((a, b) => eventTime(b) - eventTime(a))
  .flatMap((event) => byEvent.get(event) ?? []);
writeFileSync("src/data/slides.json", `${JSON.stringify(slides, null, 2)}\n`);
console.log(`Wrote ${slides.length} slides from ${byEvent.size} events`);
