import { createServer } from "node:http";
import { Readable } from "node:stream";

// Nitro cloudflare-module build output — exports default { fetch(req, env, ctx) }
const { default: worker } = await import("./.output/server/index.mjs");

const PORT = process.env.PORT || 3000;

createServer(async (req, res) => {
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
