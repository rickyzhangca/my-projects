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
  /** A beta's: the key of the release it led to. */
  of?: string;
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

/** The releases `folders` holds, oldest first. */
export const releasesIn = (folders: string[], firmware: string): Release[] => {
  const builds = new Map(
    firmware.split("\n").map((line) => {
      const [version = "", build = ""] = line.split("\t");
      return [version, build];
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
        build: builds.get(key) ?? "",
        ...comparedWith(key, folders),
        key,
        ...(beta !== undefined && { of }),
        version: beta === undefined ? key : `${of} beta ${beta}`,
        year: yearOf(major),
      };
    });
};

/** "26.0" goes by "26", its betas by "26 beta 1", and "10.0.1", which iOS 10 came out as, by "10". */
export const titleOf = ({ version }: { version: string }) => ({
  label: version.replace(/\.0(?:\.\d+)?(?= |$)/u, ""),
});
