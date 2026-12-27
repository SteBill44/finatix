import { createRoot } from "react-dom/client";
import { z } from "zod";
import App from "./App.tsx";
import "./index.css";
import { setupGlobalErrorHandlers } from "./lib/errorTracking";
import { enforceCanonicalHost } from "./lib/canonicalHost";
import { refuseForeignFrame } from "./lib/frameGuard";

// Zod's JIT probes `new Function`, which strict CSPs report even when the throw is caught.
z.config({ jitless: true });

// Redirect alternate hosts to the canonical domain before rendering
enforceCanonicalHost();

// Initialize global error handlers for production monitoring
setupGlobalErrorHandlers();

const root = document.getElementById("root")!;

// The live site does not run inside another site's frame (clickjacking)
if (!refuseForeignFrame(root)) {
  createRoot(root).render(<App />);
}
