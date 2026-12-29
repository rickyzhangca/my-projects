// The releases in the archive: a folder in icons/ each, by version, with its build in
// tools/firmware.tsv.
interface Release {
  /** For one iPhone alone: which. */
  apart?: string;
  brand: string;
  /** "look": its betas are told apart by their default look alone (default-look.mjs). */
  betasBy?: "look";
  build: string;
  /** Other icons to compare its betas with (first-builds.mjs). */
  first?: string[];
  key: string;
  /** The apps read from another iPhone, as only it has them: which (tools/other-models.tsv). */
  devices?: Record<string, string>;
  /** Read from an iPad, which lacks some of an iPhone's apps (fill-gaps.mjs). */
  gaps?: true;
  /** A beta's: the key of the release it led to. */
  of?: string;
  /** An update's, and its betas': the key of the release it is to (27.2 is one to 27.0). */
  updates?: string;
  /** The release whose icons these are, only at another size. */
  sameAs?: string;
  /** The release whose icons are as small as these, to tell which changed. */
  sizedAs?: string;
  version: string;
  year: number;
}

/** The updates that came out the year after the release, and their betas; the first of each x.3 (iOS 5's first two of 5.1, 6's of 6.1, 7's first two of 7.1, 8's first three of 8.2, 9's first of 9.2.1, 10's first two of 10.2.1, 11's of 11.2.5, 12's of 12.1.3, 13's first of 13.3.1, 14's of 14.4) was still in the same one. */
const YEAR_LATER =
  /^(?:1\.1\.[34]|2\.2\.1|3\.1\.3|4\.3|5\.1(?!-beta[12]$)|6\.1(?!-beta)|7\.(?:0\.6|1(?!-beta[12]$))|8\.(?:1\.3|2(?!-beta[1-3]$)|[34])|9\.(?:2\.1(?!-beta1$)|3)|10\.(?:2\.1(?!-beta[12]$)|3)|11\.(?:2\.(?:2|5(?!-beta[12]$)|6)|[34])|12\.(?:1\.(?:3(?!-beta[12]$)|4)|[2-4])|13\.(?:3\.1(?!-beta1$)|[4-7])|14\.(?:4(?!-beta1$)|[5-8])|(?:15|16|17|18|26)\.(?:3(?!-beta1$)|[4-7]))/u;

/** One a year since 2007; the number jumped from 18 to 26, the year after its release. */
const yearOf = (key: string) => {
  const major = Number(key.split(".", 1)[0]);
  const year = major < 26 ? 2006 + major : 1999 + major;
  return YEAR_LATER.test(key) ? year + 1 : year;
};

/** After any beta. */
const RC = 100;

/** "27.0-beta1": the release's key, and the beta's number. "27.2-rc" counts as a beta. */
const partsOf = (key: string) => {
  const [of = "", stage] = key.split("-");
  if (stage === undefined) {
    return { beta: undefined, of };
  }
  return { beta: stage === "rc" ? RC : Number(stage.slice(4)), of };
};

/** Oldest first, each release after its betas. */
const byAge = (a: string, b: string) => {
  const [x, y] = [partsOf(a), partsOf(b)];
  return (
    x.of.localeCompare(y.of, "en", { numeric: true }) ||
    (x.beta ?? Infinity) - (y.beta ?? Infinity)
  );
};

/**
 * iOS 27 changed the glass, and its betas adjusted the dark and clear looks of most icons. So that
 * neither passes for a design only a beta had, they are compared by their default look, and with
 * iOS 26's icons drawn in the new glass ("26.0-on-27").
 */
const comparedWith = (key: string, folders: string[]) => {
  if (key !== "27.0") {
    return {};
  }
  const first = folders.filter((name) => name.endsWith("-on-27"));
  return { betasBy: "look" as const, ...(first.length > 0 && { first }) };
};

/** Versions whose betas came out under a later number: 4.2 was withdrawn for 4.2.1 before its release. */
const CAME_OUT_AS: Record<string, string> = { "4.2": "4.2.1" };

/** The first release of a version's major one: iOS 10 came out as 10.0.1. */
const majorOf = (key: string, folders: string[]) =>
  folders
    .filter(
      (name) =>
        /^\d+(?:\.\d+)+$/u.test(name) &&
        name.split(".", 1)[0] === key.split(".", 1)[0]
    )
    .toSorted(byAge)[0];

