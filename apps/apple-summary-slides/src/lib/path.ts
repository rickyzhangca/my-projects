import { useLocation } from "react-router";

// The current path without a trailing slash: prerendering renders
// /events/x as /events/x/, and the page must match what the browser hydrates.
export const usePath = () => {
  const { pathname } = useLocation();
  return pathname.length > 1 ? pathname.replace(/\/$/u, "") : pathname;
};
