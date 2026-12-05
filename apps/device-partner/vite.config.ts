import path from "node:path";
import react from "@vitejs/plugin-react-swc";
import { componentTagger } from "lovable-tagger";
import { defineConfig } from "vite";

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => ({
  server: {
    host: "::",
    port: 3004,
    strictPort: true,
    hmr: { overlay: false },
  },
  plugins: [
    react(),
    mode === "development" && componentTagger(),
  ].filter(Boolean),
  resolve: {
    alias: {
      "@/components/shadcn": path.resolve(
        __dirname,
        "../../packages/reusables/src/components/shadcn",
      ),
      "@/lib/exportTable": path.resolve(
        __dirname,
        "./src/shared/utils/csv.ts",
      ),
      "@/lib/utils": path.resolve(
        __dirname,
        "../../packages/reusables/src/lib/utils.ts",
      ),
      "@": path.resolve(
        __dirname,
        "./src",
      ),
    },
    // Prevent duplicate React/react-query instances causing hooks/QueryClient errors
    dedupe: [
      "react",
      "react-dom",
      "react/jsx-runtime",
      "zustand",
      "@tanstack/react-query",
    ],
  },
  preview: {
    host: true, // allow binding on 0.0.0.0
    port: 6176,
    allowedHosts: [
      "appdemo.truckmoov.com",
      ".truckmoov.com", // allows any subdomain under truckmoov.com
    ],
  },
}));
