// What's wrong with the screen in front of you: sideways scrolling, text that's too small,
// buttons too small to press, controls with no name, two things with one id, headings out of
// order, and text that's hard to read on its background. It runs inside the page:
//   await page.evaluate(look)
export function look() {
  const wrong = [];
  const seen = (el) => {
    const r = el.getBoundingClientRect();
    const s = getComputedStyle(el);
    return r.width > 1 && r.height > 1 && s.visibility !== "hidden" && s.display !== "none" && !el.closest("[inert], .visually-hidden, [aria-hidden=true]");
  };
  const name = (el) => (el.tagName.toLowerCase() + (el.id ? "#" + el.id : "") + (typeof el.className === "string" && el.className ? "." + el.className.trim().split(/\s+/).join(".") : "") + ` "${(el.innerText || el.textContent || el.getAttribute("aria-label") || "").trim().slice(0, 40)}"`);
  const over = document.documentElement.scrollWidth - document.documentElement.clientWidth;
  if (over > 0) {
    const wide = [...document.querySelectorAll("#main *")].filter((el) => seen(el) && el.getBoundingClientRect().right > innerWidth + 1).slice(-1)[0];
    wrong.push(`scrolls sideways by ${over}px${wide ? `, because of ${name(wide)}` : ""}`);
  }
  if (document.querySelectorAll("h1").length !== 1) wrong.push(`${document.querySelectorAll("h1").length} main headings`);
  let level = 1;
  for (const head of document.querySelectorAll("#main h1, #main h2, #main h3, #main h4")) {
    if (!seen(head)) continue;
    const n = Number(head.tagName[1]);
    if (n > level + 1) wrong.push(`heading jumps from ${level} to ${n}: ${name(head)}`);
    level = n;
  }
  const ids = {};
  for (const el of document.querySelectorAll("[id]")) ids[el.id] = (ids[el.id] || 0) + 1;
  for (const [id, n] of Object.entries(ids)) if (n > 1) wrong.push(`${n} things have the id ${id}`);
  for (const el of document.querySelectorAll("button, a[href], input, textarea, select, summary, [role=slider], [role=button]")) {
    if (!seen(el)) continue;
    const label = el.getAttribute("aria-label") || (el.getAttribute("aria-labelledby") || "").split(/\s+/).map((i) => document.getElementById(i)?.textContent || "").join("") || el.innerText || el.textContent || [...(el.labels || [])].map((l) => l.textContent).join("") || el.title;
    if (!label?.trim()) wrong.push(`no name: ${name(el)}`);
    const r = el.getBoundingClientRect();
    const inline = el.matches("a:not(.button):not(.window)") || el.closest("svg") || el.matches(".line"); // a line of code asks to be confirmed on a phone
    if (!inline && innerWidth < 500 && (r.height < 40 || r.width < 40) && !el.matches("input[type=checkbox], input[type=radio], input[type=range]")) wrong.push(`hard to press at ${Math.round(r.width)} by ${Math.round(r.height)}: ${name(el)}`);
  }
  // Text size and contrast, from the color behind each piece of text.
  const rgb = (c) => {
    const n = (c.replace(/^color\(srgb/, "").match(/[\d.]+/g) || []).map(Number);
    return c.startsWith("color(") ? [...n.slice(0, 3).map((v) => v * 255), ...n.slice(3)] : n;
  };
  const lum = ([r, g, b]) => [r, g, b].map((v) => ((v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)).reduce((a, v, i) => a + v * [0.2126, 0.7152, 0.0722][i], 0);
  /** The colors behind something. A gradient gives several, and the text has to be readable on each. */
  const behind = (el) => {
    const found = [];
    for (let x = el; x; x = x.parentElement) {
      if (x.tagName === "TABLE" && el.closest("caption")) continue; // a caption sits outside its table's color
      const s = getComputedStyle(x);
      const blend = (s.backgroundImage.match(/(?:rgba?|color)\([^()]*\)/g) || []).map(rgb);
      const solid = (c) => c.length === 3 || c[3] > 0.99;
      found.push(...blend.filter(solid));
      if (blend.length && blend.every(solid)) return found;
      const c = rgb(s.backgroundColor);
      if (solid(c)) return [...found, c];
    }
    return [...found, [255, 255, 255]];
  };
  const said = new Set();
  const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  while (walk.nextNode()) {
    const text = walk.currentNode.textContent.trim();
    const el = walk.currentNode.parentElement;
    if (!text || !el || el.closest("script, style, svg, noscript") || !seen(el) || el.closest("[disabled]")) continue;
    const s = getComputedStyle(el);
    const size = parseFloat(s.fontSize);
    const key = s.color + size + el.className;
    if (said.has(key)) continue;
    const a = lum(rgb(s.color));
    const ratio = Math.min(...behind(el).map(lum).map((b) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)));
    const large = size >= 24 || (size >= 18.6 && Number(s.fontWeight) >= 700);
    if (size < 13) said.add(key), wrong.push(`text at ${size}px: ${name(el)}`);
    if (ratio < (large ? 3 : 4.5)) said.add(key), wrong.push(`contrast ${ratio.toFixed(1)}: ${name(el)}`);
  }
  return wrong;
}
