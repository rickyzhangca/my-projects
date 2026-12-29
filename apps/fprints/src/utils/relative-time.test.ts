import { describe, expect, test } from "vite-plus/test";

import { relativeTime } from "./relative-time";

const now = Date.parse("2026-12-29T12:00:00Z");

describe(relativeTime, () => {
  test.each([
    ["2026-12-29T11:59:30Z", "just now"],
    ["2026-12-29T11:59:00Z", "1 minute ago"],
    ["2026-12-29T07:30:00Z", "4 hours ago"],
    ["2026-12-27T12:00:00Z", "2 days ago"],
    ["2026-09-01T12:00:00Z", "3 months ago"],
    ["2024-12-15T12:00:00Z", "2 years ago"],
  ])("says how long ago %s was", (date, expected) => {
    expect(relativeTime(date, now)).toBe(expected);
  });
});
