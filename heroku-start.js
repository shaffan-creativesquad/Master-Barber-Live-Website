import { createServer } from "node:http";
import { Readable } from "node:stream";
import { createReadStream, statSync } from "node:fs";
import { join, extname } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = fileURLToPath(new URL(".", import.meta.url));
const PUBLIC_DIR = join(__dirname, ".output/public");

const MIME = {
  ".js": "application/javascript",
  ".mjs": "application/javascript",
  ".css": "text/css",
  ".html": "text/html",
  ".json": "application/json",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
  ".ttf": "font/ttf",
};

// Nitro cloudflare-module build output — exports default { fetch(req, env, ctx) }
const { default: worker } = await import("./.output/server/index.mjs");

const PORT = process.env.PORT || 3000;

createServer(async (req, res) => {
  // Serve static files from .output/public first
  const urlPath = req.url.split("?")[0];
  const filePath = join(PUBLIC_DIR, urlPath);
  try {
    const stat = statSync(filePath);
    if (stat.isFile()) {
      const mime = MIME[extname(filePath)] || "application/octet-stream";
      res.setHeader("Content-Type", mime);
      res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
      createReadStream(filePath).pipe(res);
      return;
    }
  } catch {
    // Not a static file — fall through to SSR
  }

  // SSR via Cloudflare Worker adapter
  try {
    const proto = req.headers["x-forwarded-proto"] || "http";
    const host = req.headers["x-forwarded-host"] || req.headers.host || "localhost";
    const url = `${proto}://${host}${req.url}`;

    const headers = new Headers();
    for (const [key, val] of Object.entries(req.headers)) {
      if (!val) continue;
      if (Array.isArray(val)) val.forEach((v) => headers.append(key, v));
      else headers.set(key, val);
    }

    const body =
      req.method === "GET" || req.method === "HEAD"
        ? null
        : Readable.toWeb(req);

    const request = new Request(url, {
      method: req.method,
      headers,
      body,
      ...(body ? { duplex: "half" } : {}),
    });

    const ctx = { waitUntil: (p) => p, passThroughOnException: () => {} };
    const response = await worker.fetch(request, process.env, ctx);

    res.statusCode = response.status;
    response.headers.forEach((v, k) => res.setHeader(k, v));

    if (response.body) {
      const reader = response.body.getReader();
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        res.write(value);
      }
    }
  } catch (err) {
    console.error("[server error]", err);
    res.statusCode = 500;
    res.write("Internal Server Error");
  }
  res.end();
}).listen(PORT, "0.0.0.0", () => {
  console.log(`Server running on port ${PORT}`);
});
