import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import tsconfigPaths from "vite-tsconfig-paths";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import { nitro } from "nitro/vite";
import { readFileSync } from "node:fs";

// The version, baked in at build time: the dashboard compares it with the
// latest release. Read here so package.json itself never reaches the browser.
const { version } = JSON.parse(readFileSync(new URL("./package.json", import.meta.url), "utf8"));

// Netlify sets NETLIFY=true during its builds. There the Netlify preset is used
// (static files in `dist/`, the SSR function in `.netlify/functions-internal/`);
// everywhere else the Vercel preset stays the default. Netlify's netlify.toml
// headers never reach SSR pages, so the headers from vercel.json are repeated
// here as route rules: Nitro adds them to every server response and writes them
// to `dist/_headers` for static files. Keep the two lists in sync.
const onNetlify = process.env.NETLIFY === "true";
const privateHeaders = {
  "X-Robots-Tag": "noindex, nofollow",
  "Cache-Control": "private, no-store",
};
const netlifyRouteRules = {
  "/**": {
    headers: {
      "X-Content-Type-Options": "nosniff",
      "Referrer-Policy": "strict-origin-when-cross-origin",
      "X-Frame-Options": "DENY",
      "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
      "Content-Security-Policy":
        "frame-ancestors 'none'; base-uri 'self'; object-src 'none'; form-action 'self'; upgrade-insecure-requests",
      "Cross-Origin-Opener-Policy": "same-origin",
    },
  },
  "/sw.js": { headers: { "Cache-Control": "public, max-age=0, must-revalidate" } },
  ...Object.fromEntries(
    ["/admin", "/login", "/setup"].flatMap((p) => [
      [p, { headers: privateHeaders }],
      [`${p}/**`, { headers: privateHeaders }],
    ]),
  ),
};

// https://vite.dev/config/
export default defineConfig({
  define: { __APP_VERSION__: JSON.stringify(version) },
  plugins: [
    tanstackStart({
      router: { entry: "router.tsx" },
    }),
    nitro(onNetlify ? { preset: "netlify", routeRules: netlifyRouteRules } : { preset: "vercel" }),
    react(),
    tailwindcss(),
    tsconfigPaths(),
  ],
  server: {
    port: 8080,
    // Bind to the LAN so the storefront can be opened on a phone over the same
    // Wi-Fi — the only realistic way to judge an Arabic RTL storefront, since
    // the whole design targets mobile. Dev only; the built output is unaffected.
    host: true,
    strictPort: true,
  },
  build: {
    // Product imagery dominates the page. Keep the initial payload small:
    // the storefront budget is 1.5 MB total, enforced in the a11y/perf gate.
    chunkSizeWarningLimit: 700,
  },
});
