const SECOND = 1000;
const DAY = 86_400 * SECOND;
const UNITS = [
  ["year", 365 * DAY],
  ["month", 30 * DAY],
  ["day", DAY],
  ["hour", 3600 * SECOND],
  ["minute", 60 * SECOND],
] as const;

const format = new Intl.RelativeTimeFormat("en");

/** "3 months ago", in the largest unit that fits. */
export const relativeTime = (date: Date | string, now = Date.now()) => {
  const elapsed = now - new Date(date).getTime();
  const unit = UNITS.find(([, length]) => elapsed >= length);
  return unit
    ? format.format(-Math.floor(elapsed / unit[1]), unit[0])
    : "just now";
};
