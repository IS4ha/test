// Packs the real pages into one private file the owner can open without hosting.
// Same components, words and styles as the website; only links and pictures are adapted.
import { build } from "esbuild";
import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.dirname(here);
const dist = path.join(here, "dist");
mkdirSync(dist, { recursive: true });

const { outputFiles } = await build({
  entryPoints: [path.join(here, "entry.tsx")],
  bundle: true, write: false, minify: true, format: "iife", target: "es2022", jsx: "automatic",
  define: { "process.env.NODE_ENV": '"production"' },
  loader: { ".webp": "dataurl" },
  alias: {
    "@": path.join(root, "src"),
    "next/link": path.join(here, "shims/link.tsx"),
    "next/image": path.join(here, "shims/image.tsx"),
    "next/navigation": path.join(here, "shims/navigation.ts"),
  },
});
execFileSync("npx", ["@tailwindcss/cli", "-i", "src/app/globals.css", "-o", path.join(dist, "site.css"), "--minify"], { cwd: root, stdio: "inherit" });

// Pack the fonts in too, so the page looks right wherever it is opened.
const fontCss = await (await fetch("https://fonts.googleapis.com/css2?family=Manrope:wght@200..800&family=Red+Hat+Display:wght@300", {
  headers: { "User-Agent": "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36" },
})).text();
let fonts = "";
for (const [block] of fontCss.matchAll(/\/\* latin \*\/\s*@font-face \{[^}]+\}/g)) {
  const url = block.match(/https:[^)]+/)[0];
  const data = Buffer.from(await (await fetch(url)).arrayBuffer()).toString("base64");
  fonts += block.replace(url, `data:font/woff2;base64,${data}`);
}
if (!fonts) throw new Error("Could not fetch the fonts");

const js = outputFiles[0].text.replaceAll("</script", "<\\/script");
const css = readFileSync(path.join(dist, "site.css"), "utf8");
writeFileSync(path.join(dist, "index.html"), `<!DOCTYPE html>
<html lang="en-GB" class="antialiased"><head><meta charset="utf-8">
<title>SuperTaxi website preview</title>
<meta name="claude:search" content="A working preview of the SuperTaxi chauffeur website: homepage, fleet, experiences, about, contact and a reservation form. Black, ivory and gold, with a dark studio supercar behind the headline Arrive Different. Example vehicles only; nothing can be booked.">
<meta name="viewport" content="width=device-width,initial-scale=1">
<style>:root{--font-red-hat-display:"Red Hat Display";--font-manrope:"Manrope"}${fonts}${css}</style></head><body><div id="root"></div><script>${js}</script></body></html>`);
console.log("preview/dist/index.html written");
