import {
  type App,
  type Icon,
  SOURCE_LABEL,
  type Version,
} from "../../lib/catalog.ts";
import { releaseTitle } from "../../lib/names.ts";
import { span } from "../../lib/runs.ts";
import { useSite } from "../../lib/use-site.ts";
import { ReleaseLink } from "./release-link.tsx";

const sizeOf = (i: Icon) => `${i.px} × ${i.px} px`;
const formatOf = (i: Icon) => SOURCE_LABEL[i.source] ?? i.source;
// What a fact was in the icon before, where it differs: "5.0 → 6.0".
const was = (then: string | undefined, now: string) =>
  then && then !== now ? `${then} → ${now}` : now;

/** What is known of a run's icon and, beside an icon it replaced (`before`), what that changed. */
export function Facts({
  app,
  run,
  before,
  here,
}: {
  app: App;
  run: Version[];
  before?: Version;
  /** On the release's own page, which needs no link to itself; nor has an app's own version one. */
  here: boolean;
}) {
  const site = useSite();
  const first = run[0],
    last = run.at(-1)!;
  const icons = run.map((v) => app.icons[v.key]);
  const icon = icons[0];
  const old = before && app.icons[before.key];
  const idOf = (i: Icon) => i.bundleId ?? app.bundleId;
  const appVersions = icons.map((i) => i.appVersion).filter(Boolean);
  const ids = [...new Set(icons.map(idOf))];
  return (
    <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 px-1 text-xs">
      {app.kind ? (
        <>
          <dt className="opacity-60">Kind</dt>
          <dd>{site.kinds[app.kind].note}</dd>
        </>
      ) : (
        <>
          <dt className="opacity-60">Bundle ID</dt>
          <dd className="font-mono break-all">
            {was(old && idOf(old), ids.join(", "))}
          </dd>
        </>
      )}
      {icon.origin && (
        <>
          <dt className="opacity-60">Found in</dt>
          <dd>{site.origins[icon.origin]}</dd>
        </>
      )}
      {/* A comparison names its releases under its icons. */}
      {!old && (
        <>
          <dt className="opacity-60">
            {run.length > 1 ? "Releases" : "Release"}
          </dt>
          <dd>
            {run.map((v, i) => (
              <span key={v.key}>
                {i > 0 && ", "}
                {here || app.versions ? (
                  releaseTitle(v)
                ) : (
                  <ReleaseLink version={v} />
                )}
              </span>
            ))}
          </dd>
        </>
      )}
      {icon.since && (
        <>
          <dt className="opacity-60">First in</dt>
          <dd>{icon.since}</dd>
        </>
      )}
      <dt className="opacity-60">App version</dt>
      <dd>
        {was(
          old?.appVersion,
          appVersions.length ? span(appVersions[0], appVersions.at(-1)!) : "—"
        )}
      </dd>
      {run.length === 1 && icon.from && (
        <>
          <dt className="opacity-60">From build</dt>
          <dd>
            {first.brand} {icon.from.version} ({icon.from.build})
          </dd>
        </>
      )}
      {last.year !== first.year && (
        <>
          <dt className="opacity-60">Years</dt>
          <dd>
            {first.year} – {last.year}
          </dd>
        </>
      )}
      <dt className="opacity-60">Size</dt>
      <dd>{was(old && sizeOf(old), sizeOf(icon))}</dd>
      <dt className="opacity-60">Format</dt>
      <dd>{was(old && formatOf(old), formatOf(icon))}</dd>
      {icon.note && (
        <>
          <dt className="opacity-60">Note</dt>
          <dd>{icon.note}</dd>
        </>
      )}
    </dl>
  );
}
