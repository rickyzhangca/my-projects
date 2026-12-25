// The releases in the archive: a folder in icons/ each, by version, with its build in
// tools/firmware.tsv.
interface Release {
  brand: string;
  /** "look": its betas are told apart by their default look alone (default-look.mjs). */
  betasBy?: "look";
  build: string;
  /** Other icons to compare its betas with (first-builds.mjs). */
  first?: string[];
  key: string;
  /** Read from an iPad, which lacks some of an iPhone's apps (fill-gaps.mjs). */
  gaps?: true;
  /** A beta's: the key of the release it led to. */
  of?: string;
  /** The release whose icons these are, only at another size. */
  sameAs?: string;
  /** The release whose icons are as small as these, to tell which changed. */
  sizedAs?: string;
  version: string;
  year: number;
}

/** One a year since 2007; the number jumped from 18 to 26, the year after its release. */
const yearOf = (major: number) => (major < 26 ? 2006 + major : 1999 + major);

/** "27.0-beta1": the release's key, and the beta's number. */
const partsOf = (key: string) => {
  const [of = "", beta] = key.split("-beta");
  return { beta: beta === undefined ? undefined : Number(beta), of };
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

/** What a beta led to: the release of its major version, as iOS 10 came out as 10.0.1. */
const releaseOf = (beta: string, folders: string[]) =>
  folders.find(
    (name) =>
      /^\d+(?:\.\d+)+$/u.test(name) &&
      name.split(".", 1)[0] === beta.split(".", 1)[0]
  ) ?? partsOf(beta).of;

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

/** The releases `folders` holds, oldest first. */
export const releasesIn = (folders: string[], firmware: string): Release[] => {
  const read = new Map(
    firmware.split("\n").map((line) => {
      const [version = "", build = "", device = ""] = line.split("\t");
      return [version, { build, device }];
    })
  );
  return folders
    .filter((name) => /^\d+(?:\.\d+)+(?:-beta\d+)?$/u.test(name))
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
        version: beta === undefined ? key : `${of} beta ${beta}`,
        year: yearOf(major),
      };
    });
};

/** "26.0" goes by "26", its betas by "26 beta 1", and "10.0.1", which iOS 10 came out as, by "10". */
export const titleOf = ({ version }: { version: string }) => ({
  label: version.replace(/\.0(?:\.\d+)?(?= |$)/u, ""),
});
