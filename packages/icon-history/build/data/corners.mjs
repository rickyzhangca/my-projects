// Icons stored with square corners (`square` in the manifest: iOS 7 to 18), which the system rounds as
// it draws them. The same curve as `rounded-smooth` in src/styles.css.
const RADIUS = 0.346; // of the side
const POWER = 2 ** 1.72; // corner-shape: superellipse(1.72)
const STEPS = 48;

const outline = (side) => {
  const r = RADIUS * side;
  const quarter = Array.from({ length: STEPS + 1 }, (_, i) => {
    const angle = (i / STEPS) * (Math.PI / 2);
    return [Math.sin(angle), Math.cos(angle)].map((x) => r * x ** (2 / POWER));
  });
  // Clockwise from the top edge's right end, a corner at a time.
  const corners = [
    quarter.map(([x, y]) => [side - r + x, r - y]),
    quarter.map(([x, y]) => [side - r + y, side - r + x]),
    quarter.map(([x, y]) => [r - x, side - r + y]),
    quarter.map(([x, y]) => [r - y, r - x]),
  ];
  return corners
    .flat()
    .map((p) => p.map((n) => n.toFixed(3)).join(","))
    .join(" ");
};

/** `fitted` (the original at most `most` px) with its corners cut. */
export const roundCorners = async (original, fitted, most) => {
  const { width } = await original.metadata();
  const side = Math.min(width, most);
  const shape = `<svg xmlns="http://www.w3.org/2000/svg" width="${side}" height="${side}"><polygon points="${outline(side)}"/></svg>`;
  return fitted
    .ensureAlpha()
    .composite([{ input: Buffer.from(shape), blend: "dest-in" }]);
};
