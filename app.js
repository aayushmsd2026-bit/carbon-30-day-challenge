// Page shell: progress, diary (calendar + cards), reflection, footer.
(async function () {
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const load = (p) => fetch(p, { cache: "no-store" }).then((r) => r.json());
  const [cfg, entries, ref] = await Promise.all([
    load("data/config.json"), load("data/entries.json").catch(() => []), load("data/reflection.json").catch(() => null),
  ]);

  const DAY = 86400000;
  const iso = (d) => d.toISOString().slice(0, 10);
  const parse = (s) => new Date(s + "T00:00:00Z");
  const todayNPT = iso(new Date(Date.now() + (5 * 60 + 45) * 60000));
  const start = parse(cfg.start_date);
  const dayOf = (s) => Math.round((parse(s) - start) / DAY) + 1;
  const dateOf = (n) => iso(new Date(start.getTime() + (n - 1) * DAY));
  const todayN = dayOf(todayNPT);
  const byDate = Object.fromEntries(entries.map((e) => [e.date, e]));
  const fmtDate = (s) => parse(s).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });

  // Progress
  const logged = entries.length;
  requestAnimationFrame(() => { $("progFill").style.width = (logged / cfg.days) * 100 + "%"; });
  $("progText").textContent = todayN < 1 ? "Starts on 17 November."
    : todayN > cfg.days ? `Finished. ${logged} of ${cfg.days} days in the diary.`
    : `Day ${todayN} of ${cfg.days}. ${logged} day${logged === 1 ? "" : "s"} in the diary so far; a new entry is added every night at 9 pm.`;

  // Starting point
  $("fpImg").src = cfg.baseline.screenshot;
  $("fpShot").href = cfg.baseline.screenshot;
  $("changes").innerHTML = cfg.changes.map((c) => `<li><b>${esc(c.title)}</b><span class="muted">${esc(c.detail)}</span></li>`).join("");
  $("household").innerHTML = cfg.household.map((h) => `<li>${esc(h)}</li>`).join("");

  // Calendar
  const cal = $("cal");
  ["S", "M", "T", "W", "T", "F", "S"].forEach((d) => cal.insertAdjacentHTML("beforeend", `<div class="wd">${d}</div>`));
  for (let i = 0; i < start.getUTCDay(); i++) cal.insertAdjacentHTML("beforeend", `<div class="cell blank"></div>`);
  for (let n = 1; n <= cfg.days; n++) {
    const d = dateOf(n), e = byDate[d];
    const cls = ["cell", e ? "done" : "", e && e.meat ? "meat" : "", d === todayNPT ? "today" : ""].join(" ");
    const title = e ? `Day ${n}: ${e.meat ? e.meat_detail : "no meat"}${e.trip ? ", trip to " + e.trip : ""}` : `Day ${n}`;
    cal.insertAdjacentHTML("beforeend", `<div class="${cls}" data-date="${d}" title="${esc(title)}"><b>${n}</b>${fmtDate(d)}</div>`);
  }
  cal.addEventListener("click", (ev) => {
    const c = ev.target.closest(".cell.done");
    if (!c) return;
    setFilter("all");
    const card = document.getElementById("e-" + c.dataset.date);
    if (card) { card.open = true; card.scrollIntoView({ behavior: "smooth", block: "center" }); }
  });

  // Diary cards with filters
  const filters = {
    all: ["All days", () => true],
    meat: ["Meat days", (e) => e.meat],
    veg: ["No meat", (e) => !e.meat],
    friday: ["Fridays", (e) => e.weekday === "Friday"],
    trip: ["Trips", (e) => !!e.trip],
    sunday: ["Meter readings", (e) => e.weekday === "Sunday"],
  };
  $("chips").innerHTML = Object.entries(filters).map(([k, [label]]) => `<button type="button" data-f="${k}">${label}</button>`).join("");
  $("chips").addEventListener("click", (ev) => { const b = ev.target.closest("button"); if (b) setFilter(b.dataset.f); });

  function firstSentence(s) { const m = String(s).match(/^.*?[.!?](\s|$)/); return m ? m[0].trim() : s; }
  function card(e) {
    const tags = [
      e.weekday === "Friday" && !e.meat ? `<span class="tag g">Meat-free Friday</span>` : "",
      e.weekday === "Friday" && e.meat ? `<span class="tag r">Slip</span>` : "",
      e.meat && e.weekday !== "Friday" ? `<span class="tag r">${esc(e.meat_detail.replace(/^Yes\s*—\s*/i, ""))}</span>` : "",
      e.trip ? `<span class="tag">${esc(e.trip)}</span>` : "",
    ].join("");
    const row = (k, v) => (v === "" || v == null ? "" : `<dt>${k}</dt><dd>${esc(v)}</dd>`);
    const travel = e.travel_min ? `${e.commute} (${e.travel_min} min, ${e.km} km)` : e.commute;
    return `<details class="entry" id="e-${e.date}">
      <summary><span class="dn">${e.day}</span><span class="hl">${esc(firstSentence(e.note))}<small>${esc(e.weekday)}, ${fmtDate(e.date)}</small></span><span class="tags">${tags}</span></summary>
      <div class="body"><p class="note">${esc(e.note)}</p><dl>
        ${row("Ate", e.meals)}${row("Travel", travel)}${row("Gym", e.gym_min ? `${e.gym_type}, ${e.gym_min} min` : "Rest day")}
        ${row("Screens", e.screen_hours + " hours")}${row("Power", e.power.replace(/^- /gm, ""))}${row("Challenge", e.progress)}
      </dl></div></details>`;
  }
  function setFilter(k) {
    [...$("chips").children].forEach((b) => b.classList.toggle("on", b.dataset.f === k));
    const list = [...entries].reverse().filter(filters[k][1]);
    $("cards").innerHTML = list.length ? list.map(card).join("") : `<p class="empty">No days match yet.</p>`;
  }
  setFilter("all");

  // Reflection
  if (ref) {
    let finalSentence = "I re-run the calculator on Day 30 (16 December), so the final number isn’t in yet. I don’t expect it to move much, and the reasons turned out to be the most interesting part of the month.";
    if (cfg.final) {
      const d = cfg.final.total - cfg.baseline.total;
      finalSentence = `After 30 days my result was ${cfg.final.total} t. ` + (Math.abs(d) < 0.05
        ? "It didn’t move at all, and the reasons turned out to be the most interesting part of the month."
        : `That is ${d < 0 ? "down" : "up"} ${Math.abs(d).toFixed(1)} t.`);
    }
    const M = Model.measure(entries);
    const f = Model.food({ meatDays: 2, mutton: true, eggs: 2, riceMeals: M.riceMeals });
    const re = f.Rice + f.Eggs, meat = f.Mutton + f.Chicken;
    const foodLine = re > meat * 1.1 ? "Rice and my two eggs every morning came out higher than all my meat together."
      : re > meat * 0.9 ? "Rice and my two eggs every morning came out about as high as all my meat together."
      : "Meat was still my biggest food item, but rice and my two eggs every morning were close behind.";
    $("reflectionBody").innerHTML = ref.sections.map((s) => `<h3>${esc(s.h)}</h3>` +
      s.p.map((p) => `<p>${esc(p.replace("{final_sentence}", finalSentence).replace("{food_line}", foodLine))}</p>`).join("")).join("");
  }

  $("foot").innerHTML = `Simulated case study by ${esc(cfg.name)}. The diary is an emulation of the persona, not a real record. ` +
    `Data: WWF India Carbon Footprint Calculator; Poore &amp; Nemecek (2018) via Our World in Data.`;
})();
