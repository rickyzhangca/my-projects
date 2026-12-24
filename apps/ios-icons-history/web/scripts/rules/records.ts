// The manifests' records (tools/extract-icons.m) as the site shows them.
interface Entry {
  blank?: boolean;
  home: boolean;
  source: string | null;
}

/** An icon in a file of its own goes by its format: its name differs with every release. */
const formatOf = (source: string | null) =>
  source?.endsWith(".png") === true ? "png" : source;

export const recordOf = <Record extends Entry>(record: Record) => ({
  ...record,
  note: record.blank === true ? "iOS drew the date on it" : undefined,
  place: record.home ? "home" : undefined,
  source: formatOf(record.source),
});

/** Game Center's widgets, not the app, which had gone from the home screen by iOS 10. */
export const APART = ["com.apple.gamecenter.widgets"];
