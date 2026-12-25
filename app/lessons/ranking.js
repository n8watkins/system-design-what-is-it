SD.lessons.ranking = {
  title: "Ranking",
  ask: "How do you turn votes into an order people can trust?",
  from: "From portfolio-rank.",
  minutes: 40,

  guess: {
    scene: "A site shows two dogs at a time, and visitors pick the cuter one. It has 1,000 dogs. Half of them have had 100 votes each. The other half are new and have had 3. You sort all 1,000 by the share of votes they won.",
    q: "Who's at the very top of the list, and who's at the very bottom?",
    hint: "How hard is it to win 3 votes out of 3? And 100 out of 100?",
    choices: [
      { text: "The best and the worst of the dogs with 100 votes", hint: "To be at the very top, a dog needs a perfect score. How likely is that after 100 votes?" },
      { text: "Dogs with 3 votes, at both ends", right: true },
      { text: "The dogs with 100 votes at the top, and the new ones at the bottom", hint: "The list only looks at the share. Does a share say how many votes it came from?" },
      { text: "A mix at both ends, because half the dogs are new", hint: "It would be a mix if both halves were as likely to get a perfect score. Are they?" },
    ],
    why: "By luck alone, an average dog wins 3 out of 3 about 1 time in 8. So 60 or more of the new dogs have a perfect score, and about as many have zero. After 100 votes, nobody has either. Both ends of the list show you who has the fewest votes, and the best dog with 100 votes comes after 60 that have 3.",
  },

  sim: {
    intro: "Visitors see two dogs and pick the cuter one. On the left is the list your site shows. On the right is where each dog belongs, which you'd never get to see in real life. Every crossing is a pair in the wrong order.",
    goals: [
      ["lucky", "Get a newcomer to first place with a single vote."],
      ["earn", "Sort the list so that a newcomer has to earn its place, then get the new dog Nala into the top three."],
      ["script", "Let a script put Otto, who belongs last, in the top three."],
      ["stopped", "Stop the script in two different ways, and see what each one costs."],
    ],
    build: (reach) =>
      SD.rig(
        {
          label: "A contest for the cutest dog: the order the votes give, and the order it should be",
          readouts: [
            ["votes", "Votes counted"],
            ["wrong", "Pairs in the wrong order"],
            ["fake", "The script's votes counted"],
            ["lost", "Honest votes lost"],
          ],
        },
        (rig) => {
          const { h, s } = SD;
          /* The dogs. The number is where each one belongs once all 12 are in. */
          const DOGS = [["Luna", 1], ["Rex", 3], ["Coco", 4], ["Milo", 5], ["Ruby", 6], ["Max", 7], ["Bella", 8], ["Pip", 9], ["Daisy", 10], ["Otto", 12], ["Ziggy", 11], ["Nala", 2]];
          const [MAX, BELLA, OTTO, ZIGGY, NALA] = [5, 6, 9, 10, 11];
          const cute = DOGS.map(([, at]) => 25 + (6.5 - at) * 1.8); // on the rating's own scale
          const LUCK2 = (25 / 6) ** 2; //                              how much of one vote is luck
          const picks = (a, b) => 1 / (1 + Math.exp((cute[b] - cute[a]) / Math.sqrt(2 * LUCK2)));
          const SEED = 37815;
          const FAKES = 50;

          /* ----- the votes. Every one is kept, so any rule can count them all again ----- */

          let log = []; // { win, lose, day, who: "home" | "office" | "script", signs }
          let dogs, day, turn;
          function aDay() {
            const random = SD.random(SEED * 1000 + ++day);
            return Array.from({ length: 100 }, () => {
              const a = Math.floor(random() * dogs);
              let b = Math.floor(random() * (dogs - 1));
              if (b >= a) b++;
              const [win, lose] = random() < picks(a, b) ? [a, b] : [b, a];
              return { win, lose, day, who: random() < 0.3 ? "office" : "home", signs: random() < 0.4 };
            });
          }
          /** Otto against each of the others in turn, and Otto always wins. */
          const aScript = () =>
            Array.from({ length: FAKES }, () => {
              const lose = turn++ % (dogs - 1);
              return { win: OTTO, lose: lose < OTTO ? lose : lose + 1, day, who: "script" };
            });

          /* ----- the count: which votes a rule lets in, and what they do to the ratings ----- */

          let tally;
          function lets(v) {
            const { used } = tally;
            if (rule.value === "address" && v.who !== "home") {
              const key = v.who + v.day; // the office shares one address, and so do the script's votes
              return (used[key] = (used[key] || 0) + 1) <= 10;
            }
            if (rule.value === "account") {
              if (v.who !== "script") return v.signs;
              if (used[v.lose]) return false;
              return (used[v.lose] = true);
            }
            return true; // a script throws its cookies away, so each vote looks like a new browser
          }
          /** One vote. The less is known about a dog, the further it moves (Weng and Lin's rating, for two). */
          function rate(w, l) {
            w.spread2 += 0.007;
            l.spread2 += 0.007;
            const all2 = w.spread2 + l.spread2 + 2 * LUCK2;
            const all = Math.sqrt(all2);
            const expected = 1 / (1 + Math.exp((l.mean - w.mean) / all));
            w.mean += (w.spread2 / all) * (1 - expected);
            l.mean -= (l.spread2 / all) * (1 - expected);
            for (const d of [w, l]) d.spread2 *= 1 - (d.spread2 / all2) * (Math.sqrt(d.spread2) / all) * expected * (1 - expected);
          }
          function count(v) {
            const ok = lets(v);
            if (v.who === "script") tally.fakes++;
            if (!ok) return void (v.who !== "script" && tally.lost++);
            if (v.who === "script") tally.fake++;
            tally.counted++;
            const [w, l] = [tally.dogs[v.win], tally.dogs[v.lose]];
            rate(w, l);
            w.won++;
            w.votes++;
            l.votes++;
          }
          function countAll() {
            tally = { dogs: DOGS.map(() => ({ mean: 25, spread2: (25 / 3) ** 2, won: 0, votes: 0 })), used: {}, counted: 0, fake: 0, fakes: 0, lost: 0 };
            log.forEach(count);
          }

          /* ----- the order ----- */

          const share = (d) => (d.votes ? d.won / d.votes : 0);
          const doubt = (d) => 2 * Math.sqrt(d.spread2);
          const SCORE = { win: share, rating: (d) => d.mean, low: (d) => d.mean - doubt(d) };
          let order = []; // the dogs as the list shows them
          let wrongs = 0;
          function orderBy(how) {
            const score = SCORE[how];
            const all = tally.dogs;
            return DOGS.map((_, i) => i).slice(0, dogs).sort((a, b) => score(all[b]) - score(all[a]) || all[b].votes - all[a].votes || a - b);
          }
          function sortThem() {
            order = orderBy(sort.value);
            wrongs = 0;
            order.forEach((a, i) => order.slice(i + 1).forEach((b) => (wrongs += cute[a] < cute[b])));
          }
          const place = (dog, list = order) => list.indexOf(dog) + 1;
          const nth = (dog, list) => place(dog, list) + (["st", "nd", "rd"][place(dog, list) - 1] || "th");

          /* ----- the picture ----- */

          const INK = "#f1f8f4";
          const SOFT = "#9fbcad";
          const BLUE = "#4796dd";
          const LAMP = "#ffe48a";
          const RED = "#ff6f5b";
          const svg = s("svg", { role: "img", style: { display: "block", width: "100%", overflow: "visible" } });
          const swatch = (...shapes) => s("svg", { width: 22, height: 16, viewBox: "0 0 22 16", "aria-hidden": "true", style: { flex: "none" } }, ...shapes);
          const says = (text, ...shapes) => h("span", { style: { display: "flex", alignItems: "center", gap: "6px" } }, swatch(...shapes), text);
          const bar = (x) => s("rect", { x, y: 0, width: 4, height: 16, rx: 1.5, fill: INK });
          const legend = h("div", { style: { display: "flex", flexWrap: "wrap", gap: "4px 20px", marginTop: "10px", color: SOFT, font: "500 14.5px/1.35 var(--body)" } });
          const plate = h("div", { style: { background: "var(--plate)", color: INK, borderRadius: "6px", padding: "12px", marginTop: "12px" } }, svg, legend);
          const sort = SD.segment({ label: "Sort the list by", value: "win", options: [["win", "Win rate"], ["rating", "Rating"], ["low", "Rating minus doubt"]], onchange: () => (settle(), tell("sort")) });
          rig.el.prepend(sort.el, plate);

          const words = (attrs, ...kids) => s("text", { fill: SOFT, "dominant-baseline": "central", ...attrs, style: { font: "500 14.5px/1 var(--body)", ...attrs.style } }, ...kids);
          const back = s("g");
          const tangle = s("g");
          const front = s("g");
          const crossings = s("g");
          svg.append(back, tangle, front);
          const rows = DOGS.map(([name]) => {
            const r = {
              now: null, // where it's drawn at this moment
              line: s("path", { fill: "none", "stroke-width": 2.5, "stroke-linecap": "round" }),
              name: words({ style: { font: "700 16px/1 var(--display)" } }, name),
              record: words({}),
              band: s("rect", { height: 12, y: -6, rx: 6, fill: BLUE, opacity: 0.55 }),
              dot: s("circle", { r: 4.5, fill: INK }),
              key: s("rect", { width: 4, height: 18, y: -9, rx: 1.5, fill: INK }),
            };
            r.el = s("g", null, r.band, r.dot, r.key, r.name, r.record);
            tangle.append(r.line);
            front.append(r.el);
            return r;
          });
          tangle.append(crossings);
          const ring = (attrs) => s("circle", { r: 4, fill: "var(--plate)", stroke: INK, "stroke-width": 1.75, ...attrs });
          const rings = Array.from({ length: 66 }, () => ring());

          let L; // the layout, worked out from the width
          function measure() {
            const width = Math.max(240, plate.clientWidth - 24);
            const small = width < 520;
            const row = small ? 37 : 30;
            const top = 28;
            const at = small ? { name: 27, record: 27, band: 100, right: width - 20 } : { name: 34, record: 96, band: 216, right: width - 22 };
            at.bandTo = at.band + (at.right - at.band) * 0.46;
            at.left = at.bandTo + (small ? 14 : 26);
            L = { width, small, ...at, y: (i) => top + row * (i + 0.5), height: top + row * DOGS.length };
            svg.setAttribute("viewBox", `0 0 ${width} ${L.height}`);
            svg.setAttribute("height", L.height);
            const head = { y: 9, style: { font: "600 14.5px/1 var(--display)" } };
            const byShare = sort.value === "win";
            back.replaceChildren(
              words({ x: 0, ...head }, "Your list"),
              words({ x: L.band, ...head }, byShare ? (small ? "Won" : "Share of votes won") : "Rating"),
              words({ x: width, "text-anchor": "end", ...head }, small ? "Truth" : "Where it belongs"),
              ...DOGS.flatMap((_, i) => {
                const y = L.y(i);
                const here = i < dogs;
                const number = (x, fill) => words({ x, y: y + 0.5, "text-anchor": "middle", fill, opacity: here ? 1 : 0.45, style: { font: "700 15px/1 var(--display)" } }, String(i + 1));
                return [
                  ...(i < 3 ? [s("circle", { cx: 11, cy: y, r: 11, fill: INK })] : []),
                  number(11, i < 3 ? "#0f211a" : SOFT),
                  s("line", { x1: L.band, x2: L.bandTo, y1: y, y2: y, stroke: SOFT, opacity: here ? 0.28 : 0 }),
                  number(width - 9, here ? INK : SOFT),
                ];
              }),
            );
            legend.replaceChildren(
              says("What it's sorted by", bar(9)),
              ...(byShare ? [] : [says("How far off the rating could be", s("rect", { x: 0, y: 2, width: 22, height: 12, rx: 6, fill: BLUE, opacity: 0.55 }), ...(sort.value === "low" ? [s("circle", { cx: 11, cy: 8, r: 4, fill: INK })] : []))]),
              says("A pair in the wrong order", ring({ cx: 11, cy: 8 })),
            );
          }
          /** Where a dog should be drawn now. */
          function goal(i) {
            const d = tally.dogs[i];
            const across = (v) => L.band + Math.max(0, Math.min(1, v)) * (L.bandTo - L.band);
            const scale = (v) => across((v + 5) / 55);
            const at = sort.value === "win" ? across(share(d)) : scale(d.mean);
            const [from, to] = sort.value === "win" ? [at, at] : [scale(d.mean - doubt(d)), scale(d.mean + doubt(d))];
            return { y: L.y(place(i) - 1), right: L.y(cute.slice(0, dogs).filter((c) => c > cute[i]).length), from, to, at, key: sort.value === "low" ? from : at };
          }
          let resting = false;
          /** Moves everything part of the way to where it should be. draw(1) goes all the way. */
          function draw(step) {
            resting = true;
            rows.forEach((r, i) => {
              const here = i < dogs;
              r.el.style.display = r.line.style.display = here ? "" : "none";
              if (!here) return void (r.now = null);
              const to = goal(i);
              r.now ||= { ...to, y: L.height + 20, right: L.height + 20 };
              for (const k in to) {
                const gap = to[k] - r.now[k];
                if (step === 1 || Math.abs(gap) < 0.3) r.now[k] = to[k];
                else (r.now[k] += gap * step), (resting = false);
              }
              const n = r.now;
              const d = tally.dogs[i];
              const color = i === OTTO && tally.fake ? RED : i === ZIGGY || i === NALA ? LAMP : INK;
              const put = (el, attrs) => Object.entries(attrs).forEach(([k, v]) => el.setAttribute(k, v));
              put(r.el, { transform: `translate(0 ${n.y})` });
              put(r.name, { x: L.name, y: L.small ? -8 : 0.5, fill: color });
              put(r.record, { x: L.record, y: L.small ? 9 : 0.5 });
              const record = `${L.small ? "" : "won "}${d.won} of ${d.votes}`;
              if (r.record.textContent !== record) r.record.textContent = record;
              put(r.band, { x: n.from, width: Math.max(0, n.to - n.from) });
              put(r.dot, { cx: n.at });
              r.dot.style.display = sort.value === "low" ? "" : "none";
              put(r.key, { x: n.key - 2 });
              put(r.line, { d: `M${L.left} ${n.y}L${L.right - 8} ${n.right}`, stroke: color === INK ? SOFT : color, opacity: color === INK ? 0.7 : 1 });
            });
            const marks = [];
            const shown = rows.slice(0, dogs);
            shown.forEach((a, i) =>
              shown.slice(i + 1).forEach((b) => {
                const from = a.now.y - b.now.y;
                const to = a.now.right - b.now.right;
                if (from * to >= 0) return;
                const t = from / (from - to);
                const mark = rings[marks.length];
                mark.setAttribute("cx", L.left + t * (L.right - 8 - L.left));
                mark.setAttribute("cy", a.now.y + t * (a.now.right - a.now.y));
                marks.push(mark);
              }),
            );
            crossings.replaceChildren(...marks);
          }

          /* ----- what it says ----- */

          function show() {
            sortThem();
            const pairs = (dogs * (dogs - 1)) / 2;
            rig.out.set("votes", tally.counted);
            rig.out.set("wrong", `${wrongs} of ${pairs}`, wrongs / pairs > 0.15 ? "warn" : "");
            rig.out.set("fake", tally.fakes ? `${tally.fake} of ${tally.fakes}` : "none yet", !tally.fake ? "" : tally.fake < tally.fakes ? "warn" : "bad");
            rig.out.set("lost", tally.lost, tally.lost ? "warn" : "");
            resting = false;
          }
          const earned = () => dogs === 12 && sort.value === "low" && place(NALA) <= 3 && tally.dogs[NALA].votes > 1;
          const fooled = () => tally.fake > 0 && place(OTTO) <= 3;
          const allIn = () => tally.fakes > 0 && tally.fake === tally.fakes;
          const stopped = new Set();
          let lucky = false;
          function check() {
            if (order[0] >= ZIGGY && tally.dogs[order[0]].votes === 1) (lucky = true), reach("lucky");
            if (earned()) reach("earn");
            if (fooled()) reach("script");
            if (tally.fake < tally.fakes && tally.lost && place(OTTO) > 3) stopped.add(rule.value);
            if (stopped.size > 1) reach("stopped");
          }

          const honest = () => tally.dogs[OTTO].votes - tally.fake;
          const mixed = () => `The list has ${wrongs} of ${(dogs * (dogs - 1)) / 2} pairs in the wrong order.`;
          const fresh = () => dogs === 12 && tally.dogs[ZIGGY].votes === 1 && tally.dogs[NALA].votes === 1;
          const NEW = {
            win: () => `**${DOGS[order[0]][0]} is first, with one vote.** Nala has the same record, 1 of 1. One of them belongs 2nd and the other 11th, and a win rate can't tell you which. Try the other ways to sort.`,
            rating: () => `One lucky vote puts **Ziggy ${nth(ZIGGY)}**, and it belongs 11th. The long blue bands say both newcomers' ratings could be far off, but this order ignores that.`,
            low: () => `To this order, one vote proves very little. **Nala is ${nth(NALA)}**, though it belongs 2nd. It has to wait until more votes make its band shorter.`,
          };
          const HOW = {
            win: () => {
              const byRating = orderBy("rating");
              return allIn() && place(OTTO) > 3 && place(OTTO, byRating) < place(OTTO)
                ? `By win rate Otto is ${nth(OTTO)}, because its ${honest()} honest votes still hold it down. By rating it's **${nth(OTTO, byRating)}**. A rating follows the newest votes more closely, and the false ones came late.`
                : `Sorted by the share of votes each dog has won. ${mixed()}`;
            },
            rating: () => "Sorted by the best guess of how good each dog is. The blue band shows how far off the guess could be. It gets shorter as votes come in.",
            low: () =>
              "Sorted by the low end of the blue band: the rating minus the doubt. A dog with few votes has a long band, so it starts low." +
              (earned() && !fooled() ? ` Nala is ${nth(NALA)} now, but with one vote it would be far down. That wait is the price.` : ""),
          };
          const got = () => `Only ${tally.fake} of the script's ${tally.fakes} votes get in`;
          const RULE = {
            all: () => (tally.fakes ? `Counted again, with every vote in. Otto is ${nth(OTTO)}.` : "Every vote counts."),
            browser: () =>
              tally.fakes
                ? `Counted again, with one vote for each pair from each browser. The script clears its cookies before every vote, so it looks like ${tally.fakes} new people. **All ${tally.fake} still count.**`
                : "One vote for each pair from each browser. No script has run yet, so there's nothing to stop.",
            address: () =>
              tally.fakes
                ? `Counted again, with ten votes a day from each address. ${got()}, and Otto is ${nth(OTTO)}. But say 3 in 10 votes come from one office, which shares an address: **${tally.lost} honest votes are lost.**`
                : `Ten votes a day from each address. Say 3 in 10 votes come from one office, which shares an address. No script has run yet, and ${tally.lost} honest votes are lost already.`,
            account: () =>
              tally.fakes
                ? `Counted again, with one vote for each pair from each account. ${got()}. But say 4 in 10 visitors would sign in: **${tally.lost} honest votes are lost.** ${place(OTTO) < dogs - 2 ? `With so few left, those ${tally.fake} still lift Otto to ${nth(OTTO)}.` : `Otto is ${nth(OTTO)}.`}`
                : `One vote for each pair from each account. Say 4 in 10 visitors would sign in to vote on a dog. No script has run yet, and ${tally.lost} honest votes are lost already.`,
          };
          let told = 0; // the day it last said something about
          const SAY = {
            start: () => `After ${tally.counted} votes, about 60 for each dog, the win rate has only ${wrongs} of 45 pairs in the wrong order. Now let two new dogs in.`,
            join: () => NEW[sort.value](),
            sort: () => (fresh() ? NEW : HOW)[sort.value]() + (fooled() ? ` In this order Otto is ${nth(OTTO)}, because no order can tell which votes are false.` : ""),
            rule: () => RULE[rule.value](),
            day: () => {
              const votes = (day - told) * 100;
              const [n, z] = [tally.dogs[NALA], tally.dogs[ZIGGY]];
              const clean = !tally.fake && !tally.lost;
              if (tally.fake && place(OTTO) < 10 && (allIn() || fooled() || !earned()))
                return `After ${votes} more honest votes, Otto is ${nth(OTTO)}. ${allIn() ? `It takes hundreds of them to wash out ${tally.fakes} false ones.` : `The ${tally.fake} false votes that got in still count.`}`;
              if (dogs < 12) return `${votes} more votes. ${mixed()} ${clean ? "When every dog has plenty of votes, any way to sort does well. " : ""}Let the two newcomers in.`;
              const missed = lucky ? "" : " For the first goal, start again and let them join right away."; // it starts sorted by win rate
              if (sort.value !== "low") {
                const over = place(ZIGGY) > 6;
                return `${votes} more votes${over ? ", and the luck wears off" : ""}. Ziggy has won ${z.won} of ${z.votes} and is ${nth(ZIGGY)}. Nala has won ${n.won} of ${n.votes} and is ${nth(NALA)}.${!over ? " With so few votes counted, luck still decides a lot." : clean ? " This order looks fine until the next newcomer." : ""}${missed}`;
              }
              if (!earned()) return `Nala has won ${n.won} of ${n.votes}, so its band is shorter and it's ${nth(NALA)}. It belongs 2nd. Give it another day.${missed}`;
              return `**Nala has earned ${nth(NALA)} place,** with ${n.won} wins in ${n.votes} votes. By win rate, one vote was enough. The wait is the price of this order: a good newcomer starts near the bottom too.${missed}`;
            },
            script: () => {
              if (!allIn()) return `The script has tried ${tally.fakes} times. With this rule, ${tally.fake} of its votes got in, and Otto is ${nth(OTTO)}.`;
              const many = `In one minute, one person's script cast ${FAKES} votes. ${rule.value === "browser" ? "Each one looked like a new browser. " : ""}`;
              if (place(OTTO) > 3) return `${many}Otto is ${nth(OTTO)}, and it belongs last. ${sort.value === "win" ? `Its ${honest()} honest votes still hold the win rate down. Try another way to sort, or run it again.` : "Run it again."}`;
              return `${many}**Otto is ${nth(OTTO)}, and it belongs last.**${sort.value === "win" ? "" : " Its band is short, so the rating is sure of itself. It's wrong."}`;
            },
          };
          function tell(what) {
            rig.say(SAY[what]());
            told = day;
            svg.setAttribute("aria-label", `Your list, from first to last: ${order.map((i) => DOGS[i][0]).join(", ")}. Pairs in the wrong order: ${wrongs}.`);
            check();
          }

          /* ----- the controls ----- */

          let coming = []; // votes still on their way
          let speed = 0;
          let after = "";
          const still = () => SD.reduced() || rig.loop?.paused; // nothing moves, so show the end at once
          /** Counts everything at once, with the order and the rule that are chosen now. */
          function settle() {
            log.push(...coming);
            coming = [];
            countAll();
            show();
            measure();
            if (still()) draw(1);
          }
          function cast(votes, what) {
            coming.push(...votes);
            speed = Math.max(25, coming.length / 3.5);
            after = what;
            if (still()) return settle(), tell(after);
            rig.say(what === "day" ? "100 people are voting." : "The script is voting for Otto.");
          }
          rig.button("Next day: 100 votes", () => cast(aDay(), "day"), true);
          const join = rig.button("Two newcomers join", () => {
            settle();
            dogs = 12;
            join.hidden = true;
            /* Each wins its first vote. Ziggy needs luck for that: about 1 time in 4. */
            log.push({ win: ZIGGY, lose: MAX, day, who: "home", signs: true }, { win: NALA, lose: BELLA, day, who: "home", signs: true });
            settle();
            tell("join");
          });
          rig.button("Run a script for Otto", () => cast(aScript(), "script"));
          const rule = rig.add(
            SD.segment({
              label: "Which votes count",
              value: "all",
              options: [["all", "All of them"], ["browser", "One per browser"], ["address", "Ten per address"], ["account", "One per account"]],
              onchange: () => (settle(), tell("rule")),
            }),
          );

          function reset() {
            log = [];
            coming = [];
            stopped.clear();
            dogs = 10;
            day = turn = 0;
            join.hidden = false;
            sort.set("win", true);
            rule.set("all", true);
            log.push(...aDay(), ...aDay(), ...aDay());
            settle();
            draw(1);
            tell("start");
          }
          let due = 0;
          reset();
          const status = rig.el.querySelector(".status");
          let wide = 0;
          new ResizeObserver(() => {
            if (plate.clientWidth === wide) return; // only the legend grew, so let the rows slide
            wide = plate.clientWidth;
            measure();
            draw(1);
            status.style.minHeight = L.small ? "8.1em" : "4.1em"; // so the buttons stay put while the words change
          }).observe(plate);
          return {
            tick(dt) {
              if (coming.length) {
                due += dt * speed;
                const some = coming.splice(0, Math.floor(due));
                due -= some.length;
                for (const v of some) count(v), log.push(v);
                if (some.length) show();
                if (!coming.length) tell(after);
              }
              if (!resting) draw(1 - Math.exp(-dt * 9));
            },
            reset,
          };
        },
      ),
  },

  why: {
    lead: "Rank by what you're sure of. And make a false vote cost something, because no score can tell it from an honest one.",
    body: [
      "A **win rate** leaves out how many votes it's made of. That's how, in the simulation, one lucky vote puts Ziggy above dogs with 60. More votes fix it, until the next newcomer.",
      "A **rating** starts as a guess and moves with each vote. Beating a strong opponent moves it more than beating a weak one. The one in the simulation also keeps its **uncertainty**: how far off the guess could be. While that's large, each vote moves the rating a long way. As votes come in, the steps get smaller.",
      "Sort by the rating minus the doubt, and a newcomer has to earn its place. The doubt is twice the uncertainty, to be on the safe side. Plain up and down votes have the same trick, called the **lower bound**. If you want to be 95% sure, 1 win out of 1 only means a real share of about 21% or more. 90 out of 100 means about 83% or more, so it goes first.",
      "None of this helps against false votes. By win rate, 50 of them take Otto part of the way up. By rating they take it to the top, because a rating follows the newest votes more closely. What protects a list is the cost of one more false vote: an account, an address, some time.",
      "Every check like that turns honest people away too. One vote per account costs the simulation 6 honest votes in 10, so each false one that still gets in weighs more. You need fewer checks if you keep every vote, with when it came and who sent it. Then you can take false ones out later and count again.",
    ],
    draw: {
      caption: "Keep every vote. The ratings come from the votes and the page comes from the ratings, so you can work both out again at any time.",
      board: {
        cols: 3,
        rows: 2,
        small: { cols: 2, rows: 3 },
        nodes: {
          visitor: { name: "Visitor", sub: "picks one of two", at: [0, 0], small: [0, 0], outside: true },
          app: { name: "Your app", sub: "does this one count?", at: [1, 0], small: [1, 0] },
          votes: { name: "Votes", sub: "every one, kept", at: [2, 0], small: [1, 1] },
          ratings: { name: "Ratings", sub: "how good, how sure", at: [2, 1], small: [1, 2] },
          page: { name: "Top 100 page", sub: "kept for 5 minutes", at: [1, 1], small: [0, 2] },
          readers: { name: "Readers", at: [0, 1], small: [0, 1], outside: true },
        },
        links: [
          { from: "visitor", to: "app", label: "a vote", smallLabel: "vote" },
          { from: "app", to: "votes", label: "save it", smallLabel: "save it" },
          { from: "votes", to: "ratings", label: "update two, in one step", smallLabel: "update two", labelSide: -1 },
          { from: "ratings", to: "page", label: "by the low end", smallLabel: "sort" },
          { from: "page", to: "readers", label: "the same copy", smallLabel: "one copy" },
        ],
      },
    },
    words: [
      ["Elo rating", "A score that goes up with a win and down with a loss, by more when the result is a surprise. It doesn't know how sure it is. TrueSkill and OpenSkill are ratings that do."],
      ["Uncertainty", "How far off a score could be. It gets smaller as votes come in."],
      ["Lower bound", "The lowest score that still fits the votes. Sorting by it keeps lucky newcomers down."],
      ["Sybil attack", "One person who looks like many, with many accounts or many addresses."],
    ],
    gave: "Being careful doesn't mean fewer mistakes on the first day. It chooses which ones you make. A good newcomer waits near the bottom, so that a lucky one can't sit at the top. If newcomers matter to you, give them a page of their own. And if nobody gains anything by being first, leave the checks out, because each one costs honest votes.",
    line: "I'd save each vote and update the two ratings it touches in one transaction. I'd sort by the rating minus its uncertainty, so one lucky vote can't lift a newcomer past entries that have proved themselves. The top 100 is worked out every few minutes and cached. No rating can spot a false vote, so I'd make each one cost something, and watch for anything that climbs much faster than usual.",
    sources: [
      ["Evan Miller: How Not To Sort By Average Rating", "https://www.evanmiller.org/how-not-to-sort-by-average-rating.html"],
      ["Elo rating system", "https://en.wikipedia.org/wiki/Elo_rating_system"],
      ["TrueSkill", "https://en.wikipedia.org/wiki/TrueSkill"],
      ["Sybil attack", "https://en.wikipedia.org/wiki/Sybil_attack"],
      ["Carrier-grade NAT, or how many people share one address", "https://en.wikipedia.org/wiki/Carrier-grade_NAT"],
    ],
  },

  code: {
    intro: "portfolio-rank shows two portfolios and asks which is better. These three pieces turn the votes into an order. The page that shows it is built again at most once every 5 minutes.",
    items: [
      {
        ref: "portfolio-rank:lib/tiers-db.mjs:198-224",
        q: "Two people vote for the same portfolio at the same moment. If nothing made the two votes take turns, one could vanish from the rating. Which line would read a rating that's already out of date?",
        right: [210],
        hint: "The new rating is worked out from the old one. Where does the old one come from?",
        why: [
          "Line 210 reads both ratings. Line 222 writes new ones that were worked out from them. If two votes read the same old rating, the second write covers the first, and one vote is gone from the rating. That's called a **lost update**.",
          "What stops it is `exec`, the vote's own open transaction. The vote and both ratings are saved together, or not at all. A comment where votes come in says the database runs these transactions one at a time. So the second vote reads what the first one wrote. In a database that runs them side by side, you'd lock both rows when you read them.",
        ],
        verdict: "well",
        gave: "Every vote waits for its turn, even when two votes have no portfolio in common.",
      },
      {
        ref: "portfolio-rank:lib/tiers.mjs:210-226",
        q: "A new portfolio wins its first 2 votes. Which line keeps them from moving its place?",
        right: [224],
        hint: "`placingRating` can end in two places. Which one ignores how the votes went?",
        why: [
          "Until a portfolio has 5 votes, line 224 places it by `seed`, the start it got from automatic checks of its page. Votes are counted from the first one. From the fifth on, line 225 lets them decide.",
          "Line 211 is the order from the simulation: the rating minus twice the uncertainty. Here that wasn't enough. Hardly any portfolio had votes yet, so they were all about equally unsure, and one win still moved one a long way. When 5,328 single wins were tried on the real list, 734 of them put a portfolio from outside the top 10 into it. With line 224, none did.",
        ],
        verdict: "well",
        gave: "A good new portfolio has to wait, because its first four votes don't move it on the main list. The page has to say so, or people would think their vote was lost.",
      },
      {
        ref: "portfolio-rank:lib/elo-core.mjs:23-34",
        q: "There's a second page, called Votes only, that's sorted by a plain Elo rating. One portfolio there has had 1 vote, and another has had 500. Which line works out how far the next win moves either of them?",
        right: [32],
        hint: "The winner gains it and the loser loses it. Where is that number made?",
        why: "The step depends on the two ratings and on `k`, which is 32 for an ordinary vote. How many votes a portfolio has had isn't in there. So a new one gets to its place slowly, and an old one never quite settles. Chess uses 40 for a newcomer and 10 for the best players.",
        verdict: "partly",
        gave: "It doesn't know how sure it is, so a lucky first win counts as much as the 500th. What it gets for that is a step anyone can check by hand, and a vote that can be taken back by the same amount.",
      },
    ],
    missing: "Ratings that are updated in batches. Here every vote changes both ratings on the spot, which is simple and right at this size. The next step shows the size where it stops being right.",
  },

  load: {
    q: "Say portfolio-rank gets 10,000 votes a day, on a paid database plan. Now that grows 100 times. Which part gives out first?",
    hint: "Every vote has to pass through two of these, one vote at a time. Which one holds each vote longer?",
    right: "turn",
    why: [
      "**Saving a vote** gives out at about 14 times. A vote is one transaction with about 12 trips to the database. At 5 ms a trip that's 60 ms. If votes are saved one at a time, as the code expects, there's room for 16 or 17 a second.",
      "Hardly any of that time is work. It's waiting for answers to travel back and forth. And two votes that have nothing to do with each other still stand in the same line.",
    ],
    next: [
      "Read what you need first and work out the new ratings. Then send the whole vote in one trip, and have the database refuse it if either rating has changed since. Each vote then holds up the others for 5 ms at most, so there's room for 200 a second or more.",
      "Or save only the vote, and update the ratings in one batch every second. The page people see is already a few minutes old.",
      "Let votes about different portfolios run side by side. Turso offers that as a beta. When two of them change the same row, one fails and has to try again. Today every vote adds 1 to the same count, so you'd have to take that out first.",
    ],
    model: {
      name: "portfolio-rank",
      calm: "Nothing is close to its limit yet.",
      base: { label: "Say people cast this many votes a day:", unit: "votes a day", value: 10000, min: 1000, max: 20000, step: 1000 },
      notes: "Assumes votes are saved one at a time, with 12 trips of 5 ms each. Adding 1 to the count is taken as 5 ms on its own, and working out two ratings as 1 ms. The busiest second is ten times the average. The plan's monthly limits are left out, because on a paid plan with extra use turned on, passing one costs money and stops nothing.",
      board: {
        cols: 4,
        rows: 2,
        small: { cols: 2, rows: 3 },
        nodes: {
          voters: { name: "Voters", at: [0, 0], small: [0, 0], outside: true },
          app: { name: "The app", sub: "checks each vote", at: [1, 0], small: [1, 0], state: "ok" },
          math: { name: "Rating math", at: [2, 1], small: [0, 1], fill: 0 },
          turn: { name: "Saving a vote", at: [2, 0], small: [1, 1], fill: 0 },
          count: { name: "Vote count", at: [3, 0], small: [1, 2], fill: 0 },
          top: { name: "Top 100 page", at: [3, 1], small: [0, 2], fill: 0 },
        },
        links: [
          { id: "vote", from: "voters", to: "app" },
          { id: "save", from: "app", to: "turn" },
          { id: "sum", from: "turn", to: "math", kind: "thin" },
          { id: "write", from: "turn", to: "count" },
          { id: "read", from: "turn", to: "top", kind: "thin", way: "step", shift: [46, 0], smallShift: [-36, 0] },
        ],
      },
      flow: [
        { link: "vote" },
        { link: "save", next: [2, 3] },
        { link: "sum", next: [] },
        { link: "write", next: [] },
      ],
      parts: {
        turn: {
          name: "Saving a vote",
          what: "12 trips to the database",
          use: (perDay) => ((perDay * 10) / 86400) * 12 * 0.005,
          sub: (perDay, u) => `${SD.num(Math.min(1, u) * 16.7, 1)} of 16.7 a second`,
          broke: "Votes come in faster than they can be saved one at a time. The line gets longer, and people see the button hang.",
          fix: "Send the whole vote in one trip",
        },
        count: {
          name: "Vote count",
          what: "adds 1 per vote",
          use: (perDay) => ((perDay * 10) / 86400) * 0.005,
          sub: (perDay, u) => `${SD.num(Math.min(1, u) * 200, 1)} of 200 a second`,
          no: "Every vote does change this one row, so it's a fair suspect. But at 5 ms a write there's room for 200 a second, and at 100 times the busiest second brings about 116. Another part gives out long before that.",
          broke: "Every vote has to change this one row. So votes wait for each other here, however fast the rest is.",
          fix: "Add the votes up once a minute",
        },
        math: {
          name: "Rating math",
          what: "two new ratings a vote",
          use: (perDay) => ((perDay * 10) / 86400) * 0.001,
          sub: (perDay, u) => `${SD.num(Math.min(1, u) * 1000)} of 1,000 a second`,
          no: "It's a few sums on two rows. Say 1 ms: even at 100 times that's about a tenth of one processor.",
          broke: "One processor can't work out more than 1,000 votes a second at 1 ms each.",
          fix: "Run more copies of the app",
        },
        top: {
          name: "Top 100 page",
          what: "sorted by rating",
          use: () => 0.001,
          sub: () => "once every 5 minutes",
          no: "It's built at most once every 5 minutes, from an index that keeps the ratings in order. More votes don't make it run more often.",
          broke: "Building it would have to take longer than 5 minutes.",
          fix: "Build it less often",
        },
      },
    },
  },

  recall: [
    {
      q: "A shop sorts its products by average stars. What will you find at the top?",
      choices: [
        { text: "Products with one or two reviews, all 5 stars", right: true },
        { text: "The products that most people love", hint: "How easy is it to keep a perfect average over 200 reviews? And over 1?" },
        { text: "The best sellers, because they have the most reviews", hint: "More reviews make an average steadier. Do they make it perfect?" },
      ],
      why: "A perfect average is easy with one review and close to impossible with 200. Sort by the lowest average that still fits the reviews, and the product with 200 good ones comes first.",
    },
    {
      q: "People vote on your site, and it turns the votes into ratings. It also keeps how sure it is of each one. Overnight, an entry you've never heard of climbs to first place, and the site is very sure about it. What does that tell you?",
      choices: [
        { text: "It got a lot of votes, and you don't know from whom", right: true },
        { text: "The votes are honest, or the site wouldn't be so sure", hint: "What makes it surer? Does the rating ever see who voted?" },
        { text: "It's better than everything below it", hint: "That's true if the votes are honest. Can the rating tell?" },
        { text: "The rating is broken, because nothing should move that fast", hint: "It may have done exactly what it should with the votes it was given." },
      ],
      why: "A rating gets surer with more votes, true or false. So look at the votes: when they came, from which accounts and addresses, and how old those accounts are.",
    },
    {
      q: "You allow ten votes a day from each internet address. Who's most likely to write in and complain?",
      choices: [
        { text: "People who work in the same office", right: true },
        { text: "People who vote every single day, from their own homes", hint: "Ten a day is plenty for one person. Who has to share those ten?" },
        { text: "The person whose script you stopped", hint: "They'd sooner look for more addresses. Which honest people share one?" },
      ],
      why: "An office, a school or a phone network can put many people behind one address. The limit sees them as one person.",
    },
    {
      q: "Your site ranks things by people's votes. Now you find out that a script cast 300 of last week's votes. What must you have kept to put the ranking right?",
      choices: [
        { text: "Every vote, with when it came and who sent it", right: true },
        { text: "A copy of the ratings from before last week", hint: "What happens to the honest votes that came in after that?" },
        { text: "How many votes each entry has won and lost", hint: "Which of those wins were false?" },
      ],
      why: "Each vote moved two ratings, and later votes started from those. So take the false ones out, and work the ratings out again from the votes that are left.",
    },
    {
      q: "Votes come in all day, and 10,000 people a day read your top 100. When do you work out the order?",
      choices: [
        { text: "Every few minutes, once for everybody", right: true },
        { text: "Each time someone votes, so it's never out of date", hint: "How many of those orders does anybody read?" },
        { text: "Each time someone opens the page", hint: "10,000 people would get nearly the same answer. How often would you work it out?" },
      ],
      why: "Nobody can tell a top 100 that's 5 minutes old from a new one. Worked out by the clock, it costs the same however many people vote or read. The price is that a new vote takes a few minutes to show.",
    },
  ],

  exercise: {
    kind: "calc",
    q: "Say your list has 2,000 portfolios and gets 400 votes a day. Each vote compares two portfolios. You don't want to show a place until a portfolio has had 10 votes. If the votes are spread evenly, how many days until the whole list has places?",
    unit: "days",
    answer: 25,
    low: 23,
    high: 27,
    hint: "How many portfolios does one vote tell you about?",
    steps: [
      "2,000 portfolios need 10 votes each. That's 20,000.",
      "Each vote counts for two portfolios, so 10,000 votes are enough.",
      "10,000 votes at 400 a day is 25 days.",
    ],
    point: "It's nearly a month, and the servers have had almost nothing to do. Votes are what's scarce. So show people the pairs you know least about, think twice before you turn honest votes away, and start each entry from something you can measure, as portfolio-rank does.",
  },

  say: {
    question: "You're showing the top 100 of something people vote on. How do you compute it, and how do you keep it honest?",
    push: "Someone writes a script that votes for one entry all night. What happens to your list, and how do you find out?",
    points: [
      "Sorting by average or win rate puts things with very few votes at the top.",
      "The score keeps how sure it is, and the list sorts by the low end.",
      "A vote and the two ratings it changes are saved in one transaction, and two votes for the same entry take turns, so neither is lost.",
      "The top 100 is worked out on a clock, such as every 5 minutes, and cached.",
      "No score can spot a false vote, so each one has to cost something, such as an account.",
      "What that gives up: every check turns honest people away too, such as an office that shares one address.",
      "How you'd notice, with a number, such as an alert when one entry gets ten times its usual votes in an hour. Then take those votes out and count again.",
    ],
    model: [
      "I wouldn't sort by win rate, because something with one vote would be first. I'd show people two entries at a time and ask which is better. For each entry I'd keep two numbers: how good it looks, and how unsure I am. The list sorts by the first minus twice the second, so a newcomer starts low and earns its place.",
      "Each vote is saved for good, in the same transaction as the two ratings it changes. Two votes for the same entry take turns, so neither gets lost. The top 100 is worked out every 5 minutes and cached. Nobody can tell that it's 5 minutes old, and then readers cost me almost nothing.",
      "A script is a different problem, because the rating believes every vote. So I'd ask people to sign in, and count one vote for each pair from each account. That costs me honest voters, maybe more than half, so I'd only do it if being first is worth something.",
      "I'd alert when an entry gets ten times its usual votes in an hour, or when most of its votes come from accounts made that day. Then I'd take those votes out and work the ratings out again, which I can do because I kept them all.",
    ],
  },
};
