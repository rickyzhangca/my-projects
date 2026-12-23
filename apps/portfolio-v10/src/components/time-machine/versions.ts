import type { PageWidth } from "@/lib/time-machine/time-machine-page";

export interface PortfolioVersion {
  /** When it went live, "YYYY-MM"; shown as "Jan 2025" under its window. */
  date: string;
  /** Its page follows the system into dark, and has dark screenshots too. */
  hasDark?: boolean;
  id: string;
  /**
   * How long after loading its page is still, ms: its own entrance has played
   * by then, or would be seen over the screenshot.
   */
  settleMs: number;
  /** Accessible name of the live page's frame. */
  title: string;
  url: string;
}

/**
 * Static copies of portfolios that are no longer online, each under its own
 * path (`/<id>/`). They live in the separate `portfolio-archive` repository.
 */
const ARCHIVE_ORIGIN = "https://archive.rickyzhang.me";

/**
 * Earlier portfolios, oldest first; each is its own deployed site. Capture a
 * new one's screenshot with `node tools/capture-time-machine.ts <id>`.
 */
export const EARLIER_VERSIONS: readonly PortfolioVersion[] = [
  {
    date: "2018-08",
    id: "2018",
    settleMs: 750,
    title: "Ricky’s portfolio from 2018, a Jekyll site",
    url: `${ARCHIVE_ORIGIN}/2018/`,
  },
  {
    date: "2019-08",
    id: "2019",
    settleMs: 300,
    title: "Ricky’s portfolio from 2019, made with Adobe Portfolio",
    url: `${ARCHIVE_ORIGIN}/2019/`,
  },
  {
    date: "2022-05",
    hasDark: true,
    id: "2022-05",
    settleMs: 500,
    title: "Ricky’s portfolio from May 2022",
    url: `${ARCHIVE_ORIGIN}/2022-05/`,
  },
  {
    date: "2022-12",
    hasDark: true,
    id: "2022-12",
    settleMs: 1300,
    title: "Ricky’s portfolio from December 2022",
    url: `${ARCHIVE_ORIGIN}/2022-12/`,
  },
  {
    date: "2025-01",
    id: "v8",
    settleMs: 400,
    title: "Ricky’s portfolio, version 8",
    url: "https://v8.rickyzhang.me",
  },
  {
    date: "2026-03",
    id: "v9",
    settleMs: 1150,
    title: "Ricky’s portfolio, version 9",
    url: "https://v9.rickyzhang.me",
  },
];

const SCREENSHOTS = import.meta.glob<string>(
  "../../assets/time-machine/pages/*.webp",
  { eager: true, import: "default", query: "?url" }
);

/** Its page as it is laid out at `width`, on a light or a dark system. */
export const getScreenshot = (
  { hasDark, id }: PortfolioVersion,
  width: PageWidth,
  isDark: boolean
) =>
  SCREENSHOTS[
    `../../assets/time-machine/pages/${id}-${width}${hasDark && isDark ? "-dark" : ""}.webp`
  ];

export const CURRENT_VERSION_LABEL = "Now";
