import { useCallback, useState } from "react";

import { flip } from "./navigation.ts";

/** Collapsed sidebar sections, remembered between visits. A search opens all. */
export const useCollapsed = () => {
  const [collapsed, setCollapsed] = useState<Set<string>>(() => {
    const shut = new Set<string>(
      JSON.parse(localStorage.getItem("collapsed") ?? "[]")
    );
    // The current release's others start shut, once; after that the choice is remembered.
    if (!localStorage.getItem("others-seen")) {
      shut.add("Current others");
      localStorage.setItem("others-seen", "1");
      localStorage.setItem("collapsed", JSON.stringify([...shut]));
    }
    // So do the sections of what no one opens.
    if (!localStorage.getItem("system-seen")) {
      for (const name of ["all/System", "all/Developer"]) shut.add(name);
      localStorage.setItem("system-seen", "1");
      localStorage.setItem("collapsed", JSON.stringify([...shut]));
    }
    return shut;
  });
  // Stable, so the memoised sections below don't re-render for want of it.
  const toggle = useCallback(
    (name: string) => flip(setCollapsed, "collapsed")(name),
    []
  );
  return { collapsed, toggle };
};
