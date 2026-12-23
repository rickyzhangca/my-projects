import type { Version, Icon, App } from "@/lib/catalog";
import { short } from "@/lib/names";
import { columnsOf } from "@/lib/releases";

// An app's history has a cell for every release, and for each beta whose icon was its own design
// (columnsOf). Runs of them whose icon didn't change share one cell: no borders between them and one
// popover for the run, but each release keeps its own icon and label. A run that wraps past the
// end of a row is split into one piece per row, each opening the run's popover.
type Run = { versions: Version[]; icon?: Icon };
// A piece knows where it sits (row, first column), and which outer corners of the grid it holds:
// the grid's outline is rounded at every corner that juts out, including the step a short last
// row leaves at the end of the row above.
type Corner = "tl" | "tr" | "bl" | "br";
type Piece = {
  run: Run;
  id: number;
  versions: Version[];
  row: number;
  col: number;
  corners: Corner[];
  // When the run carries on in the next row right under this piece: the share of its width
  // (from its left) that sits over the continuation, where no border is drawn between them.
  seam?: number;
};
// A cell is at least 150 px wide, or 105 px on a phone-sized grid, so a phone shows three a row.
export const minCell = (width: number) => (width < 500 ? 105 : 150);
export const ROUND: Record<Corner, string> = {
  tl: "rounded-tl-xl",
  tr: "rounded-tr-xl",
  bl: "rounded-bl-xl",
  br: "rounded-br-xl",
};

export const runsOf = (app: App, versions: Version[]): Run[] => {
  const runs: Run[] = [];
  for (const v of columnsOf(app, versions)) {
    const ic = app.icons[v.key],
      last = runs.at(-1);
    if (ic && last?.icon?.design === ic.design) last.versions.push(v);
    else runs.push({ versions: [v], icon: ic });
  }
  return runs;
};

export const piecesOf = (runs: Run[], cols: number): Piece[] => {
  const pieces: Piece[] = [];
  let pos = 0;
  runs.forEach((run, id) => {
    for (let at = 0; at < run.versions.length;) {
      const col = pos % cols,
        span = Math.min(run.versions.length - at, cols - col);
      pieces.push({
        run,
        id,
        versions: run.versions.slice(at, at + span),
        row: Math.floor(pos / cols),
        col,
        corners: [],
      });
      pos += span;
      at += span;
    }
  });
  pieces.forEach((p, i) => {
    const next = pieces[i + 1];
    if (next?.id !== p.id || next.row !== p.row + 1) return;
    const over =
      Math.min(p.col + p.versions.length, next.versions.length) - p.col;
    if (over > 0) p.seam = over / p.versions.length;
  });
  const lastRow = Math.floor((pos - 1) / cols),
    shortLast = pos % cols !== 0;
  pieces.forEach((p, i) => {
    const ends = p.col + p.versions.length === cols || i === pieces.length - 1; // ends its row
    if (p.row === 0 && p.col === 0) p.corners.push("tl");
    if (p.row === 0 && ends) p.corners.push("tr");
    if (p.row === lastRow && p.col === 0) p.corners.push("bl");
    if (i === pieces.length - 1 || (shortLast && p.row === lastRow - 1 && ends))
      p.corners.push("br");
  });
  return pieces;
};

/** The outer corners of a plain grid that cell `i` of `n`, `cols` a row, holds (as a piece does). */
const cornersOf = (i: number, n: number, cols: number): Corner[] => {
  const row = Math.floor(i / cols),
    col = i % cols,
    lastRow = Math.floor((n - 1) / cols);
  const ends = col === cols - 1 || i === n - 1;
  const out: Corner[] = [];
  if (row === 0 && col === 0) out.push("tl");
  if (row === 0 && ends) out.push("tr");
  if (row === lastRow && col === 0) out.push("bl");
  if (i === n - 1 || (n % cols !== 0 && row === lastRow - 1 && ends))
    out.push("br");
  return out;
};

/** The lines and rounded corners that cell draws, as classes: its right and bottom ones it always has. */
export const edgesOf = (i: number, n: number, cols: number) =>
  [
    i < cols && "border-t",
    i % cols === 0 && "border-l",
    ...cornersOf(i, n, cols).map((c) => ROUND[c]),
  ]
    .filter(Boolean)
    .join(" ");

export const rangeLabel = (vs: Version[]) => {
  const a = vs[0],
    b = vs.at(-1)!;
  if (a === b) return `${a.brand} ${a.version}`;
  return `${a.brand} ${short(a)} – ${b.brand === a.brand ? "" : `${b.brand} `}${short(b)}`;
};
export const span = (a: string, b: string) => (a === b ? a : `${a} – ${b}`);
