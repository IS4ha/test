// Packs the real pages into one private file, with the films beside it, for the owner to open without hosting.
// Same components, words and styles as the website; only links and pictures are adapted.
// With --hosted it writes separate files to docs/ instead, which GitHub Pages shows to everyone.
import { build } from "esbuild";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.dirname(here);
const dist = path.join(here, "dist");
mkdirSync(dist, { recursive: true });
const hosted = process.argv.includes("--hosted");
const pub = path.join(root, "../docs");
const files = path.join(pub, "preview-site");
if (hosted) { rmSync(files, { recursive: true, force: true }); mkdirSync(files, { recursive: true }); }
/** Writes a file named after its contents, so a browser never shows an old copy. */
const put = (name, data) => {
  const file = name.replace(/(\.\w+)$/, `-${createHash("sha256").update(data).digest("hex").slice(0, 8)}$1`);
  writeFileSync(path.join(files, file), data);
  return file;
};

const { outputFiles } = await build({
  entryPoints: [path.join(here, "entry.tsx")],
  bundle: true, write: false, minify: true, format: "iife", target: "es2022", jsx: "automatic",
  define: { "process.env.NODE_ENV": '"production"', "process.env.NEXT_PUBLIC_FILMS": hosted ? '"preview-site/films"' : '"films"' },
  loader: { ".webp": hosted ? "file" : "dataurl" },
  outdir: files, publicPath: "preview-site", assetNames: "[name]-[hash]",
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
  const data = Buffer.from(await (await fetch(url)).arrayBuffer());
  fonts += block.replace(url, hosted ? put("font.woff2", data) : `data:font/woff2;base64,${data.toString("base64")}`);
}
if (!fonts) throw new Error("Could not fetch the fonts");

const script = outputFiles.find((f) => f.path.endsWith(".js"));
const css = `:root{--font-red-hat-display:"Red Hat Display";--font-manrope:"Manrope"}${fonts}${readFileSync(path.join(dist, "site.css"), "utf8")}
.preview-note{position:fixed;inset:0 0 auto;z-index:50;height:calc(2rem + env(safe-area-inset-top));padding-top:env(safe-area-inset-top);display:flex;align-items:center;justify-content:center;background:var(--color-gold);color:var(--color-obsidian);font-size:.8125rem;font-weight:600}
body{padding-top:2rem}header.fixed{top:2rem}`;
if (hosted) for (const f of outputFiles) if (f !== script) writeFileSync(f.path, f.contents);
const style = hosted ? `<link rel="stylesheet" href="preview-site/${put("site.css", css)}">` : `<style>${css}</style>`;
const code = hosted ? `<script defer src="preview-site/${put("site.js", script.text)}"></script>` : `<script>${script.text.replaceAll("</script", "<\\/script")}</script>`;
writeFileSync(path.join(hosted ? pub : dist, "index.html"), `<!DOCTYPE html>
<html lang="en-GB" class="antialiased"><head><meta charset="utf-8">
<title>SuperTaxi website preview</title>
<meta name="claude:search" content="A working preview of the SuperTaxi chauffeur website: homepage, fleet, experiences, about, contact and a reservation form. Black, ivory and gold, with a dark studio supercar behind the headline Arrive Different. Example vehicles only; nothing can be booked.">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex, nofollow">
${style}</head><body><div id="root"></div>${code}<noscript>This preview needs JavaScript.</noscript></body></html>`);
cpSync(path.join(root, "public/films"), path.join(hosted ? files : dist, "films"), { recursive: true });
if (hosted) writeFileSync(path.join(pub, ".nojekyll"), "");
console.log(hosted ? "docs/index.html written" : "preview/dist/index.html written");
