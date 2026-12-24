// Puts the page together for publishing.
//   node tools/pack.mjs <empty folder>
// Copies app/ there and lists the files. If app/private/extra.js exists, the page also loads it.
// That file is about a private project. Git ignores it, and it must stay out of this repository.
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { join, relative, resolve } from "node:path";
import { APP } from "./load.mjs";

const out = process.argv[2] && resolve(process.argv[2]);
if (!out) throw new Error("Give an empty folder to put the page in.");
mkdirSync(out, { recursive: true });
if (readdirSync(out).length) throw new Error(`${out} isn't empty.`);
cpSync(APP, out, { recursive: true });

if (existsSync(join(out, "private", "extra.js"))) {
  const page = join(out, "index.html");
  const html = readFileSync(page, "utf8");
  const before = '<script src="js/lesson.js"></script>';
  if (html.split(before).length !== 2) throw new Error(`index.html should have ${before} once.`);
  writeFileSync(page, html.replace(before, `<script src="private/extra.js"></script>\n${before}`));
}

const files = [];
(function walk(dir) {
  for (const name of readdirSync(dir).sort()) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) walk(path);
    else files.push({ as: relative(out, path), path });
  }
})(out);
console.log(JSON.stringify(files));
