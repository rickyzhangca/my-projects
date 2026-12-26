// Says how the data differs from the last build's, so a rule or a release that moved more than it
// should shows at once.
const MOST = 12;

const list = (names) =>
  names.length > MOST
    ? `${names.slice(0, MOST).join(", ")} and ${names.length - MOST} more`
    : names.join(", ");

const titled = (apps) => list(apps.map((a) => a.name));

/** The changes from `was` to `now` (icons.json's contents), a line each. */
export const changesBetween = (was, now) => {
  const [before, after] = [was, now].map(
    (d) => new Map(d.apps.map((a) => [a.id, a]))
  );
  const kept = now.apps.filter((a) => before.has(a.id));
  const keys = [was, now].map((d) => new Set(d.versions.map((v) => v.key)));
  const edited = now.versions.flatMap(({ key }) => {
    if (!keys[0].has(key)) return [];
    const apps = kept.filter(
      (a) =>
        JSON.stringify(a.icons[key]) !==
        JSON.stringify(before.get(a.id).icons[key])
    );
    return apps.length ? [`  ${key}: ${titled(apps)}`] : [];
  });
  const moved = kept.filter((a) => {
    const old = before.get(a.id);
    return ["name", "slug", "group", "groupThen", "parent"].some(
      (k) => a[k] !== old[k]
    );
  });
  const lines = [
    ["releases added", list([...keys[1].difference(keys[0])])],
    ["releases gone", list([...keys[0].difference(keys[1])])],
    ["apps added", titled(now.apps.filter((a) => !before.has(a.id)))],
    ["apps gone", titled(was.apps.filter((a) => !after.has(a.id)))],
    ["apps renamed or moved", titled(moved)],
  ].flatMap(([what, names]) => (names ? [`  ${what}: ${names}`] : []));
  return [...lines, ...edited];
};
