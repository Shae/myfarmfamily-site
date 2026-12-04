import { createServer } from "node:http";
import { readFileSync, statSync } from "node:fs";
import { extname, join, normalize } from "node:path";

const root = new URL("../out/", import.meta.url);
const rootPath = root.pathname;
const headersText = readFileSync(new URL("../out/_headers", import.meta.url), "utf8");
const redirectText = readFileSync(new URL("../out/_redirects", import.meta.url), "utf8");

const headerRules = [];
let current = null;
for (const line of headersText.split("\n")) {
  if (!line.trim() || line.trim().startsWith("#")) continue;
  if (!line.startsWith(" ") && !line.startsWith("\t")) {
    current = { path: line.trim(), headers: {} };
    headerRules.push(current);
  } else if (current) {
    const [key, ...rest] = line.trim().split(":");
    current.headers[key.trim()] = rest.join(":").trim();
  }
}

const redirects = redirectText
  .split("\n")
  .map((line) => line.trim())
  .filter((line) => line && !line.startsWith("#"))
  .map((line) => {
    const [from, to, status] = line.split(/\s+/);
    return { from, to, status: Number(status) };
  });

const types = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css",
  ".js": "text/javascript",
  ".json": "application/json",
  ".ics": "text/calendar; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".txt": "text/plain; charset=utf-8",
  ".xml": "application/xml",
};

function fileFor(urlPath) {
  const clean = normalize(decodeURIComponent(urlPath.split("?")[0])).replace(/^(\.\.(\/|\\|$))+/, "");
  const rel = clean.replace(/^\/+/, "");
  const direct = join(rootPath, rel);
  try {
    if (statSync(direct).isFile()) return direct;
  } catch {
    /* missing */
  }
  const index = join(rootPath, rel, "index.html");
  try {
    if (statSync(index).isFile()) return index;
  } catch {
    /* missing */
  }
  return null;
}

function matchRedirect(urlPath) {
  const path = urlPath.split("?")[0];
  for (const rule of redirects) {
    if (rule.from.endsWith("/*")) {
      const prefix = rule.from.slice(0, -1);
      if (path.startsWith(prefix) && path.length > prefix.length) return rule;
    } else if (path === rule.from || path === `${rule.from}/`) {
      return rule;
    }
  }
  return null;
}

function extraHeaders(urlPath) {
  const path = urlPath.split("?")[0];
  const found = {};
  for (const rule of headerRules) {
    if (rule.path === "/*" || rule.path === path) Object.assign(found, rule.headers);
  }
  return found;
}

const port = Number(process.env.PORT || 4321);
createServer((req, res) => {
  const urlPath = req.url || "/";
  let file = fileFor(urlPath);
  let status = 200;
  if (!file) {
    const rule = matchRedirect(urlPath);
    if (rule && rule.status === 200) file = fileFor(rule.to);
    else if (rule) {
      res.writeHead(rule.status, { Location: rule.to });
      res.end();
      return;
    }
  }
  if (!file) {
    file = fileFor("/404.html");
    status = 404;
  }
  const body = readFileSync(file);
  const headers = {
    "Content-Type": types[extname(file)] || "application/octet-stream",
    ...extraHeaders(urlPath),
  };
  res.writeHead(status, headers);
  res.end(body);
}).listen(port, () => {
  console.log(`export on http://127.0.0.1:${port}`);
});
