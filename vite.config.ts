import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// @ts-expect-error Build plugin is maintained as a Node module for the catalogue CLI.
import centralLocalization from "./scripts/localization/compiler.mjs";

export default defineConfig({
  plugins: [centralLocalization(), react()],
  server: {
    port: 3100,
  },
  optimizeDeps: {
    include: ["pdfmake/build/pdfmake", "html-to-pdfmake", "xlsx-js-style"],
  },
});
