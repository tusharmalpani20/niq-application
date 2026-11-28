import { copyFile, mkdir, readFile, readdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";

const root = resolve(import.meta.dir, "../../../");
const webAssets = resolve(root, "apps/web/dist/assets");
const apiAssets = resolve(root, "apps/api/assets");
const names = await readdir(webAssets);
const cssFiles = await Promise.all(names.filter(name => name.endsWith(".css")).map(async name => ({
  name,
  text: await readFile(resolve(webAssets, name), "utf8"),
})));
const base = cssFiles.find(file => file.name.startsWith("index-"));
const legacyReport = cssFiles.find(file => file.text.includes(".cr-sheet-content"));
const approvedReport = cssFiles.find(file => file.text.includes(".niq-approved-report"));
if (!base || !legacyReport || !approvedReport) throw new Error("Web build is missing app or report CSS");
// Vite can combine report styles into a page's lazy chunk. Use the rendered
// layout selectors to copy the exact styles included in the browser build.
let css = [...new Set([base, legacyReport, approvedReport])].map(file => file.text).join("\n");
for (const fileName of new Set(Array.from(css.matchAll(/url\(\/assets\/([^)]*\.woff2)\)/g), match => match[1]!))) {
  const bytes = await readFile(resolve(webAssets, fileName));
  css = css.replaceAll(`url(/assets/${fileName})`, `url(data:font/woff2;base64,${bytes.toString("base64")})`);
}
if (css.includes("url(/assets/")) throw new Error("Report CSS contains unresolved assets");
await mkdir(apiAssets, { recursive: true });
await writeFile(resolve(apiAssets, "report-print.css"), css);
await Promise.all(["report-cover-food.webp", "eioms-logo.png", "nutra-iq-logo.png"].map(name => copyFile(
  resolve(root, "apps/web/public", name),
  resolve(apiAssets, name),
)));
const approvedArtwork = "approved-report-images";
await mkdir(resolve(apiAssets, approvedArtwork), { recursive: true });
await copyFile(resolve(root, "apps/web/public", approvedArtwork, "dna.svg"), resolve(apiAssets, approvedArtwork, "dna.svg"));
