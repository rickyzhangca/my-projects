import { InfoIcon } from "@phosphor-icons/react";

import { MapPopover } from "@/components/map-popover";

const link = "underline underline-offset-2";

const infoIcon = (open: boolean) => (
  <InfoIcon size="1.36em" weight={open ? "fill" : "regular"} aria-hidden />
);

export const MapAttribution = () => (
  <MapPopover
    label="Map attribution"
    align="start"
    triggerClassName="map-control-surface absolute bottom-[max(0.5rem,env(safe-area-inset-bottom))] left-[max(0.5rem,env(safe-area-inset-left))] z-10 grid size-[calc(1.5em+0.5rem)] place-items-center text-[11px] text-white/60 outline-none hover:text-white focus-visible:ring-1 focus-visible:ring-white/70 data-popup-open:text-white"
    popupClassName="map-control-surface w-72 px-3 py-2 text-xs leading-relaxed text-white/90 outline-none"
    trigger={infoIcon}
  >
    <h2 className="mb-2 text-sm font-semibold text-white">Map attribution</h2>
    <ul className="space-y-1.5">
      <li>3D data &copy; Google</li>
      <li>
        Street map &copy;{" "}
        <a className={link} href="https://www.openstreetmap.org/copyright">
          OpenStreetMap contributors
        </a>
      </li>
      <li>Bathymetry: Canadian Hydrographic Service (NONNA-10)</li>
      <li>
        Terrain: Natural Resources Canada (MRDEM-30),{" "}
        <a
          className={link}
          href="https://open.canada.ca/en/open-government-licence-canada"
        >
          Open Government Licence &ndash; Canada
        </a>
      </li>
      <li>
        Transit: TTC schedules via Toronto Open Data,{" "}
        <a className={link} href="https://open.toronto.ca/open-data-licence/">
          Open Government Licence &ndash; Toronto
        </a>
        ; GO Transit and UP Express schedules via Metrolinx,{" "}
        <a
          className={link}
          href="https://assets.metrolinx.com/image/upload/v1663237565/Documents/Metrolinx/Open-Government-Licence-Ontario-Metrolinx.pdf"
        >
          Open Government Licence &ndash; Ontario &ndash; Metrolinx
        </a>
      </li>
      <li>
        Municipal boundaries: Ontario GeoHub. Contains information licensed
        under the{" "}
        <a
          className={link}
          href="https://www.ontario.ca/page/open-government-licence-ontario"
        >
          Open Government Licence &ndash; Ontario
        </a>
        .
      </li>
    </ul>
  </MapPopover>
);
