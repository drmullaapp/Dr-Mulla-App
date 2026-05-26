import { createRoot } from "react-dom/client";
import App from "./App";
import "./index.css";

// ── Service Worker registration ───────────────────────────────────────────────
if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker
      .register(`${import.meta.env.BASE_URL}sw.js`, {
        scope: import.meta.env.BASE_URL,
      })
      .then((reg) => {
        // Check for updates on page focus
        document.addEventListener("visibilitychange", () => {
          if (document.visibilityState === "visible") reg.update();
        });
      })
      .catch(() => {
        // SW registration failure is non-fatal — app still works online
      });
  });
}

createRoot(document.getElementById("root")!).render(<App />);
