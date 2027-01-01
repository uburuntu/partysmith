import { defineConfig } from "astro/config";
import sitemap from "@astrojs/sitemap";
export default defineConfig({
  site: "https://partysmith.app", trailingSlash: "never", devToolbar: { enabled: false }, integrations: [sitemap()],
  build: { format: "file", inlineStylesheets: "always" },
  // The next page is fetched while the finger is still on its way.
  prefetch: { prefetchAll: true, defaultStrategy: "hover" },
  // No scripts inside the pages: the Content-Security-Policy in public/_headers forbids them.
  vite: { build: { assetsInlineLimit: 0 } },
});
