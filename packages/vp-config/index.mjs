// Helpers for the root vite.config.ts. Vite+ reads lint and fmt settings only
// from the workspace root, so each app's rules become overrides scoped to its
// folder instead of living in the app's own vite.config.ts.
import oxfmtPreset from "ultracite/oxfmt";

/**
 * The ultracite Oxlint presets an app can build on.
 *
 * @param {...string} names
 * @returns {Promise<Array<Record<string, any>>>}
 */
export async function ultracite(...names) {
  return Promise.all(
    names.map(
      async (name) => (await import(`ultracite/oxlint/${name}`)).default
    )
  );
}

/**
 * Turns whole Oxlint configs (ultracite presets or an app's own rules) into
 * overrides that apply only under `dir`. A preset's own overrides keep their
 * globs, re-rooted under `dir`, and stay after its base rules.
 *
 * `disable` lists rules to drop from every config. Oxlint ignores an "off" in
 * a later override, so a rule a preset turns on has to be left out instead.
 *
 * @param {string} dir
 * @param {Array<Record<string, any>>} configs
 * @param {{ disable?: string[] }} [options]
 * @returns {Array<import("vite-plus/lint").OxlintOverride>}
 */
export function scoped(dir, configs, { disable = [] } = {}) {
  const under = (globs) => globs.map((glob) => `${dir}/${glob}`);
  const skip = new Set(disable);
  const keep = (rules = {}) =>
    Object.fromEntries(
      Object.entries(rules).filter(([rule]) => !skip.has(rule))
    );
  return configs.flatMap(({ ignorePatterns, overrides = [], ...base }) => [
    { files: [`${dir}/**`], ...base, rules: keep(base.rules) },
    ...overrides.map((override) => ({
      ...override,
      files: under(override.files),
      rules: keep(override.rules),
    })),
  ]);
}

/**
 * Ignore patterns the presets share (build output, caches, lockfiles).
 *
 * @param {...string} names
 * @returns {Promise<string[]>}
 */
export async function presetIgnores(...names) {
  const presets = await ultracite(...names);
  return [...new Set(presets.flatMap((preset) => preset.ignorePatterns ?? []))];
}

/** ultracite's Oxfmt options, for a `fmt.overrides` entry. */
export const ultraciteFmt = (() => {
  const options = { ...oxfmtPreset };
  delete options.ignorePatterns;
  return options;
})();
