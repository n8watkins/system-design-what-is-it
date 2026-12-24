// Copies the code the course quotes out of the project checkouts into app/data/code.js.
//   node tools/excerpts.mjs <folder that holds the checkouts>
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { APP, load } from "./load.mjs";
import { OWNER, PROJECTS } from "./projects.mjs";

/** Every piece of project code the lessons refer to, with its lines and a link to them. */
export function quote(SD, root) {
  const refs = new Set(Object.values(SD.lessons).flatMap((l) => (l.code?.items || []).map((i) => i.ref)));
  const out = {};
  for (const ref of [...refs].sort()) {
    const m = ref.match(/^([\w-]+):(.+):(\d+)-(\d+)$/);
    if (!m || !PROJECTS[m[1]]) continue;
    const [, name, file, a, b] = m;
    const dir = join(root, name);
    const head = execFileSync("git", ["-C", dir, "rev-parse", "HEAD"], { encoding: "utf8" }).trim();
    if (head !== PROJECTS[name]) throw new Error(`${name} is at ${head}, and the course was written from ${PROJECTS[name]}`);
    const all = readFileSync(join(dir, file), "utf8").split("\n");
    const from = Number(a);
    const to = Number(b);
    if (to > all.length || from < 1 || to < from) throw new Error(`${ref}: the file has ${all.length} lines`);
    out[ref] = { name, file, from, to, url: `https://github.com/${OWNER}/${name}/blob/${PROJECTS[name]}/${file}#L${from}-L${to}`, lines: all.slice(from - 1, to).map((l) => l.replace(/\t/g, "  ").trimEnd()) };
  }
  return out;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const root = process.argv[2];
  if (!root) throw new Error("Give the folder that holds the project checkouts.");
  const out = quote(load(), root);
  writeFileSync(join(APP, "data", "code.js"), `/* Written by tools/excerpts.mjs. Don't edit it by hand. */\nObject.assign(SD.code, ${JSON.stringify(out, null, 1)});\n`);
  console.log(`${Object.keys(out).length} pieces of code`);
}
