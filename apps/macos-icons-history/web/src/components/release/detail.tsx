import { PopoverClose, PopoverTitle } from "@ui-sdk/react/popover";
import { useState } from "react";

import { GlassTabs } from "@/components/icon-popover/glass-tabs";
import {
  type Version,
  KIND_NOTE,
  ORIGIN_NOTE,
  type App,
  STYLES,
  styleOf,
  imageFor,
  SOURCE_LABEL,
} from "@/lib/catalog";
import { releaseTitle } from "@/lib/names";
import { followLink } from "@/lib/navigation";
import { releaseSlug } from "@/lib/releases";
import { span } from "@/lib/runs";

export function Detail({ app, run }: { app: App; run: Version[] }) {
  const [shown, setShown] = useState("light");
  const first = run[0],
    last = run.at(-1)!;
  const icons = run.map((v) => app.icons[v.key]);
  const icon = icons[0];
  const styles = STYLES.filter(
    (st) => st.value === "light" || icon.variants?.[st.value]
  );
  const current = imageFor(icon, shown);
  const appVersions = icons.map((i) => i.appVersion).filter(Boolean);
  const ids = [...new Set(icons.map((i) => i.bundleId ?? app.bundleId))];
  return (
    <>
      <div
        data-hero-box=""
        className={`relative isolate aspect-square rounded-2xl p-5 before:absolute before:inset-0 before:-z-10 before:rounded-[inherit] before:opacity-(--glass-out) before:transition-colors ${styleOf(shown).dark ? "before:bg-neutral-800" : "before:bg-black/[0.03]"}`}
      >
        <img
          data-glass-hero=""
          key={current.thumb}
          src={`${import.meta.env.BASE_URL}${current.thumb}`}
          alt={`${app.name}, ${styleOf(shown).label}`}
          className="size-full object-contain"
          style={icon.px <= 48 ? { imageRendering: "pixelated" } : undefined}
        />
      </div>
      {/* The light styles in one row, the dark ones in the next: each GlassTabs, whose glass slides
          to the chosen one (the fork, which bends the icons under it), made to hold icons (rounded
          square cells, so the glass is square too, and no gaps) on a plate as light or as dark as
          its icons. Only the row with the shown style has a selection. */}
      {styles.length > 1 && (
        // As close to the picture as the rows are to each other: -mt-2 takes the column's gap-3 to gap-1.
        <div className="-mt-2 flex flex-col items-center gap-1">
          {[false, true].map((dark) => {
            const row = styles.filter((st) => st.dark === dark);
            if (!row.length) return null;
            return (
              <GlassTabs
                key={`${dark}`}
                aria-label={dark ? "Dark styles" : "Light styles"}
                value={row.some((st) => st.value === shown) ? shown : null}
                onValueChange={setShown}
                size="lg"
                options={row.map((st) => ({
                  value: st.value,
                  "aria-label": st.label,
                  label: null,
                  icon: (
                    <img
                      src={`${import.meta.env.BASE_URL}${imageFor(icon, st.value).thumb}`}
                      alt=""
                      title={st.label}
                      className="size-8 object-contain"
                    />
                  ),
                }))}
                highlightClassName={dark ? "bg-neutral-600" : "bg-white"}
                className={`!gap-0 rounded-[14px] !p-0.5 [&_[data-glass-highlight]]:!rounded-xl [&_[role=radio]]:!h-10 [&_[role=radio]]:!rounded-xl [&_[role=radio]]:!px-1 ${dark ? "!bg-neutral-800" : ""}`}
              />
            );
          })}
        </div>
      )}
      <PopoverTitle className="px-1 text-base font-semibold tracking-tight">
        {app.name}
      </PopoverTitle>
      <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 px-1 text-xs">
        {app.kind ? (
          <>
            <dt className="opacity-60">Kind</dt>
            <dd>{KIND_NOTE[app.kind]}</dd>
          </>
        ) : (
          <>
            <dt className="opacity-60">Bundle ID</dt>
            <dd className="font-mono break-all">{ids.join(", ")}</dd>
          </>
        )}
        {icon.origin && (
          <>
            <dt className="opacity-60">Found in</dt>
            <dd>{ORIGIN_NOTE[icon.origin]}</dd>
          </>
        )}
        <dt className="opacity-60">
          {run.length > 1 ? "Releases" : "Release"}
        </dt>
        <dd>
          {run.map((v, i) => (
            <span key={v.key}>
              {i > 0 && ", "}
              <a
                href={`/${releaseSlug(v)}/`}
                onClick={followLink}
                className="rounded-sm text-blue-600 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-blue-500 in-data-[glass-tone=dark]:text-blue-400"
              >
                {releaseTitle(v)}
              </a>
            </span>
          ))}
        </dd>
        <dt className="opacity-60">App version</dt>
        <dd>
          {appVersions.length ? span(appVersions[0], appVersions.at(-1)!) : "—"}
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
        <dd>
          {icon.px} × {icon.px} px
        </dd>
        <dt className="opacity-60">Format</dt>
        <dd>{SOURCE_LABEL[icon.source] ?? icon.source}</dd>
      </dl>
      <div className="flex">
        <PopoverClose className="inline-flex h-10 flex-1 cursor-pointer items-center justify-center rounded-full bg-black/5 px-5 text-sm font-semibold transition-[background-color,scale] duration-150 outline-none select-none hover:bg-black/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-500 active:scale-[0.97]">
          Close
        </PopoverClose>
      </div>
    </>
  );
}
