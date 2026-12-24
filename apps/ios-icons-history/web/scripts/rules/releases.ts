// The releases in the archive: a folder in icons/ each, by version, with its build in
// tools/firmware.tsv.
interface Release {
  brand: string;
  build: string;
  key: string;
  version: string;
  year: number;
}

/** One a year since 2007; the number jumped from 18 to 26, the year after its release. */
const yearOf = (major: number) => (major < 26 ? 2006 + major : 1999 + major);

/** The releases `folders` holds, oldest first. */
export const releasesIn = (folders: string[], firmware: string): Release[] => {
  const builds = new Map(
    firmware.split("\n").map((line) => {
      const [version = "", build = ""] = line.split("\t");
      return [version, build];
    })
  );
  return folders
    .filter((name) => /^\d+(?:\.\d+)+$/u.test(name))
    .toSorted((a, b) => a.localeCompare(b, "en", { numeric: true }))
    .map((key) => {
      const major = Number(key.split(".", 1)[0]);
      return {
        // Its name until iOS 4.
        brand: major < 4 ? "iPhone OS" : "iOS",
        build: builds.get(key) ?? "",
        key,
        version: key,
        year: yearOf(major),
      };
    });
};

/** "26.0" goes by "26", and "10.0.1", which iOS 10 came out as, by "10". */
export const titleOf = ({ key }: { key: string }) => ({
  label: key.replace(/\.0(?:\.\d+)?$/u, ""),
});
