import { CheckIcon } from "@phosphor-icons/react";

import type { DevSource } from "@/lib/dev-registry";

interface Props {
  sources: DevSource[];
  dataBase: string;
  onDataBaseChange: (base: string) => void;
}

export const DevSources = ({ sources, dataBase, onDataBaseChange }: Props) => (
  <div className="mb-2">
    <div className="mb-1 px-1 text-[10px] font-medium tracking-wider text-red-200/75 uppercase">
      Image Source
    </div>
    <div className="space-y-0.5">
      {sources.map((src) => {
        const selected = src.base === dataBase;
        return (
          <button
            key={src.id}
            type="button"
            onClick={() => {
              onDataBaseChange(src.base);
            }}
            className={`flex w-full items-center justify-between gap-2 rounded px-2 py-1.5 text-left transition-colors ${
              selected
                ? "bg-white/20 text-white"
                : "text-white/80 hover:bg-white/10"
            }`}
          >
            <span className="min-w-0">
              <span className="flex items-center gap-1.5 text-xs font-medium">
                <span className="truncate">{src.label}</span>
                <span className="py-0.2 rounded bg-white/15 px-1 font-mono text-[9px] uppercase">
                  {src.kind}
                </span>
              </span>
              <span className="block truncate font-mono text-[10px] text-white/60">
                {src.detail}
              </span>
            </span>
            {selected && (
              <CheckIcon size={14} weight="bold" className="shrink-0" />
            )}
          </button>
        );
      })}
      {sources.length === 0 && (
        <p className="px-2 py-1 text-[11px] text-white/60">
          No sources discovered.
        </p>
      )}
    </div>
  </div>
);
