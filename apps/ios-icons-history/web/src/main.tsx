import { IconHistory } from "@my-projects/icon-history";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";

import "./index.css";
import { site } from "./site.ts";

const root = document.querySelector("#root");
if (root) {
  createRoot(root).render(
    <StrictMode>
      <IconHistory site={site} />
    </StrictMode>
  );
}
