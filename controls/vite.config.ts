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

const options = { target: "es2020", minify: false } as const;

// `vite build --mode scummvm` bygger samma kontroller för ScummVM-appen.
export default defineConfig(({ mode }) => mode === "scummvm" ? {
  build: {
    ...options, emptyOutDir: false,
    lib: { entry: "src/scummvm-main.ts", formats: ["iife"], name: "YagTouch", fileName: () => "scummvm-touch.js" },
  },
} : {
  build: {
    ...options,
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
