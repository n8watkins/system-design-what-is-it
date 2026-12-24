// Runs the course's data files outside a browser, so the tools can read them.
import { readFileSync, readdirSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";

export const APP = join(dirname(fileURLToPath(import.meta.url)), "..", "app");

/** Everything, or only the lessons named. */
export function load(extra = [], only) {
  const SD = { lessons: {}, models: {}, code: {}, num: (n) => String(n), rig: () => ({}) };
  SD.snippet = (ref, file, text) => (SD.code[ref] = { file, lines: text.replace(/^\n|\n\s*$/g, "").split("\n"), from: 1 });
  const context = vm.createContext({ SD, window: { SD }, Math, JSON, Date, console });
  const lessons = readdirSync(join(APP, "lessons")).filter((f) => f.endsWith(".js") && (!only || only.includes(f.slice(0, -3)))).map((f) => `lessons/${f}`);
  for (const f of ["data/loads.js", ...lessons, ...["data/map.js", "data/interviews.js", "data/check.js"].filter((f) => existsSync(join(APP, f))), ...extra]) {
    vm.runInContext(readFileSync(f.startsWith("/") ? f : join(APP, f), "utf8"), context, { filename: f });
  }
  return SD;
}
