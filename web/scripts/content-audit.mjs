import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, relative } from "node:path";

const root = new URL("../out/", import.meta.url);
const lines = [
  "# Public copy inventory",
  "",
  "Every heading and paragraph on the public pages, in page order.",
  "Feature and wish wording also lives in `web/src/lib/marketing.ts`.",
  "Guide pages live in `web/src/app/(public)/learn/`.",
  "A rewrite can replace those strings without changing the components.",
  "",
];

function walk(dir, acc = []) {
  for (const name of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, name.name);
    if (name.isDirectory()) walk(path, acc);
    else if (name.name.endsWith(".html") && !path.includes("/_next/") && !path.includes("/app/")) acc.push(path);
  }
  return acc;
}

function text(html) {
  return html
    .replace(/<script[\s\S]*?<\/script>/g, "")
    .replace(/<style[\s\S]*?<\/style>/g, "")
    .replace(/<[^>]+>/g, "\n")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&#x27;|&apos;/g, "'")
    .replace(/&quot;/g, '"')
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);
}

const files = walk(root.pathname).sort();
for (const file of files) {
  const route = "/" + relative(root.pathname, file).replace(/index\.html$/, "").replace(/\\/g, "/");
  const html = readFileSync(file, "utf8");
  const main = html.split("<main")[1]?.split("</main>")[0] ?? html;
  const bits = text(main);
  lines.push(`## ${route || "/"}`, "");
  for (const bit of bits) lines.push(bit, "");
}

const out = new URL("../content-audit.md", import.meta.url);
writeFileSync(out, lines.join("\n"));
console.log("wrote", files.length, "pages");
