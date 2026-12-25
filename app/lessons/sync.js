SD.lessons.sync = {
  title: "Syncing",
  ask: "Two copies changed while apart. Which one is right?",
  from: "From portfolio-rank.",
  minutes: 40,

  guess: {
    scene: "A calendar entry says choir at 2 pm, in the hall. Your phone loses its signal, and you move the entry to 3 pm on it. On your laptop, you change the room to the attic. Then the phone is back, and the two devices sync. The rule is that the newest copy wins.",
    q: "What happens to your two edits?",
    hint: "The rule picks one of two copies. What does the newer copy say about the time, and about the room?",
    choices: [
      { text: "Both are kept: 3 pm, in the attic", hint: "That's what you'd want. But the rule picks one copy. Does either copy say both things?" },
      { text: "You're asked which one to keep", hint: "The rule already has an answer. Why would it ask?" },
      { text: "One is gone, and nobody tells you", right: true },
      { text: "Both are dropped, and it's 2 pm in the hall again", hint: "The newest copy wins. Is the old entry the newest?" },
    ],
    why: "Whichever copy changed last replaces the whole of the other. If that's the laptop's, both devices now say 2 pm, in the attic. Your 3 pm is gone, and the sync thinks that all went well.",
  },

  sim: {
    intro: "The same calendar entry is on your phone and on your laptop. Take one of them offline, change both, and bring it back.",
    goals: [
      ["lost", "Change the time on one device and the room on the other while they're apart. Lose one of those edits."],
      ["both", "Make the same two edits again, and keep both."],
      ["back", "Delete the entry on one device, and have it come back. Then make a delete stick."],
      ["clash", "Make two edits that the sync can't settle without you. Then settle them."],
    ],
    build: (reach) =>
      SD.rig(
        {
          label: "One calendar entry on a phone and on a laptop, and what the sync between them remembers",
          readouts: [
            ["kept", "Edits kept"],
            ["lost", "Edits lost, nobody told"],
            ["asked", "Times it asked you"],
          ],
        },
        (rig) => {
          const { h } = SD;
          const FIELDS = ["what", "when", "where"];
          const WORD = { what: "name", when: "time", where: "room" };
          const CHOICES = { what: ["Choir", "Band", "Drama", "Quiz"], when: ["2 pm", "3 pm", "4 pm", "5 pm", "1 pm"], where: ["Hall", "Attic", "Cellar", "Garden"] };
          const TURN = { phone: 1, laptop: -1 }; // they go through the choices in opposite ways, so one press on each is two different edits
          const FIRST = { what: "Choir", when: "2 pm", where: "Hall" };
          const other = { phone: "laptop", laptop: "phone" };

          let side; //    what each device has: { copy, at }. No copy means there's nothing there
          let agreed; //  the last copy that both of them had
          let clock; //   minutes since nine, for the last change
          let seen; //    what the sync worked out about each line: phone, laptop or both changed it
          let found; //   what it worked out about the whole entry
          let crossed; // the lines that are about to be lost
          let clash; //   a question that waits for the learner
          let flow; //    which way each cable carries something
          let apart; //   one of them has been offline since they last agreed
          let came; //    a deleted entry has come back
          let half; //    both of them added the entry, and they haven't agreed on all of it yet
          let tally;

          const time = (m) => `${9 + Math.floor(m / 60)}:${String(m % 60).padStart(2, "0")}`;
          const same = (a, b) => a === b || (!!a && !!b && FIELDS.every((f) => a[f] === b[f]));
          /** The lines a device has changed since they last agreed. In a new entry, that's all of them. */
          const edits = (id) => (side[id].copy ? FIELDS.filter((f) => side[id].copy[f] !== agreed?.[f]) : []);
          const and = (list) => list.join(", ").replace(/, ([^,]*)$/, " and $1");
          const low = (word) => word.toLowerCase();

          /* ----- rule one: the newest copy wins -----
             A gap has no time on it, unless the delete left a marker. */
          async function newest(t) {
            const gap = !side.phone.copy ? "phone" : !side.laptop.copy ? "laptop" : "";
            const blind = gap && memory.value === "nothing";
            const win = blind ? other[gap] : side.phone.at > side.laptop.at ? "phone" : "laptop";
            const lose = other[win];
            const had = side[lose].copy;
            const dropped = edits(lose).filter((f) => side[win].copy?.[f] !== had[f]);
            const undone = !had && !!agreed;
            const added = !agreed;
            const theirs = edits(win);
            const made = added || !side[win].copy ? 1 : theirs.length;
            found = blind ? `There's an entry on the ${win} and nothing on the ${gap}.` : `The ${win} is newer: ${time(side[win].at)}.`;
            crossed = dropped.map((f) => `${lose} ${f}`);
            flow = { [win]: 1, [lose]: -1 };
            draw();
            await t.wait(dropped.length ? 1.8 : 0.9);

            side[lose] = { ...side[win] };
            agreed = side[win].copy;
            tally.kept += made;
            tally.lost += dropped.length + (undone ? 1 : 0);
            done([lose]);

            if (undone) {
              came = true;
              if (blind) rig.say(`**It's back.** The sync saw an entry on the ${win} and nothing on the ${lose}. That looks just like a new entry, so it copied it over. What would it have to remember?`);
              else rig.say(`**It's back.** The ${win} changed it after the ${lose} deleted it, and the newest wins. Nobody was told.`);
            } else if (!agreed) {
              const also = dropped.length ? ` The ${lose}'s ${dropped.length > 1 ? "edits" : "edit"} went with it.` : "";
              rig.say(`**It's gone from both.** The delete left a marker with a time on it, and the ${lose} has nothing newer.${also}`);
              if (came) reach("back");
            } else if (dropped.length) {
              const loss = `**${and(dropped.map((f) => had[f]))} ${dropped.length > 1 ? "are" : "is"} gone, and nobody was told.**`;
              const newer = `The ${win}'s copy was newer, so it replaced the whole of the ${lose}'s. What would the sync have to remember`;
              if (added) rig.say(`${loss} Each of them had added an entry, and the newest one won.`);
              else if (dropped.every((f) => theirs.includes(f))) rig.say(`${loss} Both devices changed ${and(dropped.map((f) => "the " + WORD[f]))}, and the newest copy won. What if they had changed different lines?`);
              else if (!theirs.length) rig.say(`${loss} ${newer} to keep ${dropped.length > 1 ? "them" : "it"}?`);
              else {
                rig.say(`${loss} ${newer} to keep both?`);
                reach("lost");
              }
            } else if (added) rig.say(blind ? `It's new on the ${win}, so it was copied to the ${lose}. That's right this time.` : `It's newer than the marker, so it was copied to the ${lose}.`);
            else plain(win);
          }

          /* ----- rule two: compare each side with the last copy they agreed on ----- */
          async function compare(t) {
            const at = Math.max(side.phone.at, side.laptop.at);
            const { asked } = tally;
            const gap = !side.phone.copy ? "phone" : !side.laptop.copy ? "laptop" : "";
            if (gap) {
              const has = other[gap];
              const added = !agreed;
              found = added ? "It wasn't there the last time they agreed. So it's new." : `Both had it the last time they agreed. So the ${gap} deleted it.`;
              flow = { [added ? has : gap]: 1, [added ? gap : has]: -1 };
              draw();
              await t.wait(1.1);
              let pick = added ? has : gap;
              if (!added && edits(has).length) pick = await choose("", `**The ${gap} deleted it, and the ${has} changed it.** The sync can see that, and it can't know which you meant. **Pick one.**`);
              agreed = side[pick].copy;
              side = { phone: { copy: agreed, at }, laptop: { copy: agreed, at } };
              tally.kept++;
              done([gap, has]);
              if (tally.asked > asked) settled(agreed ? "It stays" : "It's gone");
              else if (added) rig.say(`It's new on the ${has}, so it was copied to the ${gap}.`);
              else rig.say(`**It's gone from both.** The last agreed copy shows that both had it. So nothing on the ${gap} means that it was deleted there.`);
              if (came && !agreed) reach("back");
              return;
            }
            const first = !agreed; // both added it while they were apart
            half = first;
            for (const f of FIELDS) {
              const [p, l] = [side.phone.copy[f], side.laptop.copy[f]];
              if (p !== l) {
                const by = p === agreed?.[f] ? "laptop" : l === agreed?.[f] ? "phone" : "both";
                seen[f] = by;
                flow = by === "both" ? { phone: 1, laptop: 1 } : { [by]: 1, [other[by]]: -1 };
                draw();
                await t.wait(1.1);
                const why = first ? `**Both of them added it, each with its own ${WORD[f]}.** There's no earlier copy to compare with.` : `**Both changed the ${WORD[f]}.** The sync can see that, and it can't know which one is right.`;
                const pick = by === "both" ? await choose(f, `${why} **Press the one to keep.**`) : by;
                side[other[pick]].copy = { ...side[other[pick]].copy, [f]: side[pick].copy[f] };
                tally.kept++;
                agreed = { ...agreed, [f]: side[pick].copy[f] };
                draw();
                shine(other[pick], f);
              } else {
                if (!first && p !== agreed?.[f]) tally.kept++; // both made the same edit
                agreed = { ...agreed, [f]: p };
              }
            }
            half = false;
            if (first) tally.kept++;
            side.phone.at = side.laptop.at = at;
            const by = (id) => FIELDS.filter((f) => seen[f] === id);
            done([]);
            if (tally.asked > asked) settled(`${and(FIELDS.filter((f) => seen[f] === "both").map((f) => agreed[f]))} on both`);
            else if (by("phone").length && by("laptop").length) {
              const words = (id) => and(by(id).map((f) => WORD[f]));
              const count = by("phone").length + by("laptop").length;
              // Two lines that came from different sides, so nobody has seen them together.
              const mixed = (f, g) => seen[f] && seen[g] && seen[f] !== seen[g];
              const pair = mixed("when", "where")
                ? `${agreed.when} in the ${low(agreed.where)}. Is it free then?`
                : mixed("what", "when")
                  ? `${agreed.what} at ${agreed.when}. Can everyone come then?`
                  : `${agreed.what} in the ${low(agreed.where)}. Is there room for that?`;
              rig.say(`**${count > 2 ? "All three" : "Both"} edits made it.** Only the phone had changed the ${words("phone")}, and only the laptop had changed the ${words("laptop")}. But nobody ever picked ${pair}`);
              reach("both");
            } else plain(by("phone").length ? "phone" : "laptop");
          }
          /** Waits until the learner picks a side. */
          const choose = (f, words) =>
            new Promise((ok) => {
              clash = { f, ok };
              flow = {};
              draw();
              rig.say(words);
            }).then((id) => {
              clash = null;
              tally.asked++;
              return id;
            });
          function settled(result) {
            rig.say(`**${result}, because you said so.** A rule could have picked for you. Then one of the edits would be gone again, with nobody told.`);
            reach("clash");
          }
          function plain(id) {
            if (apart) rig.say(`Only the ${id} had changed, so nothing could get lost. **Change something on each of them while they're apart.**`);
            else rig.say(`They're both online, so the ${other[id]} has it a moment later. **Take one of them offline, and change something on each.**`);
          }

          /* ----- the two devices meet ----- */
          const together = () => cards.phone.online.on && cards.laptop.online.on;
          function meet() {
            halt();
            draw();
            rig.story(async (t) => {
              if (same(side.phone.copy, side.laptop.copy)) {
                agreed = side.phone.copy;
                draw();
                rig.say("Nothing is different, so there's nothing to sync. **Take one of them offline, and change something on each.**");
                apart = false;
                return;
              }
              flow = { phone: 1, laptop: 1 };
              rig.say("They're syncing.");
              await t.wait(0.7);
              await (memory.value === "agreed" ? compare(t) : newest(t));
              apart = false;
            });
          }
          function done(ids) {
            flow = {};
            crossed = [];
            draw();
            for (const id of ids) for (const f of FIELDS) shine(id, f);
          }
          /** Stops whatever was going on. No line is left half done, because it changes on both sides in one go. */
          function halt() {
            rig.stop();
            if (half) agreed = null;
            half = false;
            clash = null;
            crossed = [];
            flow = {};
            seen = {};
            found = "";
          }

          /* ----- what the learner does ----- */
          function change(id, copy) {
            halt();
            clock += 3;
            side[id] = { copy, at: clock };
            if (together()) return meet();
            draw();
            const far = other[id];
            const touched = (x) => edits(x).length || !side[x].copy !== !agreed;
            if (!copy && !side[far].copy) rig.say("Now it's gone from both, and neither of them knows about the other. **Bring them back together.**");
            else if (!copy) rig.say(`It's gone from the ${id}, and the ${far} doesn't know. **Bring them back together.**`);
            else if (!touched(id)) rig.say("That's how it was the last time they agreed. **Change something on each of them.**");
            else if (touched(far)) rig.say("Each of them has something that the other hasn't seen. **Bring them back together.**");
            else rig.say(`Only the ${id} has that. The ${far} can't know yet. **Now change something on the ${far} too.**`);
          }
          function pressed(id, f) {
            if (clash) return clash.f === f && clash.ok(id);
            const list = CHOICES[f];
            change(id, { ...side[id].copy, [f]: list[(list.indexOf(side[id].copy[f]) + TURN[id] + list.length) % list.length] });
          }
          const gone = (id) => (clash ? clash.ok(id) : change(id, null));
          const again = (id) => (clash ? clash.ok(id) : change(id, { ...FIRST }));
          function switched(id) {
            if (together()) return meet();
            halt();
            apart = true;
            draw();
            if (cards[id].online.on) rig.say(`The ${other[id]} is still offline, so there's nothing to sync with yet.`);
            else rig.say(`The ${id} and the ${other[id]} can't reach each other now. **Change something on each of them.**`);
          }

          /* ----- the picture ----- */
          const css = `
            .sync { container-type: inline-size; }
            .sync p { margin: 0; }
            .sync .pair { display: grid; column-gap: 10px; margin-top: 8px; grid-template: "phone laptop" auto "c1 c2" 24px "mid mid" auto / minmax(0, 1fr) minmax(0, 1fr); }
            .sync .screen { background: var(--plate); color: var(--plate-ink); border-radius: 6px; padding: 8px; display: flex; flex-direction: column; gap: 4px; }
            .sync .device .screen { height: 232px; }
            .sync .screen p { font: 500 14.5px/1.35 var(--body); color: var(--plate-soft); }
            .sync .screen button { width: 100%; min-height: 46px; padding: 8px 10px; justify-content: space-between; gap: 6px; border-color: transparent; background: color-mix(in srgb, var(--plate-ink) 11%, var(--plate)); color: var(--plate-ink); }
            .sync .screen button:hover:enabled { background: color-mix(in srgb, var(--plate-ink) 21%, var(--plate)); }
            .sync .screen button:focus-visible { outline-color: var(--plate-ink); outline-offset: -4px; }
            .sync .screen button span { font: 500 14.5px/1 var(--body); color: var(--plate-soft); }
            .sync .screen button.new b { color: var(--lamp); }
            .sync .screen button.new { box-shadow: inset 5px 0 0 var(--lamp); padding-left: 14px; }
            .sync .screen button.gone { box-shadow: inset 5px 0 0 #ff8d7c; padding-left: 14px; }
            .sync .screen button.gone b { color: #ff8d7c; text-decoration: line-through; text-decoration-thickness: 2px; }
            .sync .screen button.pick { border-color: var(--amber); }
            .sync .screen button.pick span { color: #ffc65c; font-weight: 700; }
            .sync .screen button.act { margin-top: auto; justify-content: center; background: none; text-decoration: underline; text-underline-offset: 4px; font-weight: 500; }
            .sync .screen button.act.pick { text-decoration: none; font-weight: 600; }
            .sync .none { margin: auto 4px; text-align: center; }
            .sync .mid { grid-area: mid; padding: 10px 12px 11px; }
            .sync .mid h4 { font: 500 14.5px/1.3 var(--body); color: var(--plate-soft); margin: 0 0 3px; }
            .sync .mid h4 b { display: block; font: 600 17px/1.25 var(--display); color: var(--plate-ink); }
            .sync .was { display: flex; align-items: center; justify-content: space-between; gap: 6px; min-height: 30px; font: 600 17px/1.15 var(--display); }
            .sync .was span { font: 500 14.5px/1.2 var(--body); color: var(--plate-soft); }
            .sync .was.new span { color: var(--lamp); }
            .sync .was.both span { color: #ffc65c; }
            .sync .screen p.found { color: var(--plate-ink); font-weight: 600; }
            .sync .cable { position: relative; justify-self: center; width: 10px; height: 24px; background: var(--flow); }
            .sync .cable.cut { background: linear-gradient(to bottom, var(--flow) 26%, transparent 0 74%, var(--flow) 0); }
            .sync .cable i { position: absolute; left: -3px; top: calc(var(--at) * 100% - 8px); width: 16px; height: 16px; border-radius: 50%; background: #fff; border: 2px solid #0f211a; }
            @container (min-width: 760px) {
              .sync .pair { column-gap: 0; grid-template: "phone c1 mid c2 laptop" auto / minmax(0, 1fr) 34px minmax(0, 1.1fr) 34px minmax(0, 1fr); }
              .sync .device .screen { height: 236px; }
              .sync .mid { padding: 13px 15px; gap: 6px; }
              .sync .mid h4 { min-height: 54px; }
              .sync .was { min-height: 44px; }
              .sync .cable { align-self: center; justify-self: stretch; width: auto; height: 10px; }
              .sync .cable.cut { background: linear-gradient(to right, var(--flow) 26%, transparent 0 74%, var(--flow) 0); }
              .sync .cable i { top: -3px; left: calc(var(--at) * 100% - 8px); }
              .sync .c2 i { left: calc((1 - var(--at)) * 100% - 8px); }
            }`;
          function device(id, name) {
            const online = SD.toggle({ label: `${name} online`, on: true, onchange: () => switched(id) });
            const rows = {};
            for (const f of FIELDS) {
              const [value, does] = [h("b"), h("span")];
              rows[f] = { value, does, el: h("button", { type: "button", onclick: () => pressed(id, f) }, value, does) };
            }
            const note = h("p");
            const none = h("p.none");
            const drop = h("button.act", { type: "button", onclick: () => gone(id) });
            const add = h("button.act", { type: "button", onclick: () => again(id) });
            const el = h("div.device", { style: { gridArea: id } }, online.el, h("div.screen", null, note, FIELDS.map((f) => rows[f].el), none, drop, add));
            return { id, name, online, rows, note, none, drop, add, el };
          }
          const cards = { phone: device("phone", "Phone"), laptop: device("laptop", "Laptop") };
          const cable = (area) => {
            const dot = h("i", { hidden: true });
            return { dot, el: h(`div.cable.${area}`, { style: { gridArea: area }, "aria-hidden": "true" }, dot) };
          };
          const cables = { phone: cable("c1"), laptop: cable("c2") };
          const title = h("b");
          const rule = h("p");
          const told = h("p.found");
          const was = Object.fromEntries(FIELDS.map((f) => [f, h("div.was")]));
          rig.el.prepend(
            h(
              "div.sync",
              null,
              h("style", null, css),
              h("p.small", null, "Yellow is what changed since they last agreed. You can see that. The sync only has what it remembers."),
              h("div.pair", null, cards.phone.el, cables.phone.el, h("div.screen.mid", null, h("h4", null, "The sync remembers", title), FIELDS.map((f) => was[f]), rule, told), cables.laptop.el, cards.laptop.el),
            ),
          );
          const MEMORY = {
            nothing: ["nothing", "It sees two copies, and when each one last changed. The newest copy wins."],
            deletes: ["what was deleted", "A delete leaves a marker with a time on it. The newest wins, whether it's a copy or a marker."],
            agreed: ["the last copy they agreed on", "It compares each side with this, one line at a time."],
          };
          const memory = rig.add(
            SD.segment({
              label: "What the sync remembers",
              value: "nothing",
              options: [["nothing", "Nothing"], ["deletes", "What was deleted"], ["agreed", "The last agreed copy"]],
              onchange: (v) => {
                if (together() && !same(side.phone.copy, side.laptop.copy)) return meet();
                halt();
                draw();
                if (v === "nothing") rig.say("Now it only has the two copies. The newest one wins.");
                else if (v === "deletes") rig.say("Now a delete leaves a marker behind. Everything else is still settled by the newest copy.");
                else rig.say("Now it keeps the last copy they agreed on, and compares each side with that. **Change something on each of them while they're apart.**");
              },
            }),
          );

          function draw() {
            for (const { id, name, online, rows, note, none, drop, add } of Object.values(cards)) {
              const { copy, at } = side[id];
              const mine = edits(id);
              for (const f of FIELDS) {
                const { el, value, does } = rows[f];
                el.hidden = !copy;
                if (!copy) continue;
                const pick = clash?.f === f;
                value.textContent = copy[f];
                does.textContent = pick ? "keep" : "edit";
                el.disabled = !!clash && !pick;
                el.className = pick ? "pick" : crossed.includes(`${id} ${f}`) ? "gone" : mine.includes(f) ? "new" : "";
                el.setAttribute("aria-label", `${name}, ${WORD[f]}: ${copy[f]}, ${pick ? "keep" : "edit"}`);
              }
              const pick = clash?.f === "";
              note.hidden = none.hidden = false;
              note.textContent = copy ? `Changed ${time(at)}` : "";
              none.hidden = !!copy;
              none.textContent = memory.value === "deletes" && !copy ? `Deleted at ${time(at)}. That's the marker.` : "Nothing here";
              // Only one of these two buttons shows. Someone who uses the keyboard stays on it when they trade places.
              const on = document.activeElement;
              drop.hidden = !copy;
              add.hidden = !!copy;
              if (on === drop && !copy) add.focus({ preventScroll: true });
              if (on === add && copy) drop.focus({ preventScroll: true });
              for (const [b, act, keep] of [[drop, "Delete", "Keep it"], [add, "Add it again", "Delete it"]]) {
                b.textContent = pick ? keep : act;
                b.setAttribute("aria-label", pick ? `${keep}, on the ${id}` : `${act} on the ${id}`);
                b.classList.toggle("pick", pick);
                b.disabled = !!clash && !pick;
              }
              cables[id].el.classList.toggle("cut", !online.on);
            }
            const [what, how] = MEMORY[memory.value];
            title.textContent = what;
            const list = memory.value === "agreed" && agreed;
            for (const f of FIELDS) {
              const by = seen[f];
              was[f].hidden = !list;
              was[f].className = `was${by === "both" ? " both" : by ? " new" : ""}`;
              if (list) was[f].replaceChildren(agreed[f] ?? "", by ? h("span", null, by !== "both" ? `the ${by} changed it` : half ? "each has its own" : "both changed it") : "");
            }
            rule.hidden = !!list && !!found;
            rule.textContent = memory.value === "agreed" && !agreed ? "There's no entry that they both have, so there's nothing to keep." : how;
            told.hidden = !found;
            told.textContent = found;
            rig.out.set("kept", String(tally.kept));
            rig.out.set("lost", String(tally.lost), tally.lost ? "bad" : "");
            rig.out.set("asked", String(tally.asked), tally.asked ? "warn" : "");
          }
          function shine(id, f) {
            if (!SD.reduced() && side[id].copy) cards[id].rows[f].el.animate([{ boxShadow: "inset 0 0 0 3px #fff" }, { boxShadow: "inset 0 0 0 3px transparent" }], 900);
          }

          function reset() {
            side = { phone: { copy: { ...FIRST }, at: 0 }, laptop: { copy: { ...FIRST }, at: 0 } };
            agreed = { ...FIRST };
            clock = 0;
            apart = came = half = false;
            tally = { kept: 0, lost: 0, asked: 0 };
            cards.phone.online.set(true, true);
            cards.laptop.online.set(true, true);
            memory.set("nothing", true);
            halt();
            draw();
            rig.say("Both devices show the same entry. **Take the phone offline, then change something on each of them.**");
          }
          reset();

          let beat = 0;
          return {
            tick(dt) {
              beat = (beat + dt / 0.55) % 1;
              for (const id of ["phone", "laptop"]) {
                const { dot } = cables[id];
                dot.hidden = !flow[id] || SD.reduced();
                dot.style.setProperty("--at", flow[id] > 0 ? beat : 1 - beat);
              }
            },
            reset,
          };
        },
      ),
  },

  why: {
    lead: "Two copies can only show you that they differ. To know who changed what, you have to remember how the entry looked the last time they agreed.",
    body: [
      "**Newest wins** replaces the whole of one copy with the other. You changed the time and the room, and one of the two was gone without a word. It trusts the clocks too, so a phone that runs 5 minutes fast wins when it shouldn't.",
      "With the **last agreed copy** you can compare each side with how it used to be. If only one side changed a line, that's the one to take. It's called a three-way merge. Git does it with two branches and the commit they both came from.",
      "A gap is harder. It could be something that was deleted here, or something that's new over there, and two copies can't tell you which. So a delete has to leave something behind: a **marker** with a time on it, or the last agreed copy.",
      "When both sides changed the same line, no memory helps. You can ask, or keep both versions, or let a rule pick and accept that an edit gets lost.",
      "This course syncs too. Each of your answers remembers when it changed. When your phone and your laptop differ, the course goes through them one by one, and the later change wins. If you start the whole course again, it leaves a marker with a time on it. Without that, an old copy on your phone would bring all your answers back.",
    ],
    draw: {
      caption: "Compare each side with the last copy they agreed on. Take what only one of them changed.",
      board: {
        cols: 3,
        rows: 2,
        small: { cols: 2, rows: 3, pitch: 134 },
        nodes: {
          last: { name: "Last agreed", sub: "2 pm, hall", at: [0, 0.5], small: [0.5, 0] },
          phone: { name: "Phone", sub: "3 pm, hall", at: [1, 0], small: [0, 1] },
          laptop: { name: "Laptop", sub: "2 pm, attic", at: [1, 1], small: [1, 1] },
          merged: { name: "Merged", sub: "3 pm, attic", at: [2, 0.5], small: [0.5, 2] },
        },
        links: [
          { from: "last", to: "phone", kind: "thin", way: "down", smallWay: "across" },
          { from: "last", to: "laptop", kind: "thin", way: "down", smallWay: "across" },
          { from: "phone", to: "merged", label: "its time", way: "across", smallWay: "down", shift: -1, smallShift: 1 },
          { from: "laptop", to: "merged", label: "its room", way: "across", smallWay: "down", shift: 1, smallShift: -1 },
        ],
      },
    },
    words: [
      ["Three-way merge", "Merging two copies by comparing each with the one they both came from."],
      ["Last write wins", "Keep the newest copy and drop the other. It's simple, and it loses edits silently."],
      ["Tombstone", "The marker that a deleted entry leaves behind, so that the other copies hear about it."],
      ["ETag", "A name for the version you read. Send it back in `If-Match`, and your write is refused with a 412 if someone changed the entry first."],
      ["CRDT", "Data that's built so that copies always merge without asking, and end up the same. Apple's Notes app uses them. The result can still be something nobody wanted."],
    ],
    gave: "You keep a second copy of everything, and a marker for everything that was deleted. Clear a marker before every device has seen it, and the entry can come back. A phone can be away for months, so you pick a limit, and a device that's away longer has to start over. Merging line by line also makes entries that nobody picked, such as 3 pm in the attic.",
    line: "I'd keep the last copy that both sides agreed on, and compare each side with it. Whatever only one side changed goes through by itself. A delete leaves a marker for 90 days, and a device that's been away longer starts over with a fresh copy. If both changed the same line, I'd keep both and ask.",
    sources: [
      ["Git's book on merging", "https://git-scm.com/book/en/v2/Git-Branching-Basic-Branching-and-Merging"],
      ["Google Calendar on syncing", "https://developers.google.com/workspace/calendar/api/guides/sync"],
      ["Cassandra on tombstones", "https://cassandra.apache.org/doc/latest/cassandra/managing/operating/compaction/tombstones.html"],
      ["MDN on If-Match", "https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/If-Match"],
      ["Wikipedia on CRDTs", "https://en.wikipedia.org/wiki/Conflict-free_replicated_data_type"],
    ],
  },

  code: {
    intro: [
      "Every night, two jobs in portfolio-rank change the same lists of sites, each on its own branch. Git compares line by line, and both jobs add sites at the end of the same files. So git saw a clash, and a pull request was stuck for three days, twice.",
      "Now this script compares site by site. `base` is the list that a job started from, `ours` is what the job made of it, and `main` is the list as it is now.",
    ],
    items: [
      {
        ref: "portfolio-rank:.github/scripts/data-branch.mjs:46-58",
        q: "Both jobs changed the same field of the same site. Which line decides whose value is kept?",
        right: [54],
        hint: "`was` is how the site looked before. Where is main compared with it, one field at a time?",
        why: [
          "Line 54 asks whether main changed the field. If it didn't, this job's value goes in. If it did, main's value stays. So a change on either side is kept, and that only works because `was` remembers how it looked.",
          "When both changed it, main wins, the other value is dropped, and nobody is told. At night there's nobody to ask, so a rule makes sense here. It could still write down what it dropped.",
        ],
        verdict: "partly",
        gave: "Now and then an edit, so that the job never has to stop and wait for a person.",
      },
      {
        ref: "portfolio-rank:.github/scripts/data-branch.mjs:65-83",
        q: "A site is in main's list and missing from this job's. Which line works out that the job removed it?",
        right: [71],
        hint: "It could also be a site that main has just added. Which list can tell the two apart?",
        why: [
          "Line 71 looks in the list from before. The site was in it, and this job doesn't have it now. So the job removed it, and it stays off.",
          "If the old list doesn't have it either, main has just added it, so it stays on. With only the two new lists, both cases are the same gap.",
        ],
        verdict: "well",
        gave: "It needs the list from before. Git keeps every old version, so here that costs nothing. Most apps have to keep their own.",
      },
      {
        ref: "portfolio-rank:.github/scripts/data-branch.mjs:144-155",
        q: "The push on line 153 is refused if a job pushed something newer in the meantime. Which line reads the version it compares with?",
        right: [148, 147],
        hint: "Part of `--force-with-lease` is the commit it expects to find there. Which line looked that up?",
        why: [
          "Line 148 reads which commit the branch is at, before the merge starts. The push names that commit, and git refuses if the branch has moved on. So this push never writes over a newer version.",
          "An API does the same with an **ETag**. You send back the version you read, and get a 412 if the entry has changed. comms-hub sends a version back too, when it adds an email address to one of your Google contacts.",
        ],
        verdict: "well",
        gave: "When the push is refused, the merge it just made is thrown away. The branch waits until the next run.",
      },
    ],
    missing: "Here it's two programs, and git remembers everything for them. None of these projects lets a person change something offline and merge it later. An app that does has to keep the last agreed copy itself, and decide when to clear its markers.",
  },

  load: {
    q: "Say you run a small service that keeps the work and home calendars of 10 people the same. Every 5 minutes it reads all their calendars in full and compares them. Then 100 times the people use it. What gives out first?",
    hint: "Take one person: 20 calls each time, at a fifth of a second a call, and 2 MB of copies. How many people fit in each box?",
    right: "round",
    why: [
      "**One round.** Each person takes 20 calls, and that's 4 seconds. At 75 people, a round takes all of its 5 minutes. With more, the next one is due before this one is done, and changes show up late.",
      "Nearly all of those calls find nothing new. Google Calendar can give you a **sync token** with its answer. Send it back the next time, and you get only what changed since, deleted entries included. That's 2 calls for each person, where it was 20.",
    ],
    next: [
      "Ask only for what changed. It helps two boxes at once. For 1,000 people a round takes 7 minutes, where it took over an hour. And the calls go from 5.8 million a day to 576,000.",
      "Work on several people at once. With 10 at a time, those 7 minutes are 40 seconds. It makes the round shorter, and saves no calls.",
      "Keep the full read for when it's needed. Google can refuse a token with a 410, and then you read everything again.",
      "Watch the calls next to the changes they find. 57,600 calls to find 100 changes is a lot of reading for nothing.",
    ],
    model: {
      name: "A sync that reads everything",
      calm: "Every round is done before the next one starts.",
      base: { label: "Say this many people use it:", unit: "people", grows: "the people", value: 10, min: 5, max: 50, step: 5 },
      notes: "Assumes 1,000 entries in each calendar, read 100 at a time, and two calendars for each person. A call takes a fifth of a second. One program does everyone in turn, and each person changes 10 entries a day. The last agreed copy of an entry takes 1 KB, in a 10 GB database. The million calls a day is made up, so look up the real limit of the calendar you use.",
      board: {
        cols: 3,
        rows: 2,
        small: { cols: 2, rows: 3 },
        nodes: {
          people: { name: "People", at: [0, 0], small: [0, 0], outside: true },
          round: { name: "One round", at: [1, 0], small: [0, 1], fill: 0 },
          calls: { name: "Calendar calls", at: [2, 0], small: [1, 1], fill: 0 },
          copies: { name: "Agreed copies", at: [1, 1], small: [0, 2], fill: 0 },
        },
        links: [
          { id: "join", from: "people", to: "round" },
          { id: "read", from: "round", to: "calls" },
          { id: "keep", from: "round", to: "copies", kind: "thin" },
        ],
      },
      flow: [
        { link: "join", next: [1, 2] },
        { link: "read", next: [] },
        { link: "keep", next: [] },
      ],
      parts: {
        round: {
          name: "One round",
          what: "has 5 minutes",
          use: (people) => (people * 4) / 300,
          sub: (people, u) => (u * 300 < 60 ? `${SD.num(u * 300)} s of 5 min` : `${SD.num(u * 5, u < 2 ? 1 : 0)} of 5 min`),
          broke: "A round now takes longer than the 5 minutes it has. Changes show up late, or two rounds run at once and both copy the same change.",
          fix: "Do many people at once",
        },
        calls: {
          name: "Calendar calls",
          what: "a million a day",
          use: (people) => (people * 20 * 288) / 1e6,
          sub: (people, u) => `${SD.big(u * 1e6)} a day`,
          no: "Each person is 20 calls a round, and there are 288 rounds a day. For 10 people that's 57,600 calls, so a million is still 17 times the people away.",
          broke: "The day's calls are used up. The calendar refuses the rest, and nothing syncs until tomorrow.",
          fix: "Ask only for what changed",
        },
        copies: {
          name: "Agreed copies",
          what: "10 GB",
          use: (people) => (people * 2000 * 1000) / 10e9,
          sub: (people, u) => (u < 0.1 ? `${SD.num(u * 10000)} MB of 10 GB` : `${SD.num(u * 10, 1)} of 10 GB`),
          no: "2,000 entries for each person, at 1 KB each, is 2 MB. At 100 times the people that's 2 GB, out of 10.",
          broke: "The database is full, so it can't note down what both sides agreed on.",
          fix: "Forget entries from years ago",
        },
      },
    },
  },

  recall: [
    {
      q: "A phone and a laptop both have a contact, and the two copies differ. What does the sync need, to know which side changed what?",
      choices: [
        { text: "The last copy that both of them had", right: true },
        { text: "The time each copy was last changed", hint: "That tells you which is newer. Does it tell you which lines changed?" },
        { text: "A faster connection between the two", hint: "They'd find out sooner that they differ. What would they do then?" },
        { text: "A rule for which device is in charge", hint: "Then what happens to an edit on the other one?" },
      ],
      why: "Two copies only show that they differ. Compared with the last copy they agreed on, each one shows its own edits, and most of those can be merged without asking.",
    },
    {
      q: "You delete a contact on your phone. An hour later your old tablet syncs, and the contact is back everywhere. What was missing?",
      choices: [
        { text: "Something that remembers the delete", right: true },
        { text: "A sync that runs more often", hint: "It would be back even sooner. Why does it come back at all?" },
        { text: "A rule that the newest copy wins", hint: "The tablet has a copy, and the phone has nothing. When was nothing last changed?" },
      ],
      why: "To the sync, a gap looks like something that isn't there yet. A marker with a time on it says that the contact was deleted, and when.",
    },
    {
      q: "While you're offline, you change a meeting's time and a colleague changes its room. The sync has the last copy you both had. What should it do?",
      choices: [
        { text: "Keep both edits", right: true },
        { text: "Keep the edit that came last, so that everyone sees the same", hint: "Everyone would see the same. But what happens to the other edit?" },
        { text: "Ask the two of you to pick one", hint: "Did you both change the same thing?" },
      ],
      why: "Each line was only changed by one of you, so there's nothing to choose. It's still worth a look, because nobody picked that time and that room together.",
    },
    {
      q: "Two people rewrote the same sentence while they were offline. Which way of merging loses nothing?",
      choices: [
        { text: "Keep both versions, and let someone choose", right: true },
        { text: "Take the version that was saved last", hint: "What happens to the other person's sentence?" },
        { text: "Compare both with the last agreed copy, and take the right one", hint: "The comparison shows that both changed it. Does it show which is right?" },
      ],
      why: "When both sides changed the same thing, no memory can say who's right. A rule can pick, but then one person's work disappears.",
    },
    {
      q: "When something is deleted, an app keeps a marker for 90 days, so that every device hears about it. A phone comes back after six months. What should it do with its old copy?",
      choices: [
        { text: "Drop it, and start from a fresh one", right: true },
        { text: "Merge it as usual", hint: "Some of what it has was deleted five months ago. Who can still tell it that?" },
        { text: "Send all of it, so that nothing gets lost", hint: "What would the other devices make of things they deleted long ago?" },
      ],
      why: "The markers it missed are gone. If it merged, everything that was deleted in the first three months would come back. Its own unsent edits should go out first.",
    },
  ],

  exercise: {
    kind: "decide",
    q: "You're building a shopping list that a family shares, and it works offline. Something that's checked off is deleted, and leaves a marker. How long do you keep those markers?",
    facts: [
      "All families together check off 10 million things a week. A marker takes 100 bytes.",
      "Most phones sync every day. In a year, 1 in 20 is away for more than 10 days, and 1 in 10,000 for more than 90.",
      "Fetching a fresh copy of a list takes a phone about a second.",
    ],
    options: [
      { text: "10 days, so that they stay small", reply: "That's 1.4 GB, where 90 days would be 13. But in a year 1 phone in 20 is away for longer, and it brings back things that the family has already bought. This only works if those phones start over." },
      { text: "90 days, and a phone that's been away longer starts over", reply: "It's 13 GB of markers, and 1 phone in 10,000 has to start over. That phone can't bring anything back, because it doesn't merge." },
      { text: "Forever, because a marker is tiny and nothing can ever come back", reply: "Nothing ever comes back. But that's 52 GB more every year, for things that were bought long ago." },
    ],
    best: 1,
    points: [
      "Named what goes wrong when a marker is cleared too soon: bought things come back.",
      "Picked a time from how long phones are really away, with a number.",
      "Said what happens to a phone that's away longer: it starts over, and doesn't merge.",
      "Made sure that the phone's own new edits are sent before its old copy goes.",
      "Counted the cost of the markers, such as 13 GB for 90 days.",
    ],
    model: [
      "I'd keep them for 90 days. A marker has to last longer than a phone stays away, or that phone brings back things that were bought weeks ago. With 10 days, that happens to 1 phone in 20.",
      "90 days of markers is 13 GB. That's cheap for a list that people can trust. Keeping them forever adds 52 GB every year, and helps almost nobody.",
      "10 days would be safe too, if every phone that's away longer starts over. It saves 11 GB. But then 1 phone in 20 has to start over in a year, where it was 1 in 10,000.",
      "1 phone in 10,000 is away even longer. It sends its own new items first. Then it drops its old copy and fetches a fresh one, which takes a second.",
      "I'd count how many phones start over each week. If that number grows, 90 days is too short.",
    ],
  },

  say: {
    question: "A notes app works offline on two devices. How do you bring them back together?",
    push: "Both of them changed the same sentence.",
    points: [
      "Says what each device keeps: its notes, the edits it hasn't sent, and the last copy that both agreed on.",
      "Compares each side with that copy, so that edits in different places merge by themselves.",
      "Says what goes wrong if the newest note wins: an edit is gone, and nobody is told.",
      "Keeps a marker for each deleted note, and says for how long, such as 90 days.",
      "Says what happens to a device that's been away longer than that: it starts over.",
      "Has an answer for the same sentence: keep both and ask, or merge the letters and accept an odd sentence.",
      "Says how you'd notice trouble, such as counting the clashes and the devices that start over.",
    ],
    model: [
      "Each device keeps its notes, the edits it hasn't sent, and the last copy that both sides agreed on. When it's back online, I compare each side with that copy. Whatever only one of them changed goes through by itself.",
      "I wouldn't let the newest note win. It's easy to build, and it can drop a whole evening of writing without telling anyone.",
      "If both changed the same sentence, nothing in the app can know which is right. I'd keep both versions in the note and let the person pick. A CRDT could merge the letters without asking. That's good for typing together, but after a week apart it can leave a sentence that nobody wrote.",
      "A deleted note leaves a marker for 90 days. A device that's been away longer sends its own edits, and then starts over with a fresh copy. I'd count clashes and fresh starts, because a jump in either means that something is wrong.",
    ],
  },
};
