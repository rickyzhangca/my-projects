import { Navigate } from "react-router";

import { siteMeta } from "@/lib/meta";

// The home page is the list of all slides. The refresh moves visitors on
// before the app loads; Navigate covers client-side visits.
export const meta = () => [
  ...siteMeta(),
  { content: "0; url=/all", httpEquiv: "refresh" },
];

export default function HomeRoute() {
  return <Navigate replace to="/all" />;
}
