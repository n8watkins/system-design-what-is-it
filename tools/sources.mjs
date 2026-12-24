// Checks that every page the lessons link to is one that was read, and is written down in facts/.
//   node tools/sources.mjs
import { readFileSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { load } from "./load.mjs";

const folder = join(dirname(fileURLToPath(import.meta.url)), "..", "facts");
const text = readdirSync(folder).map((f) => readFileSync(join(folder, f), "utf8")).join("\n");
const plain = (url) => url.replace(/#.*$/, "").replace(/\/$/, "");
// An address may hold a pair of brackets, as in …/wiki/Raft_(algorithm).
const read = new Set([...text.matchAll(/https?:\/\/(?:\([^\s()]*\)|[^\s()>\]"'`,])+/g)].map((m) => plain(m[0])));
// facts/limits.md shortens a second page of the same product to "…/queues/platform/pricing/".
const ends = [...text.matchAll(/…(\/[^\s),:]+)/g)].map((m) => plain(m[1]));
const known = (url) => read.has(plain(url)) || ends.some((e) => plain(url).endsWith(e));

const SD = load();
let bad = 0;
let count = 0;
for (const [id, lesson] of Object.entries(SD.lessons)) {
  if (!lesson.why) {
    bad++;
    console.log(`✗ ${id} isn't finished: it has no sources yet`);
  }
  for (const [name, url] of lesson.why?.sources || []) {
    count++;
    if (!known(url)) {
      bad++;
      console.log(`✗ ${id}: "${name}" isn't in facts/: ${url}`);
    }
  }
}
console.log(bad ? `${bad} of ${count} links aren't written down` : `✓ all ${count} links are in facts/`);
process.exit(bad ? 1 : 0);
