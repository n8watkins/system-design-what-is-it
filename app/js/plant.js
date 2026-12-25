/* A project under load: its board, the dial, and arithmetic for what gives out first.
   The numbers come from data/loads.js, which says where each one is from. */
{
  const { h } = SD;

  /** SD.plant(model, { compact, onturn, onbreak })
      gives { el, rig, turn(x), broken() } */
  SD.plant = (model, { bare = false, onturn, side } = {}) => {
    const parts = Object.entries(model.parts);
    const raised = new Set();
    let base = model.base.value;
    let x = 1;
    let clock = 0;
    const random = SD.random(11);

    const use = (id, at = x) => (raised.has(id) ? Math.min(0.6, model.parts[id].use(base * at)) : model.parts[id].use(base * at));
    const grows = model.base.grows || "the traffic"; // what the dial multiplies, in words
    /** A part's name in the middle of a sentence. */
    const inside = (id) => model.parts[id].name.replace(/^(The|A|An|Your|One|Each) /, (w) => w.toLowerCase());
    const worst = () => parts.map(([id]) => [id, use(id)]).sort((a, b) => b[1] - a[1]);
    /** What has given out, first things first. */
    const broken = () => parts.map(([id]) => id).filter((id) => use(id) >= 1).sort((a, b) => limit(a) - limit(b));
    /** The multiple of today's traffic at which a part gives out. */
    const limit = (id) => {
      const f = model.parts[id].use;
      let low = 0;
      let high = 1;
      while (f(base * high) < 1) if ((high *= 4) > 1e7) return Infinity;
      for (let i = 0; i < 50; i++) {
        const mid = (low + high) / 2;
        if (f(base * mid) < 1) low = mid;
        else high = mid;
      }
      return high;
    };

    let dial;
    const rig = SD.rig({ label: `${model.name} under load`, board: model.board, bare }, (r) => {
      dial = SD.dial({
        label: grows[0].toUpperCase() + grows.slice(1),
        caption: (v) => `**${v}×** is ${SD.num(base * v)} ${model.base.unit}`,
        onchange: (v) => turn(v),
      });
      (side || r.side).append(dial.el);
      return {
        tick(dt) {
          clock -= dt;
          if (clock > 0) return;
          clock = 1 / Math.min(11, 1.1 * Math.sqrt(x) + 0.4);
          travel(0);
        },
      };
    });

    const raise = h("button", { type: "button", onclick: () => lift() });
    const amount = SD.slider({
      label: model.base.label,
      min: model.base.min,
      max: model.base.max,
      step: model.base.step || 1,
      value: base,
      show: (v) => SD.num(v, v < 10 ? 2 : 0),
      onchange: (v) => {
        base = v;
        raised.clear();
        dial.refresh();
        show();
      },
    });
    rig.controls.prepend(amount.el, raise);

    /* One dot goes the whole way round. Where a part is full, some are turned away. */
    function travel(i) {
      const step = model.flow[i];
      if (!step) return;
      const chance = step.chance === undefined ? 1 : step.chance;
      if (random() > chance) return;
      const to = rig.board.links[step.link].to;
      rig.board.send(step.link, {
        tone: step.tone || "",
        then: () => {
          // Asked when the dot lands, because the part may have been fixed while it was on its way.
          const u = model.parts[to] && !model.parts[to].pays ? use(to) : 0;
          if (u > 1 && random() > 1 / u) {
            rig.board.set(to, { state: "full" });
            return;
          }
          for (const n of step.next || [i + 1]) travel(n);
        },
      });
    }

    function lift() {
      const [id] = broken();
      if (!id) return;
      raised.add(id);
      show();
    }

    function show() {
      for (const [id, p] of parts) {
        const u = use(id);
        rig.board.set(id, { fill: Math.min(1, u), state: u >= 1 && !p.pays ? "full" : u >= 0.7 ? "busy" : "ok", sub: raised.has(id) ? "fixed" : p.sub(base * x, u) });
      }
      const [first] = broken();
      raise.hidden = !first;
      if (first) {
        const p = model.parts[first];
        raise.textContent = p.fix;
        rig.say(`**${p.name} gave out ${raised.size ? "next" : "first"}, at ${SD.times(limit(first))} ${grows}.** ${p.broke}`);
      } else {
        const next = parts.map(([id]) => id).filter((id) => !raised.has(id)).sort((a, b) => limit(a) - limit(b))[0];
        const [top, u] = worst()[0];
        rig.say(
          raised.size
            ? next && limit(next) <= 1000
              ? `Holding. Next to give out: ${inside(next)}, at ${SD.times(limit(next))}.`
              : `Holding. Nothing left on this board gives out before 1,000 times ${grows}.`
            : x === 1 && base === model.base.value
              ? model.calm
              : `Holding. The busiest part is ${inside(top)}, ${SD.num(u * 100)}% used.`,
        );
      }
    }
    function turn(v) {
      x = v;
      if (v === 1) raised.clear(); // back at today's traffic, it starts over
      show();
      onturn?.(v, broken());
    }
    if (model.notes) rig.el.append(h("p.small.quiet.notes", null, model.notes));
    show();
    return { el: rig.el, rig, dial, turn: (v) => dial.set(v), broken, limit, raised };
  };
}
