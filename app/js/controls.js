/* What the learner operates: the dial, switches, sliders and readouts. */
{
  const { h, s } = SD;
  const STOPS = [1, 2, 5, 10, 20, 50, 100];

  /** The load dial. dial({value, caption: (v) => text, onchange: (v) => {}}) */
  SD.dial = ({ stops = STOPS, value = 1, caption = (v) => `${v}× the traffic`, label = "Traffic", onchange }) => {
    const cx = 102;
    const cy = 96;
    const angle = (i) => -130 + (260 * i) / (stops.length - 1);
    const at = (deg, r) => [cx + r * Math.sin((deg * Math.PI) / 180), cy - r * Math.cos((deg * Math.PI) / 180)];
    const [ax, ay] = at(-130, 62);
    const [bx, by] = at(130, 62);
    const hand = s("line.hand", { x1: cx, y1: cy - 14, x2: cx, y2: cy - 42 });
    const nums = stops.map((v, i) => {
      const [x, y] = at(angle(i), 84);
      return s("text.num", { x, y }, v + "×");
    });
    const ticks = stops.map((_, i) => {
      const [x1, y1] = at(angle(i), 57);
      const [x2, y2] = at(angle(i), 68);
      return s("line.tick", { x1, y1, x2, y2 });
    });
    const grips = Array.from({ length: 30 }, (_, i) => {
      const [x1, y1] = at(i * 12, 46);
      const [x2, y2] = at(i * 12, 50);
      return s("line.grip", { x1, y1, x2, y2 });
    });
    const svg = s(
      "svg",
      { viewBox: "0 0 204 176", role: "slider", tabindex: 0, "aria-label": label, "aria-valuemin": stops[0], "aria-valuemax": stops[stops.length - 1] },
      s("path.arc", { d: `M${ax} ${ay}A62 62 0 1 1 ${bx} ${by}` }),
      ticks,
      s("circle.knob", { cx, cy, r: 51 }),
      grips,
      s("circle.cap", { cx, cy, r: 33 }),
      hand,
      nums,
    );
    const words = h("div.caption");
    const el = h("div.dial", null, svg, words);

    function set(v, quiet) {
      const i = stops.indexOf(v) < 0 ? nearest(v) : stops.indexOf(v);
      const changed = stops[i] !== api.value;
      api.value = stops[i];
      hand.setAttribute("transform", `rotate(${angle(i)} ${cx} ${cy})`);
      nums.forEach((n, k) => n.classList.toggle("now", k === i));
      svg.setAttribute("aria-valuenow", stops[i]);
      svg.setAttribute("aria-valuetext", caption(stops[i]).replace(/\*\*/g, ""));
      SD.swap(words, SD.rich(caption(stops[i])));
      if (changed && !quiet) onchange?.(stops[i]);
    }
    const nearest = (v) => stops.reduce((best, x, i) => (Math.abs(x - v) < Math.abs(stops[best] - v) ? i : best), 0);
    let box; // where the dial was when it was taken hold of. The page may move under the finger.
    function aim(e) {
      const x = ((e.clientX - box.left) / box.width) * 204 - cx;
      const y = ((e.clientY - box.top) / box.height) * 176 - cy;
      if (Math.hypot(x, y) < 8) return;
      const deg = Math.max(-130, Math.min(130, (Math.atan2(x, -y) * 180) / Math.PI));
      set(stops[Math.round(((deg + 130) / 260) * (stops.length - 1))]);
    }
    svg.addEventListener("pointerdown", (e) => {
      svg.classList.add("byhand"); // no focus ring for someone using a mouse or a finger
      svg.setPointerCapture(e.pointerId);
      box = svg.getBoundingClientRect();
      aim(e);
    });
    svg.addEventListener("pointermove", (e) => svg.hasPointerCapture(e.pointerId) && aim(e));
    svg.addEventListener("blur", () => svg.classList.remove("byhand"));
    svg.addEventListener("keydown", (e) => {
      svg.classList.remove("byhand");
      const i = stops.indexOf(api.value);
      const to = { ArrowRight: i + 1, ArrowUp: i + 1, ArrowLeft: i - 1, ArrowDown: i - 1, Home: 0, End: stops.length - 1 }[e.key];
      if (to === undefined) return;
      e.preventDefault();
      set(stops[Math.max(0, Math.min(stops.length - 1, to))]);
    });
    const api = { el, value: undefined, set, refresh: () => set(api.value, true) };
    set(value, true);
    return api;
  };

  /** An on/off switch. */
  SD.toggle = ({ label, on = false, onchange }) => {
    const el = h("button.switch", { type: "button", role: "switch", "aria-checked": String(on) }, h("span.track"), h("span", null, label));
    const api = {
      el,
      get on() {
        return el.getAttribute("aria-checked") === "true";
      },
      set(v, quiet) {
        el.setAttribute("aria-checked", String(!!v));
        if (!quiet) onchange?.(!!v);
      },
    };
    el.addEventListener("click", () => api.set(!api.on));
    return api;
  };

  let ids = 0;
  /** A slider with its value written beside it. */
  SD.slider = ({ label, min, max, step = 1, value, show = (v) => v, onchange }) => {
    const out = h("output");
    const input = h("input", { type: "range", min, max, step, value, id: `slide-${++ids}` });
    const read = () => {
      out.textContent = show(Number(input.value));
      input.setAttribute("aria-valuetext", String(show(Number(input.value))));
    };
    input.addEventListener("input", () => {
      read();
      onchange?.(Number(input.value));
    });
    read();
    return {
      el: h("label.slider", { for: input.id }, h("span", null, label, " ", out), input),
      get value() {
        return Number(input.value);
      },
      set(v) {
        input.value = v;
        read();
      },
    };
  };

  /** One choice from a few, side by side. options: [[value, "label"], ...] */
  SD.segment = ({ label, options, value, onchange }) => {
    const buttons = options.map(([v, text]) => h("button", { type: "button", "aria-pressed": String(v === value), onclick: () => v === api.value || api.set(v) }, text));
    // On a phone the choices stack, unless they're short enough to share a row.
    const short = options.reduce((width, [, text]) => width + String(text).length * 8.6 + 26, 0) <= 290;
    const api = {
      el: h("div.segment" + (short ? ".short" : ""), { role: "group", "aria-label": label }, h("span", null, label), h("div", null, buttons)),
      value,
      set(v, quiet) {
        api.value = v;
        buttons.forEach((b, i) => b.setAttribute("aria-pressed", String(options[i][0] === v)));
        if (!quiet) onchange?.(v);
      },
    };
    return api;
  };

  /** Numbers on the desk. readouts([["wait", "Typical wait", "ms"], ...]) then set("wait", 120, "bad") */
  SD.readouts = (list) => {
    const cells = {};
    const el = h(
      "dl.readouts",
      null,
      list.map(([id, label, unit]) => {
        const v = h("span", null, "0");
        const cell = h("div", null, h("dt", null, label), h("dd", null, v, unit ? h("small", null, unit) : null));
        cells[id] = { cell, v };
        return cell;
      }),
    );
    return {
      el,
      set(id, value, tone = "") {
        const c = cells[id];
        if (!c) return;
        const text = typeof value === "number" ? SD.num(value, value < 10 ? 1 : 0) : value;
        if (c.v.textContent !== text) c.v.textContent = text;
        if (c.cell.className !== tone) c.cell.className = tone;
      },
    };
  };

  /** A strip chart of the last few seconds. scope([["waiting", "Waiting", "#ffe48a"], ...]) then push({waiting: 3}) */
  SD.scope = (series, { points = 120, max = 10, unit = "" } = {}) => {
    const data = Object.fromEntries(series.map(([id]) => [id, []]));
    const lines = Object.fromEntries(series.map(([id, , color]) => [id, s("polyline", { stroke: color })]));
    /** The next round number: 1, 2, 5, 10, 20 and so on. */
    const nice = (peak) => [1, 2, 5].flatMap((m) => [0, 1, 2, 3, 4, 5].map((p) => m * 10 ** p)).sort((a, b) => a - b).find((n) => n >= peak) || peak;
    const top = h("b", null, SD.num(nice(max)) + unit);
    const svg = s("svg", { viewBox: `0 0 ${points} 100`, preserveAspectRatio: "none", "aria-hidden": "true" }, Object.values(lines));
    const el = h(
      "figure.scope",
      null,
      h("figcaption", null, series.map(([, label, color]) => h("span", null, h("span", { style: { color, fontWeight: 700 } }, "━ "), label)), h("span", null, "top of chart ", top)),
      svg,
    );
    return {
      el,
      push(values) {
        let peak = max;
        for (const [id] of series) {
          data[id].push(values[id] ?? 0);
          if (data[id].length > points) data[id].shift();
          peak = Math.max(peak, ...data[id]);
        }
        const high = nice(peak);
        top.textContent = SD.num(high) + unit;
        for (const [id] of series) lines[id].setAttribute("points", data[id].map((v, i) => `${points - data[id].length + i},${98 - (94 * v) / high}`).join(" "));
      },
      clear() {
        for (const [id] of series) {
          data[id].length = 0;
          lines[id].setAttribute("points", "");
        }
      },
    };
  };
}
