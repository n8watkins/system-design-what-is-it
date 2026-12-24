// Checks that every line the project map points at is really there.
//   node tools/map.mjs <folder that holds the project checkouts> [--show]
// --show prints the first line of each place, to compare with what the note says.
import { existsSync, readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { join } from "node:path";
import { load } from "./load.mjs";
import { PROJECTS } from "./projects.mjs";

const [root] = process.argv.slice(2);
const show = process.argv.includes("--show");
const SD = load();
const { commits, ideas, gaps, fixes } = SD.map;
const wrong = [];
let places = 0;
const LESSONS = new Set("latency estimates caching queues limits idempotency retries timeouts failover alerts indexes races owners sync ranking replication sharding consistency consensus balancing".split(" "));

for (const [name, commit] of Object.entries(commits)) {
  if (PROJECTS[name] !== commit) wrong.push(`${name}: the map says ${commit}, tools/projects.mjs says ${PROJECTS[name]}`);
  const here = execFileSync("git", ["-C", join(root, name), "rev-parse", "HEAD"], { encoding: "utf8" }).trim();
  if (here !== commit) wrong.push(`${name}: the checkout is at ${here}`);
}
function place(at, note, who) {
  places++;
  const m = at.match(/^([\w-]+):(.+):(\d+)-(\d+)$/);
  if (!m) return wrong.push(`${who}: can't read "${at}"`);
  const [, name, file, a, b] = m;
  if (!commits[name]) wrong.push(`${who}: no commit for ${name}`);
  const path = join(root, name, file);
  if (!existsSync(path)) return wrong.push(`${who}: no file ${name}/${file}`);
  const lines = readFileSync(path, "utf8").split("\n");
  if (Number(b) > lines.length || Number(a) < 1 || Number(b) < Number(a)) return wrong.push(`${who}: ${at} is outside the file, which has ${lines.length} lines`);
  if (!lines.slice(a - 1, b).join("").trim()) wrong.push(`${who}: ${at} is empty`);
  if (/[\u2013\u2014\u2192]/.test(note)) wrong.push(`${who}: a long dash or an arrow in the note`);
  if (show) console.log(`${at}\n    ${lines[a - 1].trim().slice(0, 110)}\n    ${note}`);
}
for (const i of ideas) {
  if (i.lesson && !LESSONS.has(i.lesson)) wrong.push(`${i.name}: no lesson called ${i.lesson}`);
  for (const e of i.entries) {
    if (!["well", "partly", "skips"].includes(e.how)) wrong.push(`${i.name}: "${e.how}" isn't a verdict`);
    place(e.at, e.note, i.name);
  }
}
for (const g of gaps) if (g.lesson && !LESSONS.has(g.lesson)) wrong.push(`${g.name}: no lesson called ${g.lesson}`);
for (const f of fixes) place(f.at, f.title + f.note, f.title);

console.log(wrong.length ? wrong.map((w) => "✗ " + w).join("\n") : `✓ ${ideas.length} ideas, ${places} places, ${fixes.length} things worth fixing`);
process.exit(wrong.length ? 1 : 0);
