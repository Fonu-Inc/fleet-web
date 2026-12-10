// vite.config.ts
import path from "node:path";
import react from "file:///private/tmp/claude-501/s/733250652940/scratchpad/wt/w4-web/node_modules/.pnpm/@vitejs+plugin-react-swc@3.11.0_@swc+helpers@0.5.23_vite@5.4.21_@types+node@22.19.19_lightningcss@1.33.0_/node_modules/@vitejs/plugin-react-swc/index.js";
import { componentTagger } from "file:///private/tmp/claude-501/s/733250652940/scratchpad/wt/w4-web/node_modules/.pnpm/lovable-tagger@1.3.0_vite@5.4.21_@types+node@22.19.19_lightningcss@1.33.0__yaml@2.9.0/node_modules/lovable-tagger/dist/index.js";
import { defineConfig } from "file:///private/tmp/claude-501/s/733250652940/scratchpad/wt/w4-web/node_modules/.pnpm/vite@5.4.21_@types+node@22.19.19_lightningcss@1.33.0/node_modules/vite/dist/node/index.js";
var __vite_injected_original_dirname = "/private/tmp/claude-501/s/733250652940/scratchpad/wt/w4-web/apps/installer";
var vite_config_default = defineConfig(({ mode }) => ({
  server: {
    host: "::",
    port: 3003,
    strictPort: true,
    hmr: { overlay: false }
  },
  plugins: [
    react(),
    mode === "development" && componentTagger()
  ].filter(Boolean),
  resolve: {
    alias: {
      "@/components/shadcn": path.resolve(
        __vite_injected_original_dirname,
        "../../packages/reusables/src/components/shadcn"
      ),
      "@/lib/exportTable": path.resolve(
        __vite_injected_original_dirname,
        "./src/shared/utils/csv.ts"
      ),
      "@/lib/utils": path.resolve(
        __vite_injected_original_dirname,
        "../../packages/reusables/src/lib/utils.ts"
      ),
      "@": path.resolve(
        __vite_injected_original_dirname,
        "./src"
      )
    },
    // Prevent duplicate React/react-query instances causing hooks/QueryClient errors
    dedupe: [
      "react",
      "react-dom",
      "react/jsx-runtime",
      "zustand",
      "@tanstack/react-query"
    ]
  },
  preview: {
    host: true,
    // allow binding on 0.0.0.0
    port: 6175,
    allowedHosts: [
      "appdemo.truckmoov.com",
      ".truckmoov.com"
      // allows any subdomain under truckmoov.com
    ]
  }
}));
export {
  vite_config_default as default
};
//# sourceMappingURL=data:application/json;base64,ewogICJ2ZXJzaW9uIjogMywKICAic291cmNlcyI6IFsidml0ZS5jb25maWcudHMiXSwKICAic291cmNlc0NvbnRlbnQiOiBbImNvbnN0IF9fdml0ZV9pbmplY3RlZF9vcmlnaW5hbF9kaXJuYW1lID0gXCIvcHJpdmF0ZS90bXAvY2xhdWRlLTUwMS9zLzczMzI1MDY1Mjk0MC9zY3JhdGNocGFkL3d0L3c0LXdlYi9hcHBzL2luc3RhbGxlclwiO2NvbnN0IF9fdml0ZV9pbmplY3RlZF9vcmlnaW5hbF9maWxlbmFtZSA9IFwiL3ByaXZhdGUvdG1wL2NsYXVkZS01MDEvcy83MzMyNTA2NTI5NDAvc2NyYXRjaHBhZC93dC93NC13ZWIvYXBwcy9pbnN0YWxsZXIvdml0ZS5jb25maWcudHNcIjtjb25zdCBfX3ZpdGVfaW5qZWN0ZWRfb3JpZ2luYWxfaW1wb3J0X21ldGFfdXJsID0gXCJmaWxlOi8vL3ByaXZhdGUvdG1wL2NsYXVkZS01MDEvcy83MzMyNTA2NTI5NDAvc2NyYXRjaHBhZC93dC93NC13ZWIvYXBwcy9pbnN0YWxsZXIvdml0ZS5jb25maWcudHNcIjtpbXBvcnQgcGF0aCBmcm9tIFwibm9kZTpwYXRoXCI7XG5pbXBvcnQgcmVhY3QgZnJvbSBcIkB2aXRlanMvcGx1Z2luLXJlYWN0LXN3Y1wiO1xuaW1wb3J0IHsgY29tcG9uZW50VGFnZ2VyIH0gZnJvbSBcImxvdmFibGUtdGFnZ2VyXCI7XG5pbXBvcnQgeyBkZWZpbmVDb25maWcgfSBmcm9tIFwidml0ZVwiO1xuXG4vLyBodHRwczovL3ZpdGVqcy5kZXYvY29uZmlnL1xuZXhwb3J0IGRlZmF1bHQgZGVmaW5lQ29uZmlnKCh7IG1vZGUgfSkgPT4gKHtcbiAgc2VydmVyOiB7XG4gICAgaG9zdDogXCI6OlwiLFxuICAgIHBvcnQ6IDMwMDMsXG4gICAgc3RyaWN0UG9ydDogdHJ1ZSxcbiAgICBobXI6IHsgb3ZlcmxheTogZmFsc2UgfSxcbiAgfSxcbiAgcGx1Z2luczogW1xuICAgIHJlYWN0KCksXG4gICAgbW9kZSA9PT0gXCJkZXZlbG9wbWVudFwiICYmIGNvbXBvbmVudFRhZ2dlcigpLFxuICBdLmZpbHRlcihCb29sZWFuKSxcbiAgcmVzb2x2ZToge1xuICAgIGFsaWFzOiB7XG4gICAgICBcIkAvY29tcG9uZW50cy9zaGFkY25cIjogcGF0aC5yZXNvbHZlKFxuICAgICAgICBfX2Rpcm5hbWUsXG4gICAgICAgIFwiLi4vLi4vcGFja2FnZXMvcmV1c2FibGVzL3NyYy9jb21wb25lbnRzL3NoYWRjblwiLFxuICAgICAgKSxcbiAgICAgIFwiQC9saWIvZXhwb3J0VGFibGVcIjogcGF0aC5yZXNvbHZlKFxuICAgICAgICBfX2Rpcm5hbWUsXG4gICAgICAgIFwiLi9zcmMvc2hhcmVkL3V0aWxzL2Nzdi50c1wiLFxuICAgICAgKSxcbiAgICAgIFwiQC9saWIvdXRpbHNcIjogcGF0aC5yZXNvbHZlKFxuICAgICAgICBfX2Rpcm5hbWUsXG4gICAgICAgIFwiLi4vLi4vcGFja2FnZXMvcmV1c2FibGVzL3NyYy9saWIvdXRpbHMudHNcIixcbiAgICAgICksXG4gICAgICBcIkBcIjogcGF0aC5yZXNvbHZlKFxuICAgICAgICBfX2Rpcm5hbWUsXG4gICAgICAgIFwiLi9zcmNcIixcbiAgICAgICksXG4gICAgfSxcbiAgICAvLyBQcmV2ZW50IGR1cGxpY2F0ZSBSZWFjdC9yZWFjdC1xdWVyeSBpbnN0YW5jZXMgY2F1c2luZyBob29rcy9RdWVyeUNsaWVudCBlcnJvcnNcbiAgICBkZWR1cGU6IFtcbiAgICAgIFwicmVhY3RcIixcbiAgICAgIFwicmVhY3QtZG9tXCIsXG4gICAgICBcInJlYWN0L2pzeC1ydW50aW1lXCIsXG4gICAgICBcInp1c3RhbmRcIixcbiAgICAgIFwiQHRhbnN0YWNrL3JlYWN0LXF1ZXJ5XCIsXG4gICAgXSxcbiAgfSxcbiAgcHJldmlldzoge1xuICAgIGhvc3Q6IHRydWUsIC8vIGFsbG93IGJpbmRpbmcgb24gMC4wLjAuMFxuICAgIHBvcnQ6IDYxNzUsXG4gICAgYWxsb3dlZEhvc3RzOiBbXG4gICAgICBcImFwcGRlbW8udHJ1Y2ttb292LmNvbVwiLFxuICAgICAgXCIudHJ1Y2ttb292LmNvbVwiLCAvLyBhbGxvd3MgYW55IHN1YmRvbWFpbiB1bmRlciB0cnVja21vb3YuY29tXG4gICAgXSxcbiAgfSxcbn0pKTtcbiJdLAogICJtYXBwaW5ncyI6ICI7QUFBZ1osT0FBTyxVQUFVO0FBQ2phLE9BQU8sV0FBVztBQUNsQixTQUFTLHVCQUF1QjtBQUNoQyxTQUFTLG9CQUFvQjtBQUg3QixJQUFNLG1DQUFtQztBQU16QyxJQUFPLHNCQUFRLGFBQWEsQ0FBQyxFQUFFLEtBQUssT0FBTztBQUFBLEVBQ3pDLFFBQVE7QUFBQSxJQUNOLE1BQU07QUFBQSxJQUNOLE1BQU07QUFBQSxJQUNOLFlBQVk7QUFBQSxJQUNaLEtBQUssRUFBRSxTQUFTLE1BQU07QUFBQSxFQUN4QjtBQUFBLEVBQ0EsU0FBUztBQUFBLElBQ1AsTUFBTTtBQUFBLElBQ04sU0FBUyxpQkFBaUIsZ0JBQWdCO0FBQUEsRUFDNUMsRUFBRSxPQUFPLE9BQU87QUFBQSxFQUNoQixTQUFTO0FBQUEsSUFDUCxPQUFPO0FBQUEsTUFDTCx1QkFBdUIsS0FBSztBQUFBLFFBQzFCO0FBQUEsUUFDQTtBQUFBLE1BQ0Y7QUFBQSxNQUNBLHFCQUFxQixLQUFLO0FBQUEsUUFDeEI7QUFBQSxRQUNBO0FBQUEsTUFDRjtBQUFBLE1BQ0EsZUFBZSxLQUFLO0FBQUEsUUFDbEI7QUFBQSxRQUNBO0FBQUEsTUFDRjtBQUFBLE1BQ0EsS0FBSyxLQUFLO0FBQUEsUUFDUjtBQUFBLFFBQ0E7QUFBQSxNQUNGO0FBQUEsSUFDRjtBQUFBO0FBQUEsSUFFQSxRQUFRO0FBQUEsTUFDTjtBQUFBLE1BQ0E7QUFBQSxNQUNBO0FBQUEsTUFDQTtBQUFBLE1BQ0E7QUFBQSxJQUNGO0FBQUEsRUFDRjtBQUFBLEVBQ0EsU0FBUztBQUFBLElBQ1AsTUFBTTtBQUFBO0FBQUEsSUFDTixNQUFNO0FBQUEsSUFDTixjQUFjO0FBQUEsTUFDWjtBQUFBLE1BQ0E7QUFBQTtBQUFBLElBQ0Y7QUFBQSxFQUNGO0FBQ0YsRUFBRTsiLAogICJuYW1lcyI6IFtdCn0K
