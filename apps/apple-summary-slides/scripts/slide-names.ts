// Slide data from image names "[Event]-[Product]-[Title].webp": events
// newest first, slides in name order within an event.

export interface RawSlide {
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

export const slidesFromNames = (
  names: string[],
  { strict = false } = {}
): RawSlide[] => {
  const byEvent = new Map<string, RawSlide[]>();
  for (const name of names.toSorted()) {
    const match = FILENAME.exec(name);
    if (match === null) {
      const problem = `${name} is not named "[Event]-[Product]-[Title].webp"`;
      if (strict) {
        throw new Error(problem);
      }
      console.warn(`Skipping ${problem}`);
      continue;
    }
    const [, event = "", product = "", title = ""] = match;
    byEvent.set(event, [
      ...(byEvent.get(event) ?? []),
      { event, product, title },
    ]);
  }
  return [...byEvent.keys()]
    .toSorted((a, b) => eventTime(b) - eventTime(a))
    .flatMap((event) => byEvent.get(event) ?? []);
};
