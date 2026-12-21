import { defineConfig } from "vite";
import { VitePWA } from "vite-plugin-pwa";
export default defineConfig({
  base: "./",
  plugins: [
    VitePWA({
      registerType: "autoUpdate",
      manifest: {
        name: "Chaskiboom Chess Tutor",
        short_name: "Chaskiboom",
        lang: "es-AR",
        theme_color: "#0e1116",
        background_color: "#0e1116",
        display: "standalone",
        icons: [192, 512].map((n) => ({
          src: n + ".png",
          sizes: n + "x" + n,
          type: "image/png",
        })),
      },
      workbox: {
        globPatterns: ["**/*.{js,css,html,svg,png,woff2,wasm,txt}"],
        maximumFileSizeToCacheInBytes: 9000000,
      },
    }),
  ],
});
