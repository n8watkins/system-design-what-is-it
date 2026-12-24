// Serves the app on a port of its own, and opens a browser. Every test uses this.
import { createServer } from "node:http";
import { existsSync, readFileSync, statSync } from "node:fs";
import { createRequire } from "node:module";
import { extname, join } from "node:path";
import { APP } from "./load.mjs";

const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css" };

/** change(path, text) can hand out something other than the file. Returns { home, missing, close }. */
export async function serve({ app = APP, change = () => null } = {}) {
  const missing = new Set();
  const server = createServer((req, res) => {
    const path = decodeURIComponent(new URL(req.url, "http://x").pathname).replace(/\/$/, "/index.html");
    const file = join(app, path);
    const there = existsSync(file) && statSync(file).isFile();
    const type = TYPES[extname(file)];
    const body = change(path, there && type ? readFileSync(file, "utf8") : "") ?? (there ? readFileSync(file) : null);
    if (body === null) {
      if (path !== "/favicon.ico") missing.add(path);
      return res.writeHead(404).end();
    }
    res.writeHead(200, { "content-type": type || "application/octet-stream", "cache-control": "no-store" }).end(body);
  });
  await new Promise((ok) => server.listen(0, "127.0.0.1", ok));
  return { home: `http://127.0.0.1:${server.address().port}/index.html`, missing, close: () => server.close() };
}

export const { chromium, devices } = createRequire(import.meta.url)("playwright");

/* Runs in the page. Some words only reach the screen by mistake: a list or a null handed to
   something that expects text, or a sum that went wrong. Code on the page may hold them. */
function watch() {
  const mistake = (t) => /\[object |\bundefined\b|\bNaN\b/.test(t) || /^\s*(null|true|false|-?Infinity)\s*$/.test(t);
  const look = (text) => {
    const el = text.parentElement;
    if (!el || !mistake(text.data) || el.closest("pre, code, .listing, script, style, textarea")) return;
    const where = el.getAttribute("class") || el.parentElement?.getAttribute("class") || "";
    console.error("the page says: " + text.data.trim().slice(0, 60) + " (in " + el.tagName.toLowerCase() + " " + where + ")");
  };
  const inside = (node) => {
    const walk = document.createTreeWalker(node, NodeFilter.SHOW_TEXT);
    while (walk.nextNode()) look(walk.currentNode);
  };
  new MutationObserver((list) => {
    for (const m of list) {
      if (m.type === "characterData") look(m.target);
      for (const n of m.addedNodes) {
        if (n.nodeType === 3) look(n);
        else if (n.nodeType === 1) inside(n);
      }
    }
  }).observe(document, { subtree: true, childList: true, characterData: true });
}

/** Collects what goes wrong on a page, leaving out the fonts, which a test may not reach.
    Call it before the page opens anything. */
export async function listen(page) {
  await page.addInitScript(watch);
  const errors = [];
  page.on("pageerror", (e) => errors.push(`${e.message} ${(e.stack || "").split("\n")[1]?.trim() || ""}`));
  page.on("console", (m) => m.type() === "error" && !/Failed to load resource|fonts\.g/.test(m.text()) && errors.push(m.text()));
  return errors;
}
