"use no memo";

import { lazy, useEffect, useState } from "react";

import { whenPageIdle } from "@/hooks/page-idle";
import { detach } from "@/lib/detach";

const loadSwagLabel = () =>
  import("./swag-label").then((module) => ({ default: module.SwagLabel }));
export const SwagLabel = lazy(loadSwagLabel);

export function useSwagLabelReady(isExpanded: boolean) {
  const [labelsReady, setLabelsReady] = useState(false);
  useEffect(() => {
    if (!isExpanded || labelsReady) {
      return;
    }
    let active = true;
    const show = () => {
      if (active) {
        setLabelsReady(true);
      }
    };
    detach("Swag labels", loadSwagLabel().then(show));
    return () => {
      active = false;
    };
  }, [isExpanded, labelsReady]);
  useEffect(() => {
    if (labelsReady) {
      return;
    }
    let active = true;
    const show = () => {
      if (active) {
        setLabelsReady(true);
      }
    };
    detach("Swag labels", whenPageIdle().then(loadSwagLabel).then(show));
    return () => {
      active = false;
    };
  }, [labelsReady]);
  return labelsReady;
}
