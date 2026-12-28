/* A small whiteboard: boxes you add and move, and arrows between them.
   Used in sketch exercises and in the mock interviews. */
{
  const { h, s } = SD;
  const W = 132;
  const H = 52;

  /** What a box is called. Boxes with the same name get a number each. */
  const called = (b, boxes) => {
    const same = boxes.filter((x) => x.name === b.name);
    return same.length > 1 ? `${b.name} ${same.indexOf(b) + 1}` : b.name;
  };
  /** A drawing in words, for Claude. */
  SD.drawing = (value) => {
    const { boxes = [], lines = [] } = value || {};
    const find = Object.fromEntries(boxes.map((b) => [b.id, called(b, boxes)]));
    const joined = new Set(lines.flatMap((l) => [l.from, l.to]));
    return [
      ...lines.map((l) => `${find[l.from]} -> ${find[l.to]}${l.label ? ` (${l.label})` : ""}`),
      ...boxes.filter((b) => !joined.has(b.id)).map((b) => `${find[b.id]} (not connected to anything)`),
    ].join("\n");
  };

  /** SD.whiteboard({ id, parts: ["Queue", ...], value: { boxes, lines }, onchange }) */
  SD.whiteboard = ({ id, parts = [], value, onchange, height = 380 }) => {
    let boxes = (value?.boxes || []).map((b) => ({ ...b }));
    let lines = (value?.lines || []).map((l) => ({ ...l }));
    let chosen = null; // { box } or { line }
    let joining = null; // the box an arrow is being drawn from
    let width = 640;
    let made = value?.w || 0; // how wide the board was when this was drawn
    let count = boxes.reduce((n, b) => Math.max(n, b.id), 0);
    for (const b of boxes) height = Math.max(height, b.y + H / 2 + 22);

    const svg = s("svg", { height, role: "group", "aria-label": "Your whiteboard" });
    const surface = h("div.wb-surface", null, svg);
    const bar = h("div.row.wb-bar");
    const note = h("p.small.quiet", { role: "status" });
    const field = h("input", { type: "text", id: `wb-${id}`, placeholder: "Or name your own box", "aria-label": "Name your own box", maxlength: 28, autocomplete: "off" });
    const chips = h("div.wb-chips", null, parts.map((p) => h("button", { type: "button", onclick: () => put(p) }, p)));
    const form = h("form.wb-form", { onsubmit: (e) => (e.preventDefault(), field.value.trim() && put(field.value.trim()), (field.value = "")) }, field, h("button", { type: "submit" }, "Add"));
    const el = h("div.wb.stack-gap", null, chips, form, h("div.wb-tools", null, bar, note), surface);

    const title = (id) => called(boxes.find((b) => b.id === id), boxes);
    const save = () => ((made = boxes.length ? width : 0), onchange?.({ boxes, lines, w: made }));
    const px = (b) => [Math.max(W / 2 + 2, Math.min(width - W / 2 - 2, b.x * width)), Math.max(H / 2 + 2, Math.min(height - H / 2 - 2, b.y))];

    /** The first free spot, row by row. When there's none left, the board gets taller. */
    function put(name) {
      const across = Math.max(1, Math.floor(width / (W + (width < 480 ? 12 : 36))));
      const spot = (n) => [((n % across) + 0.5) / across, 48 + Math.floor(n / across) * 92];
      const taken = ([x, y]) => boxes.some((b) => Math.abs(px(b)[0] - x * width) < W + 6 && Math.abs(px(b)[1] - y) < H + 6);
      let n = 0;
      while (taken(spot(n))) n++;
      const [x, y] = spot(n);
      height = Math.max(height, y + H / 2 + 22);
      boxes.push({ id: ++count, name, x, y });
      chosen = { box: count };
      joining = null;
      draw();
      save();
    }
    /** Where the edge of a box meets a line going to (x, y). */
    function edge([cx, cy], [x, y], pad = 0) {
      const dx = x - cx;
      const dy = y - cy;
      const k = Math.min((W / 2 + pad) / (Math.abs(dx) || 0.001), (H / 2 + pad) / (Math.abs(dy) || 0.001));
      return [cx + dx * k, cy + dy * k];
    }
    /** The way a line goes: straight, or around a box that stands in between. From p to q, bending towards via. */
    function route(a, b, l) {
      const others = boxes.filter((x) => x.id !== l.from && x.id !== l.to).map(px);
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      const way = (d) => {
        const via = [(a[0] + b[0]) / 2 - ((b[1] - a[1]) / len) * d, (a[1] + b[1]) / 2 + ((b[0] - a[0]) / len) * d];
        return { via, p: edge(a, via), q: edge(b, via, 2) };
      };
      const free = ({ via, p, q }) => {
        for (let i = 0; i <= 24; i++) {
          const t = i / 24;
          const [x, y] = [0, 1].map((k) => (1 - t) ** 2 * p[k] + 2 * t * (1 - t) * via[k] + t * t * q[k]);
          if (x < 5 || y < 5 || x > width - 5 || y > height - 5) return false;
          if (others.some(([ox, oy]) => Math.abs(x - ox) < W / 2 + 5 && Math.abs(y - oy) < H / 2 + 5)) return false;
        }
        return true;
      };
      const straight = way(0);
      if (free(straight)) return straight;
      for (let d = 30; d <= 260; d += 10) {
        const round = [way(d), way(-d)].find(free);
        if (round) return round;
      }
      return straight;
    }
    function choose(what) {
      chosen = what;
      draw();
    }
    function press(b) {
      if (joining && joining !== b.id) {
        if (!lines.some((l) => l.from === joining && l.to === b.id)) lines.push({ from: joining, to: b.id, label: "" });
        chosen = { line: lines.findIndex((l) => l.from === joining && l.to === b.id) };
        joining = null;
        draw();
        save();
      } else choose({ box: b.id });
    }

    function draw(bars = true) {
      // On a narrower screen than it was drawn on, the board scrolls sideways, so boxes don't pile up.
      width = Math.max(surface.clientWidth || 640, boxes.length ? made : 0);
      svg.setAttribute("viewBox", `0 0 ${width} ${height}`);
      svg.setAttribute("height", height);
      svg.style.width = width + "px";
      const find = Object.fromEntries(boxes.map((b) => [b.id, b]));
      const out = [];
      lines.forEach((l, i) => {
        const a = px(find[l.from]);
        const b = px(find[l.to]);
        const twin = lines.some((m) => m.from === l.to && m.to === l.from);
        const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
        const off = twin ? 9 : 0;
        const nx = (-(b[1] - a[1]) / len) * off;
        const ny = ((b[0] - a[0]) / len) * off;
        const { via, p, q } = route([a[0] + nx, a[1] + ny], [b[0] + nx, b[1] + ny], l);
        const ang = Math.atan2(q[1] - via[1], q[0] - via[0]);
        const run = (short) => `M${p.join(" ")}Q${via.join(" ")} ${q[0] - short * Math.cos(ang)} ${q[1] - short * Math.sin(ang)}`;
        const tip = [q, [q[0] - 12 * Math.cos(ang - 0.42), q[1] - 12 * Math.sin(ang - 0.42)], [q[0] - 12 * Math.cos(ang + 0.42), q[1] - 12 * Math.sin(ang + 0.42)]];
        const on = chosen?.line === i;
        out.push(
          s(
            "g.wb-line" + (on ? ".on" : ""),
            { tabindex: 0, role: "button", "aria-label": `Line from ${title(l.from)} to ${title(l.to)}${l.label ? ", " + l.label : ""}`, onclick: () => choose({ line: i }), onkeydown: (e) => (e.key === "Enter" ? choose({ line: i }) : e.key === "Delete" && drop({ line: i })) },
            s("path.hit", { d: run(0) }),
            s("path.ink", { d: run(8) }),
            s("path.tip", { d: `M${tip.map((t) => t.join(" ")).join("L")}Z` }),
            l.label ? s("text.linklabel", { x: (p[0] + 2 * via[0] + q[0]) / 4, y: (p[1] + 2 * via[1] + q[1]) / 4 - 6, "text-anchor": "middle" }, l.label) : null,
          ),
        );
      });
      for (const b of boxes) {
        const [x, y] = px(b);
        const name = title(b.id);
        const words = name.length > 15 && name.includes(" ") ? halves(name) : [name];
        const g = s(
          "g.wb-box" + (chosen?.box === b.id ? ".on" : "") + (joining === b.id ? ".from" : ""),
          { transform: `translate(${x} ${y})`, tabindex: 0, role: "button", "aria-label": name, "data-id": b.id },
          s("rect", { x: -W / 2, y: -H / 2, width: W, height: H, rx: 5 }),
          words.map((t, i) => s("text", { "text-anchor": "middle", y: words.length === 1 ? 5 : i * 17 - 3 }, t)),
        );
        g.addEventListener("pointerdown", (e) => grab(e, b, g));
        g.addEventListener("touchstart", (e) => e.preventDefault()); // or a finger scrolls the page and leaves the box behind
        g.addEventListener("keydown", (e) => {
          const move = { ArrowLeft: [-16, 0], ArrowRight: [16, 0], ArrowUp: [0, -16], ArrowDown: [0, 16] }[e.key];
          if (move) {
            e.preventDefault();
            const [bx, by] = px(b);
            b.x = (bx + move[0]) / width;
            b.y = by + move[1];
            redraw(b.id);
            save();
          } else if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            press(b);
            svg.querySelector(`[data-id="${b.id}"]`)?.focus();
          } else if (e.key === "Delete") drop({ box: b.id });
        });
        out.push(g);
      }
      if (!boxes.length)
        ["Choose a part above to put it here.", "Drag it to move it. To join two, tap", "one, then Draw an arrow from it."].forEach((t, i) =>
          out.push(s("text.wb-empty", { x: width / 2, y: height / 2 - 14 + i * 24, "text-anchor": "middle" }, t)),
        );
      SD.swap(svg, ...out);
      if (bars) tools(find);
    }
    function redraw(focus) {
      draw();
      svg.querySelector(`[data-id="${focus}"]`)?.focus();
    }
    function halves(name) {
      const words = name.split(" ");
      let best = [name];
      let least = Infinity;
      for (let i = 1; i < words.length; i++) {
        const two = [words.slice(0, i).join(" "), words.slice(i).join(" ")];
        const most = Math.max(two[0].length, two[1].length);
        if (most < least) [best, least] = [two, most];
      }
      return best;
    }

    function grab(e, b, g) {
      e.preventDefault();
      const start = [e.clientX, e.clientY];
      const at = px(b);
      let moved = false;
      svg.setPointerCapture(e.pointerId);
      const move = (ev) => {
        const dx = ev.clientX - start[0];
        const dy = ev.clientY - start[1];
        if (!moved && Math.hypot(dx, dy) < 6) return;
        moved = true;
        b.x = Math.max(W / 2, Math.min(width - W / 2, at[0] + dx)) / width;
        b.y = Math.max(H / 2, Math.min(height - H / 2, at[1] + dy));
        draw();
      };
      const up = () => {
        svg.removeEventListener("pointermove", move);
        svg.removeEventListener("pointerup", up);
        svg.removeEventListener("pointercancel", up);
        if (moved) save();
        else press(b);
      };
      svg.addEventListener("pointermove", move);
      svg.addEventListener("pointerup", up);
      svg.addEventListener("pointercancel", up);
    }

    function drop(what) {
      if (what.box !== undefined) {
        boxes = boxes.filter((b) => b.id !== what.box);
        lines = lines.filter((l) => l.from !== what.box && l.to !== what.box);
      } else lines.splice(what.line, 1);
      chosen = joining = null;
      draw();
      save();
    }
    function tools(find) {
      const button = (text, fn) => h("button", { type: "button", onclick: fn }, text);
      if (joining) {
        note.textContent = `Now choose the box that ${title(joining)} points to.`;
        SD.swap(bar, button("Cancel", () => ((joining = null), draw())));
      } else if (chosen?.box && find[chosen.box]) {
        const b = find[chosen.box];
        note.textContent = "";
        SD.swap(bar, h("strong", null, title(b.id)), button("Draw an arrow from it", () => ((joining = b.id), draw())), button("Remove", () => drop(chosen)));
      } else if (chosen?.line !== undefined && lines[chosen.line]) {
        const l = lines[chosen.line];
        const label = h("input", { type: "text", value: l.label || "", placeholder: "What does it carry?", maxlength: 24, "aria-label": "What this line carries" });
        // The bar stays as it is, or the button they press next would be gone.
        label.addEventListener("input", () => {
          l.label = label.value.trim();
          draw(false);
          save();
        });
        note.textContent = "";
        SD.swap(bar,
          h("strong", null, `${title(l.from)} to ${title(l.to)}`),
          label,
          button("Turn it around", () => {
            [l.from, l.to] = [l.to, l.from];
            draw();
            save();
          }),
          button("Remove", () => drop(chosen)),
        );
      } else {
        bar.replaceChildren();
        note.textContent = boxes.length ? "Drag to move. Choose a box to draw an arrow from it." : "";
      }
    }
    svg.addEventListener("pointerdown", (e) => {
      if (e.target === svg && (chosen || joining)) {
        chosen = joining = null;
        draw();
      }
    });
    let seen = 0;
    new ResizeObserver(() => surface.clientWidth !== seen && ((seen = surface.clientWidth), draw())).observe(surface);
    draw();
    return {
      el,
      get value() {
        return { boxes, lines, w: made };
      },
      describe: () => SD.drawing({ boxes, lines }),
      has: (from, to) => {
        const find = Object.fromEntries(boxes.map((b) => [b.id, b.name.toLowerCase()]));
        return lines.some((l) => find[l.from] === from.toLowerCase() && find[l.to] === to.toLowerCase());
      },
    };
  };
}
