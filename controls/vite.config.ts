import { defineConfig } from "vite";

const header = `// ==UserScript==
// @name         yag.im pekkontroller
// @namespace    yag-touch
// @version      0.3.0
// @description  Pekgester, egna knappar och joystick for yag.im
// @match        https://yag.im/*
// @match        https://*.yag.im/*
// @run-at       document-start
// @inject-into  page
// @grant        none
// ==/UserScript==
`;

export default defineConfig({
  build: {
    target: "es2020",
    minify: false,
    lib: { entry: "src/main.ts", formats: ["iife"], name: "YagTouch", fileName: () => "yag-touch.user.js" },
  },
  plugins: [{
    name: "userscript-header",
    enforce: "post",
    generateBundle(_o, bundle) {
      for (const f of Object.values(bundle)) if (f.type === "chunk") f.code = header + f.code;
    },
  }],
});
