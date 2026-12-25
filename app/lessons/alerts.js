{
  const DAY = 1440; // everything here is in minutes
  const WEEK = 7 * DAY;
  const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
  const SITES = 50;
  const CHANCE = 1 / 1000; // how often a check of a healthy site fails
  const PLAY = 14; // seconds it takes to watch the week
  let plates = 0;
  const at = (day, hour, minute) => day * DAY + hour * 60 + minute;

  /* What really goes wrong that week. The first two are down for everyone. The third can't
     be reached from where you are, and works from anywhere else. */
  const REAL = {
    long: { site: 13, from: at(1, 2, 21), lasts: 50 },
    short: { site: 36, from: at(3, 15, 8), lasts: 9 },
    near: { site: 24, from: at(4, 10, 2), lasts: 40 },
  };
  const CUT = { from: at(5, 14, 5), lasts: 10 }; // your own network, so every site looks down
  const during = (event, t) => t >= event.from && t < event.from + event.lasts;
  const night = (t) => t % DAY < 7 * 60 || t % DAY >= 23 * 60;

  /* Every minute a check of a healthy site would fail by chance. It's fixed, so the same
     week happens whatever the rules are. The seed was picked because it lands on the odds. */
  function luck(seed) {
    const random = SD.random(seed);
    return Uint8Array.from({ length: SITES * WEEK }, () => (random() < CHANCE ? 1 : 0));
  }

  /* Runs the week by the learner's rules: check every so often, ask a second place or don't,
     and send an alert after so many failures in a row. */
  function watch({ times, every, second }, here, there) {
    const alerts = [];
    const ignored = [];
    let checks = 0;
    for (let site = 0; site < SITES; site++) {
      const trouble = Object.keys(REAL).filter((id) => REAL[id].site === site);
      let row = 0;
      for (let t = site % every; t < WEEK; t += every) {
        checks++;
        const real = trouble.find((id) => during(REAL[id], t));
        const cut = during(CUT, t);
        const minute = site * WEEK + t;
        if (!here[minute] && !real && !cut) {
          row = 0;
          continue;
        }
        const agrees = !second || there[minute] || (real && real !== "near");
        row = agrees ? row + 1 : 0;
        if (row === times) alerts.push({ site, t, real, cut: cut && !real });
        else ignored.push({ site, t });
      }
    }
    return { checks, ignored, alerts: alerts.sort((a, b) => a.t - b.t) };
  }

  /* The week on a dark plate: a row for each site, a dot for each failed check, and under it
     what you heard about the four things that went wrong. */
  function plate() {
    const { h, s } = SD;
    const COLORS = { ignored: "var(--plate-soft)", wrong: "#ff8d7c", real: "var(--lamp)" };
    const EVENTS = [
      ["long", "Down for 50 minutes"],
      ["short", "Down for 9 minutes"],
      ["near", "Down, only near you"],
      ["cut", "Your network broke"],
    ];
    const key = (color, r, text) => h("span", { style: { display: "inline-flex", alignItems: "center", gap: "6px" } }, s("svg", { width: 12, height: 12, viewBox: "0 0 12 12", "aria-hidden": "true" }, s("circle", { cx: 6, cy: 6, r, fill: color })), text);
    const clip = `alerts-week-${++plates}`;
    const back = s("g");
    const seen = s("rect", { x: -8, y: -30 });
    const shown = ["ignored", "wrong", "real"].map((kind) => s("path", { fill: COLORS[kind], opacity: kind === "ignored" ? 0.8 : 1 }));
    const rings = s("g");
    const hand = s("line", { stroke: "var(--lamp)", "stroke-width": 1.5, opacity: 0.7 });
    const svg = s("svg", { role: "img", style: "display: block; width: 100%; overflow: visible; margin-top: 8px" }, s("defs", null, s("clipPath", { id: clip }, seen)), back, s("g", { "clip-path": `url(#${clip})` }, shown), rings, hand);
    const badge = (text) => h("span", { style: { flex: "none", width: "22px", height: "22px", border: "1.5px solid currentColor", borderRadius: "50%", display: "inline-grid", placeItems: "center", font: "700 14px/1 var(--display)" } }, text);
    const heard = {};
    const list = h(
      "dl",
      { style: { display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(290px, 100%), 1fr))", gap: "7px 34px", margin: "12px 0 0", font: "500 15px/1.3 var(--body)" } },
      EVENTS.map(([id, name], i) => {
        heard[id] = h("dd", { style: { margin: 0, font: "700 15px/1.3 var(--display)", whiteSpace: "nowrap" } });
        return h("div", { style: { display: "grid", gridTemplateColumns: "minmax(0, 1fr) auto", gap: "9px", alignItems: "center" } }, h("dt", { style: { display: "flex", gap: "9px", alignItems: "center" } }, badge(i + 1), name), heard[id]);
      }),
    );
    const el = h(
      "div",
      { style: { background: "var(--plate)", color: "var(--plate-ink)", borderRadius: "6px", padding: "12px 14px 14px" } },
      h("div", { style: { font: "600 16px/1.3 var(--display)" } }, "One week, with a row for each site"),
      h("div", { style: { display: "flex", flexWrap: "wrap", gap: "2px 16px", marginTop: "4px", font: "14.5px/1.4 var(--body)", color: "var(--plate-soft)" } }, key(COLORS.ignored, 2, "failed check"), key(COLORS.wrong, 4, "false alarm"), key(COLORS.real, 5, "real alert"), h("span", null, "Nights are dark.")),
      svg,
      list,
    );

    let width = 0;
    let row = 4.6;
    let result = { ignored: [], alerts: [] };
    let now = 0;
    const top = 16;
    const x = (t) => (t / WEEK) * width;
    const y = (site) => top + (site + 0.5) * row;
    const dots = (items, r) => items.map((d) => `M${(x(d.t) - r).toFixed(1)} ${y(d.site).toFixed(1)}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0`).join("");
    const words = (text, more) => s("text", { fill: "var(--plate-ink)", "font-size": 14, "font-family": "var(--display)", "font-weight": 700, "text-anchor": "middle", "paint-order": "stroke", stroke: "var(--plate)", "stroke-width": 4, "stroke-linejoin": "round", ...more }, text);

    function layout() {
      width = Math.max(230, el.clientWidth - 28);
      row = width < 480 ? 3.4 : 4.6;
      const bottom = top + SITES * row;
      svg.setAttribute("viewBox", `0 0 ${width} ${bottom + 22}`);
      svg.setAttribute("height", bottom + 22);
      seen.setAttribute("height", bottom + 60);
      hand.setAttribute("y1", top - 4);
      hand.setAttribute("y2", bottom + 4);
      const dark = Array.from({ length: 8 }, (_, i) => [Math.max(0, i * DAY - 60), Math.min(WEEK, i * DAY + 420)]);
      back.replaceChildren(
        s("rect", { x: 0, y: top - 4, width, height: SITES * row + 8, fill: "color-mix(in srgb, var(--plate-ink) 13%, var(--plate))" }),
        ...dark.filter(([from, to]) => to > from).map(([from, to]) => s("rect", { x: x(from), y: top - 4, width: x(to) - x(from), height: SITES * row + 8, fill: "var(--plate)", opacity: 0.8 })),
        ...DAYS.map((name, i) => words(name.slice(0, 3), { x: x((i + 0.54) * DAY), y: bottom + 20, fill: "var(--plate-soft)", "font-family": "var(--body)", "font-weight": 400 })),
      );
      draw();
    }
    function draw() {
      shown[0].setAttribute("d", dots(result.ignored, 1.6));
      shown[1].setAttribute("d", dots(result.alerts.filter((a) => !a.real), 3));
      shown[2].setAttribute("d", dots(result.alerts.filter((a) => a.real), 4.5));
      play(now);
    }
    /* What you heard about one of the four, by this moment: [words, tone]. */
    function news(id) {
      const event = REAL[id] || CUT;
      if (now < event.from) return ["not yet", ""];
      const rang = result.alerts.filter((a) => a.t <= now && (id === "cut" ? a.cut : a.real === id));
      if (id === "cut") return rang.length ? [`${rang.length} false alarms`, "bad"] : ["no false alarms", "good"];
      if (!rang.length) return [now < event.from + event.lasts ? "not yet" : "never told", now < event.from + event.lasts ? "" : "bad"];
      const after = rang[0].t - event.from;
      return [after ? `told in ${after} min` : "told at once", "good"];
    }
    function play(t) {
      now = t;
      seen.setAttribute("width", x(t) + 8);
      for (const k of ["x1", "x2"]) hand.setAttribute(k, x(t));
      hand.style.display = t >= WEEK ? "none" : "";
      rings.replaceChildren();
      for (const [i, [id]] of EVENTS.entries()) {
        const [text, tone] = news(id);
        if (heard[id].textContent !== text) heard[id].textContent = text;
        heard[id].style.color = { bad: "#ff8d7c", good: "var(--lamp)" }[tone] || "var(--plate-soft)";
        const event = REAL[id] || CUT;
        if (t < event.from) continue;
        const cx = x(event.from + event.lasts / 2);
        if (id === "cut") rings.append(words(String(i + 1), { x: cx, y: top - 5 }));
        else
          rings.append(
            s("circle", { cx, cy: y(event.site), r: 10, fill: "none", stroke: tone === "good" ? "var(--lamp)" : "#ff8d7c", "stroke-width": 2, "stroke-dasharray": tone === "good" ? null : "4 3" }),
            words(String(i + 1), { x: cx + 18, y: y(event.site) + 5 }),
          );
      }
    }
    new ResizeObserver(layout).observe(el);
    layout();
    return {
      el,
      play,
      show(next) {
        result = next;
        draw();
      },
      describe: (text) => svg.setAttribute("aria-label", text),
    };
  }

  SD.lessons.alerts = {
    title: "Alerts",
    ask: "When do you wake someone up?",
    from: "From open-ping.",
    minutes: 40,

    guess: {
      scene: "You watch 50 websites and check each one every 5 minutes. Networks drop things, so a check of a healthy site fails about 1 time in 1,000. Your phone buzzes on the first failure.",
      q: "Nothing is really down. How many times does your phone buzz in a week?",
      hint: "1 in 1,000 is rare for one check. How many checks do you make in a week?",
      choices: [
        { text: "Once at most, because 1 in 1,000 is rare", hint: "It's rare for one check. One site gets 288 checks a day, and you have 50 sites." },
        { text: "About 7 times, so once a day", hint: "Work out how many checks you make in a day for all 50 sites." },
        { text: "About 100 times, so every hour or two", right: true },
        { text: "About 1,000 times, so the phone never stops", hint: "You make about 100,000 checks a week. What's 1 in 1,000 of that?" },
      ],
      why: "50 sites × 288 checks a day × 7 days is about 100,000 checks, and 1 in 1,000 of them fails. That's 14 a day for nothing. After a few days of that you'd stop looking. Now live through such a week.",
    },

    sim: {
      intro: "You watch 50 sites for a week. A healthy site fails 1 check in 1,000 by chance. Three outages are real, and once your own network breaks. Watch the week. Then change when you send an alert, how often you check, and whether a second place in another city has to see the failure too. The same week happens every time.",
      goals: [
        ["noise", "Make it worse. Get more than 300 false alarms in one week."],
        ["fifty", "Get down to exactly 50 false alarms without a second place, and find out where they come from."],
        ["miss", "Get to no false alarms, still without a second place, and see which outage you miss."],
        ["quiet", "Get a week with no false alarms, and still hear about the 50-minute outage within 10 minutes."],
      ],
      build: (reach) =>
        SD.rig(
          {
            label: "A week of checks on 50 sites, and the alerts they sent",
            readouts: [["false", "False alarms", ""], ["night", "Woken for nothing", "times"]],
          },
          (rig) => {
            const week = plate();
            rig.el.insertBefore(week.el, rig.el.firstChild);
            rig.out.el.style.marginTop = "2px";
            const here = luck(132);
            const there = luck(100132);
            const rules = {};
            let result;
            let now = 0;
            let day = 0;

            const times = rig.add(
              SD.slider({ label: "Alert after", min: 1, max: 5, value: 1, show: (v) => (v === 1 ? "the first failure" : `${v} failures in a row`), onchange: (v) => change({ times: v }) }),
            );
            times.el.style.flex = "1 1 260px";
            const every = rig.add(SD.segment({ label: "Check each site every", value: 5, options: [[1, "1 min"], [5, "5 min"], [15, "15 min"]], onchange: (v) => change({ every: v }) }));
            const second = rig.add(SD.toggle({ label: "Ask a second place too", onchange: (on) => change({ second: on }) }));
            /* There's nothing left to pause once the week is over. */
            const pausable = (yes) => {
              const button = rig.controls.querySelector("button.plain[aria-pressed]");
              if (button) button.hidden = !yes;
            };

            /** Runs the same week by the rules as they are now. */
            function run() {
              result = watch(rules, here, there);
              week.show(result);
              count();
            }
            function change(more) {
              Object.assign(rules, more);
              run();
              if (now >= WEEK) finish();
              else rig.say("**Same week, new rules.** Everything since Monday is counted again.");
            }
            const past = () => result.alerts.filter((a) => a.t <= now);
            function count() {
              const wrong = past().filter((a) => !a.real);
              const woken = wrong.filter((a) => night(a.t)).length;
              rig.out.set("false", SD.num(wrong.length), wrong.length > 20 ? "bad" : wrong.length ? "warn" : "");
              rig.out.set("night", SD.num(woken), woken ? "bad" : "");
              if (wrong.length > 300) reach("noise");
            }
            function endOf(day) {
              const sent = past().length;
              const real = past().filter((a) => a.real).length;
              rig.say(`**${DAYS[day]} is over.** ${sent ? `${SD.num(sent)} ${sent === 1 ? "alert" : "alerts"} so far, and ${real || "none"} ${real === 1 ? "was" : "were"} real.` : "No alerts so far."}`);
            }

            /** What you heard that week, counted from the alerts that were sent. */
            function outcome() {
              const first = (id) => {
                const alert = result.alerts.find((a) => a.real === id);
                return alert ? alert.t - REAL[id].from : null;
              };
              const cut = result.alerts.filter((a) => a.cut).length;
              const real = result.alerts.filter((a) => a.real).length;
              return { long: first("long"), short: first("short"), near: first("near"), cut, real, chance: result.alerts.length - cut - real };
            }
            function tell({ long, short, near, cut, real, chance }) {
              const { times, every, second } = rules;
              const row = times === 2 ? "twice" : `${times} times`;
              const slipped = short === null ? " The 9-minute outage fell between two checks, so you never heard about it." : "";
              const never = [short === null && "the 9-minute one", near === null && "the one only you could see"].filter(Boolean).join(" or ");
              const late = `after ${long} ${long === 1 ? "minute" : "minutes"}${never ? `, and never about ${never}` : ""}`;
              if (chance) return `**${SD.num(chance + cut)} false alarms, and ${real} real.** You made ${SD.num(result.checks)} checks, and about 1 in 1,000 failed by chance: ${SD.num(chance)} of them.${cut ? ` The other ${cut} came on Saturday, when your own network broke.` : ""}${slipped}`;
              if (cut) return `**${cut} false alarms, and none of them is chance.** On Saturday your own network broke, so every site failed ${row} in a row. Asking again from the same place doesn't help until the network is back.`;
              if (long === null) return `**No alerts at all.** By the time a site has failed ${row} in a row, every outage is over.`;
              if (!second) return `**No false alarms.** But ${times} failures in a row take ${(times - 1) * every} minutes. You heard about the long outage ${late}.`;
              if (times > 1) return `**No false alarms, and a wait you don't need.** The second place had already removed them. Now you hear about the long outage ${late}.`;
              return `**No false alarms, and no extra wait.** The second place looks within seconds. But on Friday it could reach the site that you couldn't, so nobody told you.${every === 1 ? " And it takes 5 times as many checks as your first week." : ""}${slipped}`;
            }

            function finish() {
              const o = outcome();
              const text = tell(o);
              rig.say(text);
              pausable(false);
              week.describe(`A week of checks on 50 sites. ${text.replaceAll("**", "")}`);
              if (!rules.second && o.chance + o.cut === 50) reach("fifty");
              if (!rules.second && !o.chance && !o.cut && o.short === null) reach("miss");
              if (!o.chance && !o.cut && o.long !== null && o.long <= 10) reach("quiet");
            }

            function start() {
              now = 0;
              day = 0;
              Object.assign(rules, { times: 1, every: 5, second: false });
              week.play(0);
              week.describe("A week of checks on 50 sites, still running.");
              run();
              pausable(true);
              rig.say("**It's Monday.** Every red dot is an alert for a site that was fine.");
            }

            start();
            return {
              tick(dt) {
                if (now >= WEEK) return;
                now = Math.min(WEEK, now + (dt * WEEK) / PLAY);
                week.play(now);
                count();
                if (now >= WEEK) return finish();
                if (Math.floor(now / DAY) > day) endOf(day++);
              },
              reset() {
                times.set(1);
                every.set(5, true);
                second.set(false, true);
                start();
              },
            };
          },
        ),
    },

    why: {
      lead: "A check that's right 999 times in 1,000 still gives 100 false alarms when you run it 100,000 times a week. So ask again before you wake anyone, and know what that costs.",
      body: [
        "The trouble is how many checks you make. Real outages are rare and checks aren't, so nearly every alert is false. In the week you can play above, 154 alerts go out at first, and 3 of them are real. That share is called **precision**. At 2% people stop looking, and that's **alert fatigue**.",
        "Asking again fixes chance. One failure is 1 in 1,000, and two in a row is 1 in a million. But each extra time costs another gap between checks, and you never hear about an outage that's shorter than those gaps. The share of real trouble you do hear about is called **recall**.",
        "Asking again from the same place doesn't help while that place is the one that's broken. In that same week your own network breaks once. 50 sites look down at the same moment, and all 50 are fine. A second place sorts that out in seconds. Its price is trouble that only some people can see, such as that week's outage on Friday.",
        "No setting gets all four right, so choose for each alert which mistake is worse. Then ask one more thing: does someone have to act on this now? If not, put it on a list for the morning, or delete it.",
      ],
      draw: {
        caption: "Put two questions between the check and the person. Is it really down? Does someone have to act now?",
        board: {
          cols: 4,
          rows: 2,
          small: { cols: 2, rows: 4 },
          nodes: {
            check: { name: "The check", sub: "every 5 minutes", at: [0, 0], small: [0, 0] },
            second: { name: "A second place", sub: "within seconds", at: [1, 0], small: [0, 1] },
            incident: { name: "An incident", sub: "one for each outage", at: [2, 0], small: [0, 2] },
            person: { name: "A person", sub: "told once", at: [3, 0], small: [0, 3], outside: true },
            log: { name: "The log", sub: "nobody is told", at: [1, 1], small: [1, 1] },
            list: { name: "A list", sub: "for the morning", at: [2, 1], small: [1, 2] },
          },
          links: [
            { from: "check", to: "second", label: "failed" },
            { from: "second", to: "incident", label: "failed too" },
            { from: "incident", to: "person", label: "act now" },
            { from: "second", to: "log", kind: "thin", label: "it's fine" },
            { from: "incident", to: "list", kind: "thin", label: "can wait" },
          ],
        },
      },
      words: [
        ["Precision", "Of the alerts you send, the share that are real."],
        ["Recall", "Of the real trouble, the share you hear about."],
        ["Detection time", "How long something is broken before you hear."],
        ["Alert fatigue", "People stop reading alerts when there are too many, or most are false."],
        ["Flapping", "Going up and down over and over, with an alert each time."],
      ],
      gave: "Time, and some real trouble. Every way to be surer makes you hear later, or miss something short or local. Where 10 minutes down costs a day's sales, a false alarm is the cheaper mistake. For a report that's read once a week, nobody should be woken at all.",
      line: "I'd wake someone only when a person has to act now. I'd confirm each failure from a second place first, because at 100,000 checks a week even 1 in 1,000 is 100 false alarms. It costs a few seconds, and it can miss trouble that only one region sees. So I'd count how many alerts were real, and how many outages a customer told us about first.",
      sources: [
        ["Google's SRE book on monitoring", "https://sre.google/sre-book/monitoring-distributed-systems/"],
        ["Google's SRE workbook on alerting", "https://sre.google/workbook/alerting-on-slos/"],
        ["Google's SRE book on practical alerting", "https://sre.google/sre-book/practical-alerting/"],
        ["Google Cloud on uptime checks", "https://docs.cloud.google.com/monitoring/uptime-checks"],
        ["The base rate fallacy", "https://en.wikipedia.org/wiki/Base_rate_fallacy"],
      ],
    },

    code: {
      intro: "open-ping checks sites every 12 minutes and tells you when one is down. It has been noisy before, so it now has rules about when to bother you.",
      items: [
        {
          ref: "open-ping:src/worker/checks/runner.ts:270-299",
          q: "A check fails, and open-ping asks again before it believes that. Which line throws the first answer away and goes by the second?",
          right: [294, 297, 296],
          hint: "The first answer is in `first`, and the second is in `second`. Find where only one of them goes on.",
          why: [
            "It waits 5 seconds and asks again from another region. From line 294 on, only the second answer counts. If that one is fine, it's stored as a blip and nobody is told.",
            "Two failures from one place could still be that place's own network. So for a website, line 285 asks from another region first, and from here only if that doesn't work.",
          ],
          verdict: "well",
          gave: "5 seconds and one more check for every failure. And you never hear about an outage that only one region can see.",
        },
        {
          ref: "open-ping:src/worker/notifications/dispatcher.ts:151-173",
          q: "One day a firewall rule made every site fail at once. Each site sent its own emails, about 30 in a few minutes. Which line now makes sites that fail together share one message?",
          right: [169, 167, 157, 158, 159, 160, 161, 166, 168],
          hint: "One rule joins messages together, and another one drops them. You want the first.",
          why: [
            "When 3 or more sites go down within 2 minutes, each channel, such as email or Slack, gets one message for all of them. Things that break together usually have one cause, so one message is enough to act on.",
            "The cap on line 171 is the safety net under it. After 10 alerts in 10 minutes the rest are dropped, and they aren't sent later.",
          ],
          verdict: "well",
          gave: "When 3 sites break in the same 2 minutes for 3 different reasons, the message still says that they probably share a cause.",
        },
        {
          ref: "open-ping:src/worker/checks/state.ts:351-379",
          q: "A site goes down at 12:00 and comes back at 12:12. At 12:24 it goes down again, and this time it stays down all night. Nobody is told about the second time. Which line decides that?",
          right: [357, 367, 366, 353, 354, 355],
          hint: "The rule is there to stop repeats. Find the one that looks at which alerts went out lately.",
          why: [
            "After a down alert, line 357 drops every other down alert for that site for an hour. The second outage starts inside that hour, so its alert is dropped. Then it's marked as told, so no later run sends it either.",
            "The first you hear is in the morning, when a message says that the site is back. A fix is to look once more when the hour is over, and send the alert if the site is still down.",
          ],
          verdict: "partly",
          gave: "At worst, a whole night of a site being down. What it gets for that is worth having: a site that goes up and down all day can't send you an alert each time.",
        },
      ],
      missing: [
        "open-ping sends its message once, and never learns whether anyone saw it. Teams with someone on call ask that person to confirm an alert, and call the next person if nobody does.",
        "When open-ping's own runs stop, no alert goes out, because those runs send the alerts. A quiet phone looks the same as a good week, so something outside has to check the checker. You've built that once, in n8builds-admin: its daily job checks in with an outside service, which emails you when a check-in doesn't come.",
      ],
    },

    load: {
      q: "open-ping watches 3 sites and tells you when one goes down. Say it watched 300, and every alert was real. Which part gives out first?",
      hint: "Put a number on each at 300 sites: checks in a run, rows in a day, messages in a day. Say each site goes down once a week. Which number is too big first?",
      right: "person",
      why: [
        "Say each site really goes down once a week, and you get two messages each time: it's down, and it's back. 3 sites send you about 1 a day, and 300 send you **86 a day**.",
        "If you take 5 a day seriously, you're full at 17 sites. That's about 6 times today, and half of what one run can check.",
        "None of these are false alarms. Even true ones turn into noise when there are too many. Every other limit here can be raised with money or code. Yours can't.",
      ],
      next: [
        "Send fewer messages. open-ping already joins sites that go down together, and the \"it's back\" message could wait for a daily summary.",
        "Rank the sites. Wake someone for the few that matter, and put the rest on a list for the morning.",
        "Share the load between people, so that nobody gets more than a few a day.",
        "After that, make room for the checks. One run fits only 37 on the free plan, so start runs more often or pay for the bigger one.",
      ],
      model: {
        name: "open-ping",
        calm: "Few enough messages that you read every one.",
        base: { label: "Say you watch this many sites:", unit: "sites", grows: "the sites", value: 3, min: 1, max: 10, step: 1 },
        notes: "Assumes one real outage a week for each site, with two messages, and a person who takes 5 messages a day seriously. That 5 is a guess, and yours may be different. A check takes half a second, and a site costs 750 rows a day. The limits are the ones of Cloudflare's free plan and of open-ping itself.",
        board: {
          cols: 4,
          rows: 2,
          small: { cols: 2, rows: 4 },
          nodes: {
            rows: { name: "The database", at: [0, 0], small: [0, 0], fill: 0 },
            run: { name: "One run", sub: "every 12 minutes", at: [1, 0], small: [0, 1], state: "ok" },
            time: { name: "Time limit", at: [2, 0], small: [1, 1], fill: 0 },
            requests: { name: "Request limit", at: [3, 0], small: [1, 2], fill: 0 },
            sites: { name: "The sites", at: [3, 1], small: [1, 3], outside: true },
            alert: { name: "An alert", sub: "down, then back", at: [1, 1], small: [0, 2] },
            person: { name: "Your attention", at: [2, 1], small: [0, 3], fill: 0 },
          },
          links: [
            { id: "go", from: "run", to: "time" },
            { id: "ask", from: "time", to: "requests" },
            { id: "out", from: "requests", to: "sites" },
            { id: "save", from: "run", to: "rows", kind: "thin" },
            { id: "tell", from: "run", to: "alert" },
            { id: "read", from: "alert", to: "person" },
          ],
        },
        flow: [{ link: "go", next: [1, 3, 4] }, { link: "ask" }, { link: "out", next: [] }, { link: "save", next: [] }, { link: "tell", chance: 0.5 }, { link: "read", next: [] }],
        parts: {
          person: {
            name: "Your attention",
            what: "alerts a day",
            use: (sites) => (sites * 2) / 7 / 5,
            sub: (sites) => `${SD.num((sites * 2) / 7, 0)} of 5 a day`,
            broke: "Every one of these alerts is real, and it's still too many. You start to skim, and the one that matters looks like all the others.",
            fix: "Join them up and rank them",
          },
          requests: {
            name: "Request limit",
            what: "for each run",
            use: (sites) => sites / 37,
            sub: (sites) => `${SD.num(Math.min(37, sites))} of 37 checks`,
            no: "This is the first machine to give out, at 12 times the sites. The rest would wait 12 minutes for the next run. But something wears out at half of that.",
            broke: "37 checks fit in one run on the free plan. The rest wait 12 minutes for the next one, so you hear later.",
            fix: "Split the sites between more runs",
          },
          rows: {
            name: "The database",
            what: "rows written in a day",
            use: (sites) => (sites * 750) / 100000,
            sub: (sites) => `${SD.num(sites * 750)} of 100,000`,
            no: "Each site costs about 750 rows a day, and the free plan allows 100,000. That's enough for 133 sites.",
            broke: "The free plan takes 100,000 rows a day. After that the results can't be saved.",
            fix: "Write fewer rows for each check",
          },
          time: {
            name: "Time limit",
            what: "for each run",
            use: (sites) => (Math.min(37, sites) * 0.5) / 360,
            sub: (sites, u) => `${SD.num(u * 360, u * 360 < 10 ? 1 : 0)} s of 360`,
            no: "A run fits 37 checks. Even one after another, at half a second each, they take 19 seconds. A run may start checks for 6 minutes.",
            broke: "A run stops starting checks after 6 minutes, so that it has time to save the results.",
            fix: "Share the list between runs",
          },
        },
      },
    },

    recall: [
      {
        q: "You check 200 things every minute, and a check is wrong 1 time in 10,000. You send an alert on the first failure. How many false alarms is that?",
        choices: [
          { text: "About 30 a day", right: true },
          { text: "About 1 a week, because the check is nearly always right", hint: "How many checks is it in a day? 200 × 60 × 24." },
          { text: "About 3 a day", hint: "Count the checks in a day once more. It's nearly 300,000." },
          { text: "None that matter, at 1 in 10,000", hint: "That's for one check. How many do you make?" },
        ],
        why: "200 × 1,440 minutes is 288,000 checks a day, and 1 in 10,000 of them is 29. A small chance times a big number is a lot of alerts.",
      },
      {
        q: "Your checks run in one data center. Its network breaks for 10 minutes. You check every minute, and you send an alert after 3 failures in a row. What happens?",
        choices: [
          { text: "Everything you watch looks down, and you get an alert for each", right: true },
          { text: "Nothing, because 3 failures in a row can't be chance", hint: "They aren't chance. Do they have to be the site's fault?" },
          { text: "You get one alert, because it's one problem", hint: "Does the checker know that it's one problem?" },
        ],
        why: "Asking again removes chance. It can't remove a fault of the place that asks. For that you need a second place.",
      },
      {
        q: "You check a site every 5 minutes. To get fewer false alarms, you now send an alert after 4 failures in a row instead of 2. What do you give up?",
        choices: [
          { text: "You hear 10 minutes later, and miss outages under 15 minutes", right: true },
          { text: "You hear 10 minutes later, and still hear about every outage", hint: "What does the checker see if the site is back before the fourth check?" },
          { text: "Only some extra checks, which cost next to nothing", hint: "It makes the same checks as before. How long do 4 of them take?" },
          { text: "Nothing, because the false alarms were useless anyway", hint: "How long is it from the first failed check to the fourth?" },
        ],
        why: "4 failures in a row take 3 gaps of 5 minutes. Anything shorter is over before you'd be told.",
      },
      {
        q: "Every failure is checked again from a second region before anyone is told. Which outage will you never hear about?",
        choices: [
          { text: "One that only people in one region can see", right: true },
          { text: "One that starts in the middle of the night", hint: "Do the checks stop at night?" },
          { text: "One that takes down every site at once", hint: "If they're really down, what does the second region see?" },
        ],
        why: "The second region can still reach the site, so it says that all is well. The people who can't reach it know better.",
      },
      {
        q: "A team gets 40 alerts a day, and 2 of them need someone to do something. What do they fix first?",
        choices: [
          { text: "The 38, by deleting them or sending them to a list", right: true },
          { text: "The number of people who read them, by adding one more", hint: "Would the new person read all 40 for long?" },
          { text: "The sound, so that nobody can miss an alert", hint: "Which alerts would get louder?" },
        ],
        why: "People learn to ignore a source that's wrong 19 times in 20. An alert should mean that someone has to act.",
      },
    ],

    exercise: {
      kind: "decide",
      q: "An app sends the day's lunch orders to 40 school kitchens, early in the morning while you sleep. When should it wake you?",
      facts: [
        "The job starts at 5:00. It sends each kitchen its list, tries again every minute, and waits for the kitchen to confirm.",
        "Most mornings one or two kitchens can't be reached until someone switches the computer on. By 5:20 they're all on.",
        "Twice this year the job didn't start at all.",
        "The kitchens start cooking at 6:00. Without a list they guess, and food gets thrown away.",
        "Once you're awake, a fix takes about 20 minutes.",
      ],
      options: [
        { text: "On the first list that fails to send", reply: "That wakes you most mornings, for something that's fine by 5:20 without you. And on the two days when the job didn't start, no list failed, so you'd have slept through both." },
        { text: "After 3 failures in a row for the same kitchen", reply: "That works against chance, and this isn't chance. A computer that's off fails 20 times in a row, so you're still woken most mornings. And a job that never starts has no failures to count." },
        { text: "At 5:30, if any kitchen hasn't confirmed", reply: "It looks at what the kitchens need, so it catches every cause, even one that nobody thought of. The price is that you hear at 5:30 about something that broke at 5:00." },
        { text: "At 5:30, if the job still reports a failure", reply: "The time is right, and most mornings are quiet. But it waits for the job to say that something is wrong, and a job that never started says nothing. You'd have slept through both of those days." },
      ],
      best: 2,
      points: [
        "It looks at the result the kitchens need, which is a confirmed list.",
        "A job that never starts reports no failure. Only the missing result shows it.",
        "The time comes from a sum: 6:00, less 20 minutes for the fix, less 10 to spare.",
        "By 5:20 the slow kitchens have sorted themselves out, so most mornings nobody is woken.",
        "What it costs: you can hear 30 minutes after something broke.",
        "What would change your mind, such as a fix that takes an hour.",
      ],
      model: [
        "I'd wake someone at 5:30 if any kitchen hasn't confirmed its list. A fix takes 20 minutes and they cook at 6:00, so that leaves 10 minutes to spare. The slow computers are all on by 5:20, so most mornings nobody is woken.",
        "I'd look for the missing confirmation instead of waiting for an error. Twice this year the job never started, and a job that isn't running reports nothing.",
        "What I give up is time. Something that breaks at 5:00 stays quiet until 5:30. If a fix took an hour, I'd start the job at 4:00 and ask the kitchens to leave their computers on.",
      ],
    },

    say: {
      question: "Your team gets 40 alerts a day and ignores most of them. Fix it.",
      push: "You've made it quieter. How do you know you aren't missing something?",
      points: [
        "Count first: go through a week of alerts, and mark the ones where someone had to do something.",
        "Wake a person only when they have to act now. The rest goes to a morning list, or is deleted.",
        "Confirm a failure before you alert, by asking again or from a second place, and say what that costs in minutes.",
        "One message for one problem: join what breaks together, and don't repeat it.",
        "A target with a number, such as under 5 alerts a day with 9 in 10 of them real.",
        "How you'd know you're missing something: compare with what customers reported, and count the outages they found first.",
        "Watch what people feel, such as failed orders, because it also shows causes nobody thought of.",
      ],
      model: [
        "I'd start by counting. I'd take last week's 280 alerts and mark the ones where someone had to do something. If that's 14, then 19 in 20 are noise, and people are right to ignore them.",
        "Then every alert has to earn its place. If a person has to act now, it can wake someone. If it can wait, it goes on a list for the morning. If nobody ever acts on it, I delete it. For what's left, I'd confirm from a second place before sending, which costs a few seconds, and join alerts that come together into one. I'd aim for under 5 a day, with 9 in 10 real.",
        "Quieter could mean I'm missing things, so I'd measure that too. After each outage I'd ask who found it first, us or a customer. If customers win, I've gone too far. I'd also alert on what people feel, such as orders that fail, because that catches causes I didn't think of. And once a month I'd break something on purpose, to see whether the phone rings.",
      ],
    },
  };
}