/**
 * What a beta led to: its own release, also one still to come (27.4), or for a major version's the
 * first of it (10.0.1).
 */
const releaseOf = (beta: string, folders: string[]) => {
  const { of } = partsOf(beta);
  const isMajor = of.endsWith(".0") && !folders.includes(of);
  return isMajor ? (majorOf(beta, folders) ?? of) : (CAME_OUT_AS[of] ?? of);
};

/** The release an update, or its beta, came after. */
const updatedBy = (key: string, folders: string[]) => {
  const major = majorOf(key, folders);
  const release = key.includes("-") ? releaseOf(key, folders) : key;
  return major === undefined || release === major ? {} : { updates: major };
};

/**
 * iOS 4's betas are an iPhone 3GS's, with icons at 59 px, and 4.0 an iPhone 4's, at 118. It has the
 * small ones too, and they are beta 4's to the pixel.
 *
 * Of iOS 12 beta 5 Apple only has an iPhone 6s's firmware left, whose icons are for a 2x screen. The
 * betas before and after it have the same ones as each other.
 */
const SAME_AS: Record<string, string> = {
  "4.0": "4.0-beta4",
  "12.0-beta5": "12.0-beta4",
};

/** An iPad's icons are for a 2x screen, too. */
const SIZED_AS: Record<string, string> = { "13.0-beta1": "12.0-beta5" };

/** Releases for one iPhone alone (the Duo), which lacks some of the others' apps. */
const APART = new Set(["27.1"]);

/** The apps each release has from another iPhone, and which, as tools/other-models.tsv lists them. */
const devicesIn = (otherModels: string) => {
  const devices: Record<string, Record<string, string>> = {};
  for (const line of otherModels.split("\n")) {
    const fields = line.split("\t");
    const [version, , device] = fields;
    if (fields.length > 5) {
      devices[version] = { ...devices[version], [fields[5]]: device };
    }
  }
  return devices;
};

const nameOf = (of: string, beta: number | undefined) => {
  if (beta === undefined) {
    return of;
  }
  return beta === RC ? `${of} RC` : `${of} beta ${beta}`;
};

/**
 * The releases `folders` holds, oldest first. Kept in the archive only: a beta's second build
 * ("27.3-beta2-24C5049f") and the iPhone Duo's own ("27.2-duo"), whose icons are the first one's and
 * the other iPhones', but for what tools/other-models.tsv adds to those.
 */
export const releasesIn = (
  folders: string[],
  firmware: string,
  otherModels: string
): Release[] => {
  const others = devicesIn(otherModels);
  const read = new Map(
    firmware.split("\n").map((line) => {
      const [version = "", build = "", device = ""] = line.split("\t");
      return [version, { build, device }];
    })
  );
  return folders
    .filter((name) => /^\d+(?:\.\d+)+(?:-beta\d+|-rc)?$/u.test(name))
    .toSorted(byAge)
    .map((key) => {
      const major = Number(key.split(".", 1)[0]);
      const { beta, of } = partsOf(key);
      return {
        // Its name until iOS 4.
        brand: major < 4 ? "iPhone OS" : "iOS",
        build: read.get(key)?.build ?? "",
        ...comparedWith(key, folders),
        key,
        ...(read.get(key)?.device.startsWith("iPad") === true && {
          gaps: true,
        }),
        ...(SAME_AS[key] !== undefined && { sameAs: SAME_AS[key] }),
        ...(SIZED_AS[key] !== undefined && { sizedAs: SIZED_AS[key] }),
        ...(beta !== undefined && { of: releaseOf(key, folders) }),
        ...updatedBy(key, folders),
        ...(APART.has(key) && { apart: read.get(key)?.device }),
        ...(others[key] !== undefined && { devices: others[key] }),
        version: nameOf(of, beta),
        year: yearOf(key),
      };
    });
};

/** "26.0" goes by "26", its betas by "26 beta 1", and "10.0.1", which iOS 10 came out as, by "10". An update keeps its number. */
export const titleOf = ({
  updates,
  version,
}: {
  updates?: string;
  version: string;
}) => ({
  label:
    updates === undefined
      ? version.replace(/\.0(?:\.\d+)?(?= |$)/u, "")
      : version,
});
