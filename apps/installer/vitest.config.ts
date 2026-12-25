import path from "node:path";
import react from "@vitejs/plugin-react-swc";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [react()],
  test: {
    environment: "jsdom",
    globals: true,
    env: { VITE_BACKEND_URL: "http://api.test" },
    setupFiles: ["./src/test/setup.ts"],
    include: ["src/**/*.{test,spec}.{ts,tsx}"],
  },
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
    // As in vite.config.ts: packages/api would otherwise load its own React.
    dedupe: [
      "react",
      "react-dom",
      "react/jsx-runtime",
      "zustand",
      "@tanstack/react-query",
    ],
  },
});
