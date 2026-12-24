import { GlassTabs } from "@my-projects/liquid-glass/glass-tabs";

import { type Icon, imageFor, STYLES } from "../../lib/catalog.ts";

// The glass over the icons bends them only at its rim, and is unlit: the kit's lights are white and
// washed the icons out, worst on the dark row. It gives as it moves, as a drop would.
const LENS = {
  even: true,
  light: false,
  stretch: 1,
};

// The light styles in one row, the dark ones in the next: each GlassTabs, whose glass slides
// to the chosen one (which bends the icons under it), made to hold icons (rounded
// square cells, so the glass is square too, and no gaps) on a plate as light or as dark as
// its icons. Only the row with the shown style has a selection.
export function StyleTabs({
  icon,
  shown,
  onShow,
}: {
  icon: Icon;
  shown: string;
  onShow: (style: string) => void;
}) {
  const styles = STYLES.filter(
    (st) => st.value === "light" || icon.variants?.[st.value]
  );
  if (styles.length < 2) return null;
  return (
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
            onValueChange={onShow}
            size="lg"
            lens={LENS}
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
            className={`rounded-smooth-14 [&_[data-glass-highlight]]:!rounded-smooth-12 [&_[role=radio]]:!rounded-smooth-12 !gap-0 !p-0.5 [&_[role=radio]]:!h-10 [&_[role=radio]]:!px-1 ${dark ? "!bg-neutral-800" : ""}`}
          />
        );
      })}
    </div>
  );
}
