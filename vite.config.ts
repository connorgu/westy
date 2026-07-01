import react from "@vitejs/plugin-react";
import { defineConfig, loadEnv } from "vite";

// The Foursquare Places API has no browser CORS, so we proxy it through the dev
// server: the browser calls same-origin /fsq/*, Vite forwards to Foursquare
// server-side with the key attached (key never reaches the client bundle).
// In production, replace this with an equivalent serverless proxy (see OWNER-SETUP.md).
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");
  const key = env.VITE_PLACES_KEY;
  return {
    plugins: [react()],
    server: {
      host: true,
      port: 5173,
      proxy: key
        ? {
            "/fsq": {
              target: "https://places-api.foursquare.com",
              changeOrigin: true,
              rewrite: (p) => p.replace(/^\/fsq/, ""),
              configure: (proxy) => {
                proxy.on("proxyReq", (proxyReq) => {
                  proxyReq.setHeader("Authorization", `Bearer ${key}`);
                  proxyReq.setHeader("X-Places-Api-Version", "2025-06-17");
                  proxyReq.setHeader("Accept", "application/json");
                });
              },
            },
          }
        : undefined,
    },
  };
});
