// Link-preview images, 1200 × 630, cached by what they show.
import { createHash } from "node:crypto";
import { copyFile, mkdir } from "node:fs/promises";
import path from "node:path";

import sharp from "sharp";

import { cache, dist, esc, exists, imageFile, SITE } from "./paths.mjs";

await mkdir(cache, { recursive: true });
await mkdir(path.join(dist, "og"), { recursive: true });
const FONT = "Helvetica Neue, Helvetica, Arial, sans-serif";
// Two text styles only: the name, and everything else (the years, the address in a lighter grey).
const SECONDARY = `font-size="30" fill="#4b5563"`;

export async function ogImage(file, { title, subtitle, strip }) {
  const key = createHash("sha1")
    .update(
      JSON.stringify({
        v: 4,
        title,
        subtitle,
        strip: strip.map((s) => [s.thumb, s.label]),
      })
    )
    .digest("hex");
  const cached = path.join(cache, `${key}.png`);
  if (!(await exists(cached))) {
    const W = 1200,
      H = 630,
      PAD = 72;
    const n = strip.length;
    // Every image draws its icons at one size, the size seven take across the width, centred.
    const GAP = 24;
    const cell = Math.floor((W - 2 * PAD - 6 * GAP) / 7);
    const x0 = Math.round((W - (n * cell + (n - 1) * GAP)) / 2);
    const gap = GAP;
    // The name at full size on up to two lines; smaller only if two lines can't hold it.
    let titleSize = 72,
      lines;
    for (; ; titleSize -= 4) {
      const perLine = Math.floor((W - 2 * PAD) / (titleSize * 0.56));
      lines = [];
      for (const word of title.split(" ")) {
        const last = lines.at(-1);
        if (last && `${last} ${word}`.length <= perLine)
          lines[lines.length - 1] = `${last} ${word}`;
        else lines.push(word);
      }
      if (lines.length <= 2 || titleSize <= 40) break;
    }
    const LEAD = Math.round(titleSize * 1.15);
    const firstBase = PAD + Math.round(titleSize * 0.8);
    const subBase = firstBase + (lines.length - 1) * LEAD + 52;
    const y0 = Math.max(300, subBase + 50);
    const icons = await Promise.all(
      strip.map(async (s, i) => {
        const file = imageFile(s.thumb);
        const { width } = await sharp(file).metadata();
        return {
          // A small early icon is enlarged pixel by pixel, as it was drawn, not smoothed.
          input: await sharp(file)
            .resize(cell, cell, {
              fit: "contain",
              background: { r: 0, g: 0, b: 0, alpha: 0 },
              kernel: width <= cell / 2 ? "nearest" : "lanczos3",
            })
            .toBuffer(),
          left: Math.round(x0 + i * (cell + gap)),
          top: y0,
        };
      })
    );
    const labels = strip
      .map(
        (s, i) =>
          `<text x="${Math.round(x0 + i * (cell + gap) + cell / 2)}" y="${y0 + cell + 44}" text-anchor="middle" ${SECONDARY}>${esc(s.label)}</text>`
      )
      .join("");
    const text = Buffer.from(
      `<svg width="${W}" height="${H}" xmlns="http://www.w3.org/2000/svg" font-family="${FONT}">` +
        lines
          .map(
            (l, i) =>
              `<text x="${PAD}" y="${firstBase + i * LEAD}" font-size="${titleSize}" font-weight="700" fill="#111827">${esc(l)}</text>`
          )
          .join("") +
        `<text x="${PAD}" y="${subBase}" ${SECONDARY}>${esc(subtitle)}</text>` +
        labels +
        `<text x="${W - PAD}" y="${H - 40}" text-anchor="end" font-size="30" fill="#9ca3af">${esc(SITE.replace(/^https?:\/\//, ""))}</text>` +
        `</svg>`
    );
    await sharp({
      create: { width: W, height: H, channels: 4, background: "#f4f5f8" },
    })
      .composite([...icons, { input: text, left: 0, top: 0 }])
      .png({ compressionLevel: 9, palette: true, quality: 90 })
      .toFile(cached);
  }
  await copyFile(cached, path.join(dist, "og", file));
}
