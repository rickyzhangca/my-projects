// An icon's design takes in all its appearances (look-alike.mjs), so a beta whose dark or clear icon
// was only adjusted counts as a design. For a release with "betasBy": "look" in versions.json, a beta
// is judged by the default appearance alone: one that looks like the release's, like an earlier
// one's or like a first build's (first-builds.mjs) is marked as shipped, and no history shows it.
import { sameDefaultLook } from "./look-alike.mjs";

export const markDefaultLooks = async (apps, versions) => {
  const byLook = new Set(
    versions.filter((v) => v.betasBy === "look").map((v) => v.key)
  );
  for (const [i, v] of versions.entries()) {
    if (!byLook.has(v.of)) continue;
    const others = versions.filter(
      (o, n) => n < i || o.key === v.of || o.release === v.of
    );
    for (const a of apps.values()) {
      const icon = a.icons[v.key];
      if (!icon) continue;
      for (const o of others)
        if (a.icons[o.key] && (await sameDefaultLook(icon, a.icons[o.key]))) {
          icon.shipped = true;
          break;
        }
    }
  }
};
