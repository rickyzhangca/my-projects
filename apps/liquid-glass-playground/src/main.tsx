// The clock first: everything after it must find it in place.
import "@/clock/install";
import "@/index.css";
import { createRoot } from "react-dom/client";

import { App } from "@/app";
import { exposeLab } from "@/lab/hook";

exposeLab();

const root = document.querySelector("#root");
if (root) {
  createRoot(root).render(<App />);
}
