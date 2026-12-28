/* The live board: boxes, painted lines and moving dots, drawn the way you would
   draw a design on a whiteboard. Positions are given in grid cells and laid out in
   real pixels, so text stays the same size on a phone and on a wide screen.

   const board = SD.board({
     cols: 4, rows: 2,                 the grid on a wide screen
     small: { cols: 2, rows: 4 },      the grid on a narrow one
     nodes: { app: { name: "Your app", sub: "asks to send", at: [0, 0], small: [0, 0], outside: true } },
     links: [{ id: "ask", from: "app", to: "mail", label: "send this" }],
   });
   board.set("app", { state: "full", sub: "refusing", fill: 0.9 });
   board.send("ask", { tone: "bad", text: "A", then: () => {} });
   board.step(dt);                     moves the dots on by dt seconds */
{
  const { s } = SD;
  const BOX = 68;
  const STATES = ["ok", "busy", "full", "down", "idle"];

  SD.board = (spec) => {
    const nodes = {};
    const links = {};
    const under = s("g");
    const boxes = s("g");
    const labels = s("g");
    const dots = s("g");
    const svg = s("svg", { role: "img", "aria-label": spec.label || "Diagram" }, under, boxes, labels, dots);
    const el = SD.h("div.board", null, svg);
    let moving = [];
    const spare = [];
    let small = false;

    /* ----- boxes ----- */
    for (const [id, n] of Object.entries(spec.nodes)) {
      const g = s("g.node" + (n.outside ? ".outside" : ""), { "data-id": id });
      const box = s("rect.box", { rx: 5 });
      const name = s("text.name", { "text-anchor": "middle" });
      const sub = s("text.sub", { "text-anchor": "middle" });
      const bulb = s("circle.bulb", { r: 6 });
      const meter = s("rect.meter", { height: 6, rx: 3 });
      const fill = s("rect.fill", { height: 6, rx: 3 });
      g.append(box, meter, fill, bulb, name, sub);
      boxes.append(g);
      nodes[id] = { ...n, id, g, box, nameEl: name, subEl: sub, bulb, meter, fillEl: fill, state: n.state || "", fill: n.fill };
    }

    /* ----- lines ----- */
    for (const [i, l] of (spec.links || []).entries()) {
      const id = l.id || `${l.from}-${l.to}`;
      const path = s("path.pipe" + (l.kind ? "." + l.kind : ""));
      const tip = s("path.tip" + (l.kind ? "." + l.kind : ""));
      const label = l.label ? s("text.linklabel", null, l.label) : null;
      under.append(path, tip);
      if (label) labels.append(label);
      links[id] = { ...l, id, i, path, tip, labelEl: label, base: l.kind || "", points: [], length: 1 };
    }

    /** Breaks a name onto at most two lines that fit the box. */
    function wrap(text, width, size) {
      const most = Math.max(5, Math.floor(width / (size * 0.54)));
      if (text.length <= most) return [text];
      const words = text.split(" ");
      const out = [""];
      for (const w of words) {
        const line = out[out.length - 1];
        if (!line) out[out.length - 1] = w;
        else if ((line + " " + w).length <= most || out.length === 2) out[out.length - 1] = line + " " + w;
        else out.push(w);
      }
      return out;
    }

    function layout() {
      const width = el.clientWidth || 720;
      small = width < (spec.breakAt || 620);
      const grid = small && spec.small ? spec.small : spec;
      const { cols, rows } = grid;
      const cell = width / cols;
      const gap = small ? 34 : 62;
      const w = Math.min(spec.boxWidth || 184, cell - (cols > 1 ? gap : 6));
      for (const n of Object.values(nodes)) n.w = w + ((width - w) / Math.max(1, cols - 1)) * ((n.span || 1) - 1);
      // Where a name takes two lines, every box grows, so there's always room for the caption.
      const more = Object.values(nodes).some(tall) ? 16 : 0;
      const h = BOX + more;
      const pitch = (grid.pitch || spec.pitch || (small ? 112 : 118)) + more;
      const height = pitch * (rows - 1) + h + 34;
      svg.setAttribute("viewBox", `0 0 ${width} ${height}`);
      svg.setAttribute("height", height);
      for (const n of Object.values(nodes)) {
        const [c, r] = (small && n.small) || n.at;
        n.h = h;
        n.x = cols > 1 ? w / 2 + (c * (width - w)) / (cols - 1) : width / 2;
        n.y = 17 + h / 2 + pitch * r;
        n.g.setAttribute("transform", `translate(${n.x} ${n.y})`);
        n.box.setAttribute("x", -n.w / 2);
        n.box.setAttribute("y", -n.h / 2);
        n.box.setAttribute("width", n.w);
        n.box.setAttribute("height", n.h);
        n.bulb.setAttribute("cx", n.w / 2 - 1);
        n.bulb.setAttribute("cy", -n.h / 2 + 1);
        n.meter.setAttribute("x", -n.w / 2 + 9);
        n.meter.setAttribute("y", n.h / 2 - 12);
        n.meter.setAttribute("width", n.w - 18);
        n.fillEl.setAttribute("x", -n.w / 2 + 9);
        n.fillEl.setAttribute("y", n.h / 2 - 12);
        write(n);
      }
      for (const l of Object.values(links)) route(l);
    }

    const tall = (n) => wrap(n.name, n.w - 14, 16).length > 1;

    function write(n) {
      const metered = n.fill !== undefined;
      const lines = wrap(n.name, n.w - 14, 16);
      const subs = n.sub ? wrap(String(n.sub), n.w - 10, 13.5) : [];
      const total = lines.length * 17 + subs.length * 15;
      let y = -total / 2 + 13 - (metered ? 6 : 0);
      SD.swap(n.nameEl, ...lines.map((t, i) => s("tspan", { x: 0, y: y + i * 17 }, t)));
      y += lines.length * 17 - 1;
      SD.swap(n.subEl, ...subs.map((t, i) => s("tspan", { x: 0, y: y + i * 15 }, t)));
      for (const st of STATES) n.g.classList.toggle(st, n.state === st);
      n.meter.style.display = n.fillEl.style.display = metered ? "" : "none";
      if (metered) n.fillEl.setAttribute("width", Math.max(0, Math.min(1, n.fill)) * (n.w - 18));
      // The tests listen here for text that sticks out of its box while a simulation runs.
      if (SD.strict) for (const t of [n.nameEl, n.subEl]) if (t.textContent && t.getBBox().width > n.w - 4) SD.strict(`"${[...t.children].map((x) => x.textContent).join(" ")}" is too wide for the box ${n.id}, which is ${Math.round(n.w)}px wide`);
    }

    /* Lines run square to the page. "way" says which leg comes first when the
       two boxes share neither a row nor a column:
         down    down (or up), then across      across  across, then down (or up)
         jog     across, down, across           step    down, across, down
         over, under, left, right               around that side of both boxes
       "shift" moves a line sideways, so a pair there and back sit next to each
       other. [start, end] moves the two ends by different amounts. */
    function route(l) {
      const a = nodes[l.from];
      const b = nodes[l.to];
      const way = (small && l.smallWay) || l.way;
      const both = (small && l.smallShift !== undefined ? l.smallShift : l.shift) || 0;
      const [shift, last] = Array.isArray(both) ? both : [both, both];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const level = Math.abs(dy) < 2;
      const plumb = Math.abs(dx) < 2;
      const sx = Math.sign(dx);
      const sy = Math.sign(dy);
      const tip = l.base === "thin" || l.base === "off" ? 9 : 13;
      let p;
      const wide = Math.abs(dx) > (a.w + b.w) / 2 + 20;
      if (level && way !== "over" && way !== "under") p = [[a.x + (sx * a.w) / 2, a.y + shift], [b.x - (sx * b.w) / 2, b.y + shift]];
      else if (plumb && way !== "left" && way !== "right") p = [[a.x + shift, a.y + (sy * a.h) / 2], [b.x + shift, b.y - (sy * b.h) / 2]];
      else if (way === "over" || way === "under") {
        const side = way === "over" ? -1 : 1;
        const edge = side * (a.h / 2 + 22 + Math.abs(shift));
        const y = side < 0 ? Math.min(a.y, b.y) + edge : Math.max(a.y, b.y) + edge;
        p = [[a.x + sx * 14, a.y + (side * a.h) / 2], [a.x + sx * 14, y], [b.x - sx * 14, y], [b.x - sx * 14, b.y + (side * b.h) / 2]];
      } else if (way === "left" || way === "right") {
        const side = way === "left" ? -1 : 1;
        const x = side < 0 ? Math.min(a.x - a.w / 2, b.x - b.w / 2) - 14 - Math.abs(shift) : Math.max(a.x + a.w / 2, b.x + b.w / 2) + 14 + Math.abs(shift);
        p = [[a.x + (side * a.w) / 2, a.y + shift], [x, a.y + shift], [x, b.y + last], [b.x + (side * b.w) / 2, b.y + last]];
      } else if (way === "down") p = [[a.x + shift, a.y + (sy * a.h) / 2], [a.x + shift, b.y + last], [b.x - (sx * b.w) / 2, b.y + last]];
      else if (way === "across") p = [[a.x + (sx * a.w) / 2, a.y + shift], [b.x + last, a.y + shift], [b.x + last, b.y - (sy * b.h) / 2]];
      else if (way === "jog" || (way !== "step" && wide)) {
        const mid = (a.x + (sx * a.w) / 2 + b.x - (sx * b.w) / 2) / 2 + (l.bend || 0);
        p = [[a.x + (sx * a.w) / 2, a.y + shift], [mid, a.y + shift], [mid, b.y + last], [b.x - (sx * b.w) / 2, b.y + last]];
      } else {
        const mid = (a.y + (sy * a.h) / 2 + b.y - (sy * b.h) / 2) / 2 + (l.bend || 0);
        p = [[a.x + shift, a.y + (sy * a.h) / 2], [a.x + shift, mid], [b.x + last, mid], [b.x + last, b.y - (sy * b.h) / 2]];
      }
      l.points = p;
      l.legs = [];
      l.length = 0;
      for (let i = 1; i < p.length; i++) {
        const d = Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]);
        l.legs.push(d);
        l.length += d;
      }
      const [px, py] = p[p.length - 2];
      const [qx, qy] = p[p.length - 1];
      const d = Math.hypot(qx - px, qy - py) || 1;
      const ux = (qx - px) / d;
      const uy = (qy - py) / d;
      const end = [qx - ux * tip, qy - uy * tip];
      l.path.setAttribute("d", "M" + [...p.slice(0, -1), end].map((q) => q.map((v) => Math.round(v * 10) / 10).join(" ")).join("L"));
      const half = tip * 0.85;
      l.tip.setAttribute("d", `M${qx} ${qy}L${end[0] - uy * half} ${end[1] + ux * half}L${end[0] + uy * half} ${end[1] - ux * half}Z`);
      if (l.labelEl) {
        /* The label sits beside the longest leg. */
        const words = small && l.smallLabel !== undefined ? l.smallLabel : l.label;
        if (l.labelEl.textContent !== words) l.labelEl.textContent = words;
        const k = l.legs.indexOf(Math.max(...l.legs));
        const [x1, y1] = p[k];
        const [x2, y2] = p[k + 1];
        const flat = Math.abs(y1 - y2) < 2;
        const side = l.labelSide || (shift < 0 ? -1 : 1);
        const room = l.legs[k];
        l.labelEl.setAttribute("x", flat ? (x1 + x2) / 2 : x1 + (side > 0 ? 12 : -12));
        l.labelEl.setAttribute("y", flat ? y1 + (side > 0 ? 22 : -12) : (y1 + y2) / 2 + 5);
        l.labelEl.setAttribute("text-anchor", flat ? "middle" : side > 0 ? "start" : "end");
        l.labelEl.style.display = flat && room < words.length * 6.4 ? "none" : "";
      }
    }

    function at(l, dist) {
      let left = dist;
      for (let i = 0; i < l.legs.length; i++) {
        if (left <= l.legs[i] || i === l.legs.length - 1) {
          const f = l.legs[i] ? Math.min(1, left / l.legs[i]) : 1;
          const [x1, y1] = l.points[i];
          const [x2, y2] = l.points[i + 1];
          return [x1 + (x2 - x1) * f, y1 + (y2 - y1) * f];
        }
        left -= l.legs[i];
      }
      return l.points[0];
    }

    const api = {
      el,
      nodes,
      links,
      /** Change what a box shows: state, sub, name, fill. */
      set(id, change) {
        const n = nodes[id];
        if (!n) throw new Error(`No box called ${id}`);
        let same = true;
        for (const k of Object.keys(change)) {
          const v = k === "fill" && change[k] !== undefined ? Math.round(change[k] * 100) / 100 : change[k];
          if (n[k] !== v) {
            n[k] = v;
            same = false;
          }
        }
        if (!same && n.w) (tall(n) && n.h === BOX ? layout() : write(n));
      },
      /** Change how a line looks: "", "thin", "off" or "bad"; and its label, with a short one for phones. */
      line(id, kind, label, smallLabel) {
        const l = links[id];
        if (!l) throw new Error(`No line called ${id}`);
        if (kind !== undefined && l.now !== kind) {
          l.now = kind;
          l.path.setAttribute("class", "pipe" + (kind ? " " + kind : ""));
          l.tip.setAttribute("class", "tip" + (kind ? " " + kind : ""));
        }
        if (label !== undefined && l.labelEl && l.label !== label) {
          l.label = label;
          l.smallLabel = smallLabel;
          route(l);
        }
      },
      /** Send a dot down a line. Options: tone (good, warn, bad, b, ghost), text,
          time (seconds to cross), back (run it backwards), stop (0 to 1: where it
          disappears), then (called when it gets there). */
      send(id, { tone = "", text = "", time, back = false, stop = 1, then } = {}) {
        const l = links[id];
        if (!l) throw new Error(`No line called ${id}`);
        const d = spare.pop() || { c: s("circle", { r: 7 }), t: s("text", { "text-anchor": "middle", "dominant-baseline": "central" }) };
        d.c.setAttribute("class", "dot" + (tone ? " " + tone : ""));
        d.c.setAttribute("r", text ? 11 : 7);
        d.t.setAttribute("class", "dottext" + (tone === "bad" ? " bad" : ""));
        d.t.textContent = text;
        Object.assign(d, { l, back, stop, then, f: 0, time: time || Math.max(0.35, Math.min(1.1, l.length / 260)) });
        if (!SD.reduced()) dots.append(d.c, d.t);
        place(d);
        moving.push(d);
        return d;
      },
      /** Moves every dot on. */
      step(dt) {
        if (!moving.length) return;
        const done = [];
        moving = moving.filter((d) => {
          d.f += dt / d.time;
          if (d.f >= d.stop) {
            done.push(d);
            return false;
          }
          place(d);
          return true;
        });
        for (const d of done) {
          d.c.remove();
          d.t.remove();
          spare.push(d);
          const then = d.then;
          d.then = null;
          then?.();
        }
      },
      clear() {
        for (const d of moving) {
          d.c.remove();
          d.t.remove();
        }
        moving = [];
      },
      get busy() {
        return moving.length;
      },
      /** Lets the learner answer by choosing a box. pick(ids, (id) => {}) */
      pick(ids, chosen) {
        for (const n of Object.values(nodes)) {
          const can = ids?.includes(n.id);
          n.g.classList.toggle("pickable", !!can);
          if (can) {
            n.g.setAttribute("tabindex", "0");
            n.g.setAttribute("role", "button");
            n.g.setAttribute("aria-label", `${n.name}. ${n.sub || ""}`);
            n.g.onclick = () => chosen(n.id);
            n.g.onkeydown = (e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                chosen(n.id);
              }
            };
          } else {
            for (const a of ["tabindex", "role", "aria-label"]) n.g.removeAttribute(a);
            n.g.onclick = n.g.onkeydown = null;
          }
        }
        svg.setAttribute("role", ids ? "group" : "img");
      },
      mark(id) {
        for (const n of Object.values(nodes)) n.g.classList.toggle("picked", n.id === id);
      },
      layout,
      /** What is wrong with the drawing at this size, in words. For the tests. */
      faults() {
        const out = [];
        const hit = (n, [x1, y1], [x2, y2]) => {
          const l = n.x - n.w / 2 + 3;
          const r = n.x + n.w / 2 - 3;
          const t = n.y - n.h / 2 + 3;
          const b = n.y + n.h / 2 - 3;
          return Math.max(x1, x2) > l && Math.min(x1, x2) < r && Math.max(y1, y2) > t && Math.min(y1, y2) < b;
        };
        const all = Object.values(links);
        for (const l of all) {
          for (const n of Object.values(nodes)) {
            l.points.slice(1).forEach((q, i) => {
              if (hit(n, l.points[i], q)) out.push(`line ${l.id} runs behind ${n.id}`);
            });
            const box = l.labelEl && l.labelEl.textContent && l.labelEl.style.display !== "none" && l.labelEl.getBBox();
            if (box && hit(n, [box.x, box.y], [box.x + box.width, box.y + box.height])) out.push(`the label of ${l.id} is covered by ${n.id}`);
            if (box && (box.x < -1 || box.x + box.width > el.clientWidth + 1)) out.push(`the label of ${l.id} runs off the board. Try labelSide, or a shorter smallLabel`);
          }
          if (l.labelEl?.textContent && l.labelEl.style.display === "none") out.push(`the label "${l.labelEl.textContent}" doesn't fit on line ${l.id}. Give the line a shorter smallLabel`);
          if (l.points.some(([x, y]) => x < -1 || y < -1 || x > el.clientWidth + 1)) out.push(`line ${l.id} leaves the board`);
          for (const m of all) {
            if (m.i <= l.i) continue;
            l.points.slice(1).forEach((q, i) =>
              m.points.slice(1).forEach((r, k) => {
                const [a, b, c, d] = [l.points[i], q, m.points[k], r];
                const flat = Math.abs(a[1] - b[1]) < 1 && Math.abs(c[1] - d[1]) < 1 && Math.abs(a[1] - c[1]) < 7;
                const up = Math.abs(a[0] - b[0]) < 1 && Math.abs(c[0] - d[0]) < 1 && Math.abs(a[0] - c[0]) < 7;
                const k2 = flat ? 0 : 1;
                if (!flat && !up) return;
                const over = Math.min(Math.max(a[k2], b[k2]), Math.max(c[k2], d[k2])) - Math.max(Math.min(a[k2], b[k2]), Math.min(c[k2], d[k2]));
                if (over > 12) out.push(`lines ${l.id} and ${m.id} lie on top of each other`);
              }),
            );
          }
        }
        const words = all.filter((l) => l.labelEl && l.labelEl.style.display !== "none").map((l) => [l.id, l.labelEl.getBBox()]);
        words.forEach(([id, a], i) => {
          for (const [other, b] of words.slice(i + 1)) if (a.x < b.x + b.width - 2 && b.x < a.x + a.width - 2 && a.y < b.y + b.height - 3 && b.y < a.y + a.height - 3) out.push(`the labels of ${id} and ${other} overlap`);
        });
        const list = Object.values(nodes);
        for (const n of list) {
          for (const t of [n.nameEl, n.subEl]) if (t.textContent && t.getBBox().width > n.w - 4) out.push(`"${t.textContent}" is too wide for ${n.id}`);
          for (const m of list) if (m.id > n.id && Math.abs(m.x - n.x) < (m.w + n.w) / 2 && Math.abs(m.y - n.y) < n.h) out.push(`${n.id} and ${m.id} overlap`);
        }
        return [...new Set(out)];
      },
      get small() {
        return small;
      },
    };
    function place(d) {
      const [x, y] = at(d.l, (d.back ? 1 - d.f : d.f) * d.l.length);
      d.c.setAttribute("cx", x);
      d.c.setAttribute("cy", y);
      d.t.setAttribute("x", x);
      d.t.setAttribute("y", y + 0.5);
    }
    new ResizeObserver(() => layout()).observe(el);
    layout();
    el.board = api;
    return api;
  };

  /** Calls fn(dt) on every frame while the element is on screen. Returns {stop, paused}. */
  SD.loop = (el, fn) => {
    let seen = false;
    let last = 0;
    let id = 0;
    const api = { paused: false, stop };
    const watch = new IntersectionObserver((list) => (seen = list[list.length - 1].isIntersecting));
    watch.observe(el);
    function frame(t) {
      id = requestAnimationFrame(frame);
      const dt = Math.min(0.05, (t - last) / 1000);
      last = t;
      if (seen && !api.paused && dt > 0) for (let i = SD.speed || 1; i > 0; i--) fn(dt);
    }
    function stop() {
      cancelAnimationFrame(id);
      watch.disconnect();
    }
    id = requestAnimationFrame(frame);
    SD.onleave(stop);
    return api;
  };

  /** A whole simulation: a board with its desk of controls and readouts.

      SD.rig({ label, board, readouts, scope }, (rig) => {
        rig.board, rig.out (readouts), rig.scope, rig.say("words"), rig.add(control),
        rig.button("label", fn), rig.table(["Key", "Status"]), rig.story(async (t) => {})
        return { tick(dt) {}, reset() {} };
      }) */
  SD.rig = (spec, setup) => {
    const { h } = SD;
    const board = spec.board && SD.board({ label: spec.label, ...spec.board });
    const out = spec.readouts && SD.readouts(spec.readouts);
    const scope = spec.scope && SD.scope(spec.scope.series, spec.scope);
    const status = h("p.status", { role: "status" });
    let room = 0;
    let tallest = 0;
    const controls = h("div.controls");
    const side = h("div");
    const desk = h("div.rig-desk", null, controls, side);
    const el = h("section.rig" + (spec.bare ? ".bare" : ""), { "aria-label": spec.label }, board?.el, out?.el, scope?.el, status, desk);
    const rig = {
      el,
      board,
      out,
      scope,
      status,
      controls,
      side,
      say(text) {
        if (status.dataset.text === text) return;
        status.dataset.text = text;
        SD.swap(status, SD.rich(text));
        // The controls sit under this line. It may grow, but it never shrinks back, so they don't jump about.
        if (status.clientWidth !== room) (room = status.clientWidth), (tallest = 0);
        tallest = Math.max(tallest, status.scrollHeight);
        status.style.minHeight = tallest ? tallest + "px" : "";
      },
      /** A small table on a dark plate, for what a database holds. Returns (rows) => {}. */
      table(heads, caption) {
        const body = h("tbody");
        const t = h("table.rows", null, caption ? h("caption", null, caption) : null, h("thead", null, h("tr", null, heads.map((x) => h("th", { scope: "col" }, x)))), body);
        el.insertBefore(t, status);
        const draw = (rows) =>
          SD.swap(body,
            ...(rows.length ? rows : [["(empty)", ...heads.slice(1).map(() => "")]]).map((r) =>
              h("tr" + (r.tone ? "." + r.tone : ""), null, (r.cells || r).map((c) => h("td", null, c))),
            ),
          );
        draw([]);
        return draw;
      },
      /** Adds a button to the desk. The main one sets something going, so it ends a pause. */
      button(label, onclick, go) {
        const b = h("button" + (go ? ".go" : ""), { type: "button", onclick: go ? (e) => (hold(false), onclick(e)) : onclick }, label);
        controls.append(b);
        return b;
      },
      /** Adds a switch, slider, segment or dial to the desk and gives it back. */
      add(control, where = controls) {
        where.append(control.el);
        return control;
      },
    };
    let turn = 0;
    let waits = [];
    let hold = () => {};
    /** Plays steps one after another. A new story, or Start again, ends the old one.
        rig.story(async (t) => { await t.go("ask"); await t.wait(1); ... }) */
    rig.story = (fn) => {
      const mine = ++turn;
      waits = [];
      board?.clear();
      hold(false);
      return fn({
        go: (link, options) => new Promise((ok) => board.send(link, { ...options, then: () => mine === turn && ok() })),
        wait: (seconds) => new Promise((ok) => waits.push({ left: seconds, ok })),
      });
    };
    rig.stop = () => {
      turn++;
      waits = [];
      board?.clear();
    };
    const run = setup(rig) || {};
    if (board || run.tick) {
      const loop = SD.loop(el, (dt) => {
        board?.step(dt);
        for (const w of waits) w.left -= dt;
        const due = waits.filter((w) => w.left <= 0);
        waits = waits.filter((w) => w.left > 0);
        for (const w of due) w.ok();
        run.tick?.(dt);
      });
      const pause = h("button.plain", { type: "button", "aria-pressed": "false" }, "Pause");
      hold = (paused) => {
        loop.paused = paused;
        pause.textContent = paused ? "Run" : "Pause";
        pause.setAttribute("aria-pressed", String(paused));
      };
      pause.addEventListener("click", () => hold(!loop.paused));
      rig.loop = loop;
      controls.append(pause);
    }
    rig.run = run;
    if (run.reset) controls.append(h("button.plain", { type: "button", onclick: () => (rig.stop(), hold(false), run.reset()) }, "Start again"));
    if (!controls.childNodes.length && !side.childNodes.length) desk.remove();
    return rig;
  };
}
