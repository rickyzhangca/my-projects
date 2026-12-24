import { IconHistory } from "@my-projects/icon-history";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";

import "./index.css";
import { site } from "./site.ts";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <IconHistory site={site} />
  </StrictMode>
);
