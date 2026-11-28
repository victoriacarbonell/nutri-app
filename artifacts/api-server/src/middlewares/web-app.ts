import { existsSync } from "node:fs";
import path from "node:path";
import express, { type Express } from "express";
import { WEB_DIST_DIR } from "../lib/paths";
import { logger } from "../lib/logger";

// In production the API also serves the built front end, so the whole app
// lives on one HTTPS origin: the session cookie works without CORS and there's
// a single service to deploy. In development Vite serves the front end and
// this does nothing, because there's no build.
export function serveWebApp(app: Express): void {
  const indexHtml = path.join(WEB_DIST_DIR, "index.html");
  if (!existsSync(indexHtml)) {
    logger.info({ dir: WEB_DIST_DIR }, "No front-end build found; not serving the web app");
    return;
  }

  app.use(
    express.static(WEB_DIST_DIR, {
      index: false,
      setHeaders(res, filePath) {
        const name = path.basename(filePath);
        if (filePath.includes(`${path.sep}assets${path.sep}`)) {
          // Vite fingerprints these files, so they can be cached forever.
          res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
        } else if (name === "sw.js" || name.startsWith("workbox-") || name === "manifest.webmanifest") {
          // Must be revalidated, or the PWA would never pick up a new version.
          res.setHeader("Cache-Control", "no-cache");
        }
      },
    }),
  );

  // SPA fallback: any other GET outside /api returns index.html and the
  // client-side router takes over (e.g. a reload on /calendario).
  app.use((req, res, next) => {
    if (req.method !== "GET" || req.path.startsWith("/api/") || req.path === "/api") return next();
    res.setHeader("Cache-Control", "no-cache");
    res.sendFile(indexHtml);
  });

  logger.info({ dir: WEB_DIST_DIR }, "Serving the web app");
}
