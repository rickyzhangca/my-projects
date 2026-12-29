import { useEffect, useMemo } from "react";

import { setHead } from "./head";
import type { Head } from "./head";

let mounted = 0;
const nextOrder = () => {
  mounted += 1;
  return mounted;
};

/**
 * Sets the title and meta tags while the component is on the page. A page
 * inside another wins: it renders after it, so it gets the higher order.
 */
export const useHead = (head: Head) => {
  const order = useMemo(() => nextOrder(), []);
  // Compared by content, so callers need not keep the object.
  const content = JSON.stringify(head);
  useEffect(
    () => setHead(order, JSON.parse(content) as Head),
    [order, content]
  );
};
