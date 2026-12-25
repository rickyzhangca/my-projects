import { StrictMode } from "react";
import { createRoot } from "react-dom/client";

import App from "@/app";

import "@/index.css";

// After a deploy, an open page can ask for code chunks that are gone: reload once to get the new build.
const RELOADED = "reloaded-for-new-build";
window.addEventListener("vite:preloadError", (e) => {
  try {
    if ((sessionStorage.getItem(RELOADED) ?? "") !== "") {
      return;
    }
    sessionStorage.setItem(RELOADED, "1");
  } catch {
    return;
  }
  e.preventDefault();
  location.reload();
});
setTimeout(() => {
  try {
    sessionStorage.removeItem(RELOADED);
  } catch {
    // (storage blocked: nothing was stored)
  }
}, 10_000);

const root = document.querySelector("#root");
if (!root) {
  throw new Error("No #root element");
}
createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>
);
