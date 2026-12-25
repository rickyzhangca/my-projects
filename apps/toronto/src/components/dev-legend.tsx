import { METHOD_STYLES, SEAM_STYLE } from "@/lib/dev-methods";
import type { ParsedRegistry } from "@/lib/dev-registry";

export const DevLegend = ({
  registry,
}: {
  registry: ParsedRegistry | null;
}) => (
  <div className="mt-2 rounded bg-black/25 px-2 py-1.5">
    <div className="space-y-1">
      {METHOD_STYLES.filter((m) => (registry?.counts[m.id] ?? 0) > 0).map(
        (m) => (
          <div
            key={m.id}
            className="flex items-center justify-between text-[11px] text-white/85"
          >
            <span className="flex items-center gap-1.5">
              <span
                className="inline-block size-2.5 rounded-xs"
                style={{ backgroundColor: m.swatch }}
              />
              <span>{m.label}</span>
            </span>
            <span className="font-mono text-[10px] text-white/60">
              {registry?.counts[m.id].toLocaleString()}
            </span>
          </div>
        )
      )}
      {registry && registry.seamCount > 0 && (
        <div className="flex items-center justify-between text-[11px] text-white/85">
          <span className="flex items-center gap-1.5">
            <span
              className="inline-block h-1.5 w-2.5 rounded-xs"
              style={{ backgroundColor: SEAM_STYLE.swatch }}
            />
            <span>{SEAM_STYLE.label}</span>
          </span>
          <span className="font-mono text-[10px] text-white/60">
            {registry.seamCount.toLocaleString()}
          </span>
        </div>
      )}
      {!registry && (
        <p className="text-[10px] text-white/60">
          Loading data/next-registry.json…
        </p>
      )}
    </div>
  </div>
);
