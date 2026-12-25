import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import path from "path";

// Vite's default SPA fallback skips paths containing dots (e.g. /symbol/heart.fill or /symbol/10.arrow.trianglehead.counterclockwise).
function spaAppRouteFallback() {
  const rewrite = (
    req: { url?: string; method?: string; headers?: { accept?: string } },
    _res: unknown,
    next: () => void
  ) => {
    const url = req.url ?? "";
    const acceptsHtml = (req.headers?.accept ?? "").includes("text/html");
    if (
      req.method === "GET" &&
      acceptsHtml &&
      (url === "/library" ||
        url.startsWith("/library?") ||
        url.startsWith("/symbol/") ||
        url.startsWith("/category/"))
    ) {
      req.url = "/index.html";
    }
    next();
  };
  return {
    name: "spa-app-route-fallback",
    configureServer(server: { middlewares: { use: (fn: typeof rewrite) => void } }) {
      server.middlewares.use(rewrite);
    },
    configurePreviewServer(server: { middlewares: { use: (fn: typeof rewrite) => void } }) {
      server.middlewares.use(rewrite);
    },
  };
}

export default defineConfig({
  plugins: [react(), spaAppRouteFallback()],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
  test: {
    environment: "jsdom",
    globals: true,
    setupFiles: ["./src/__tests__/setup.ts"],
    css: false,
  },
});
