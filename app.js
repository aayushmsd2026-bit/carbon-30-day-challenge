// Page shell: progress, diary (calendar + cards), reflection, footer.
// Always open at the top (browsers otherwise restore the old scroll position after the charts load).
if ("scrollRestoration" in history) history.scrollRestoration = "manual";
if (!location.hash) window.scrollTo(0, 0);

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

  // Overview: ring + totals (as the brief asks)
  const logged = entries.length;
  const shownDay = Math.min(Math.max(todayN, 0), cfg.days);
  $("ringDay").textContent = todayN < 1 ? "0" : shownDay;
  const C = 2 * Math.PI * 52, ring = $("ringFg");
  ring.style.strokeDasharray = C; ring.style.strokeDashoffset = C;
  requestAnimationFrame(() => setTimeout(() => { ring.style.strokeDashoffset = C * (1 - shownDay / cfg.days); }, 150));
  const tot = (f) => entries.reduce((s, e) => s + (Number(f(e)) || 0), 0);
  const totals = [
    [entries.filter((e) => e.gym_min > 0).length, "gym days"],
    [tot((e) => e.eggs), "eggs eaten"],
    [entries.filter((e) => e.meat).length, "meat days"],
    [Math.round(tot((e) => e.km)), "km travelled"],
    [entries.filter((e) => e.trip).length, entries.filter((e) => e.trip).length === 1 ? "trip" : "trips"],
    [tot((e) => e.plastic), "plastic bags refused"],
  ];
  $("totals").innerHTML = totals.map(([v, l]) => `<div><b data-to="${v}">0</b><span>${l}</span></div>`).join("");
  $("totals").querySelectorAll("b").forEach((b) => {
    const to = +b.dataset.to, t0 = performance.now();
    const step = (t) => { const p = Math.min(1, (t - t0) / 900); b.textContent = Math.round(to * (1 - Math.pow(1 - p, 3))).toLocaleString("en-US"); if (p < 1) requestAnimationFrame(step); };
    requestAnimationFrame(step);
  });
  $("ringNote").innerHTML = todayN > cfg.days ? `<b>Challenge complete</b><span>All ${cfg.days} days are in the diary.</span>`
    : `<b>${logged} day${logged === 1 ? "" : "s"} logged</b><span>A new entry arrives every night at 9 pm. Day 30 is 16 December.</span>`;
  $("dots").innerHTML = Array.from({ length: cfg.days }, (_, i) => {
    const d = dateOf(i + 1), e = byDate[d];
    const cls = e ? (e.meat ? "m" : "d") : d === todayNPT ? "t" : "";
    return `<i class="${cls}" style="animation-delay:${200 + i * 28}ms" title="Day ${i + 1}${e ? (e.meat ? ": meat day" : ": logged") : ""}"></i>`;
  }).join("");


  // One tooltip for every chart: hover on desktop, tap on phones.
  const tip = $("tip");
  const tipify = (root) => {
    root.querySelectorAll("title").forEach((t) => { const p = t.parentNode; if (p && p.setAttribute) { p.setAttribute("data-tip", t.textContent); t.remove(); } });
    root.querySelectorAll("main [title], #top [title]").forEach((n) => { n.setAttribute("data-tip", n.getAttribute("title")); n.removeAttribute("title"); });
  };
  new MutationObserver(() => tipify(document)).observe(document.querySelector("main"), { childList: true, subtree: true });
  let tipTimer;
  const showTip = (x, y, text) => {
    tip.textContent = text; tip.style.opacity = 1;
    const w = tip.offsetWidth, h = tip.offsetHeight;
    tip.style.left = Math.max(8, Math.min(x - w / 2, innerWidth - w - 8)) + "px";
    tip.style.top = (y - h - 14 < 8 ? y + 18 : y - h - 14) + "px";
  };
  document.addEventListener("mousemove", (ev) => {
    const t = ev.target.closest && ev.target.closest("[data-tip]");
    if (t) showTip(ev.clientX, ev.clientY, t.getAttribute("data-tip")); else tip.style.opacity = 0;
  });
  document.addEventListener("click", (ev) => {
    const t = ev.target.closest && ev.target.closest("[data-tip]");
    if (!t) return;
    showTip(ev.clientX, ev.clientY, t.getAttribute("data-tip"));
    clearTimeout(tipTimer); tipTimer = setTimeout(() => { tip.style.opacity = 0; }, 2500);
  });
  addEventListener("scroll", () => { tip.style.opacity = 0; }, { passive: true });

  // Scroll reveal + active menu link
  const io = new IntersectionObserver((es) => es.forEach((en) => { if (en.isIntersecting) { en.target.classList.add("in"); io.unobserve(en.target); } }), { threshold: 0.12 });
  document.querySelectorAll(".reveal").forEach((el) => io.observe(el));
  const links = [...document.querySelectorAll("#navLinks a")];
  const spy = new IntersectionObserver((es) => es.forEach((en) => {
    if (!en.isIntersecting) return;
    links.forEach((l) => l.classList.toggle("on", l.getAttribute("href") === "#" + en.target.id));
    const on = links.find((l) => l.classList.contains("on")), bar = $("navLinks");
    if (on && bar.scrollWidth > bar.clientWidth) bar.scrollTo({ left: on.offsetLeft - bar.clientWidth / 2 + on.clientWidth / 2, behavior: "smooth" });
  }), { rootMargin: "-45% 0px -50% 0px" });
  links.forEach((l) => { const s = document.querySelector(l.getAttribute("href")); if (s) spy.observe(s); });

  // Section numbers
  document.querySelectorAll("section .num").forEach((n, i) => { n.textContent = String(i + 1).padStart(2, "0"); });

  // Starting point
  $("fpImg").src = cfg.baseline.screenshot;
  $("fpShot").href = cfg.baseline.screenshot;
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
    bags: ["Bags refused", (e) => (e.plastic || 0) > 0],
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
      <summary><span class="dn">${e.day}</span><span class="hl">${esc(firstSentence(e.note))}<small>${esc(e.weekday)}, ${fmtDate(e.date)} ${tags}</small></span></summary>
      <div class="body"><p class="note">${esc(e.note)}</p><dl>
        ${row("Ate", e.meals)}${row("Travel", travel)}${row("Gym", e.gym_min ? `${e.gym_type}, ${e.gym_min} min` : "Rest day")}
        ${row("Screens", e.screen_hours + " hours")}${row("Power", e.power.replace(/^- /gm, ""))}${row("Plastic", e.plastic_note)}${row("Challenge", e.progress)}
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
    const fx = { meatDays: 2, mutton: true, eggs: 2, riceMeals: M.riceMeals };
    const L = Model.land(fx), Wt = Model.water(fx), sL = Model.sum(Object.values(L)), sW = Model.sum(Object.values(Wt));
    const landLine = `one plate of mutton a week takes ${Math.round((L.Mutton / sL) * 100)}% of the farmland behind my food, about ${(L.Mutton / 508.72).toFixed(1)} ropani a year, because sheep and goats need so much grazing and feed.`;
    const waterLine = `rice is ${Math.round((Wt.Rice / sW) * 100)}% of the fresh water behind my food, about ${Math.round(Wt.Rice / 1000)},000 litres a year, because paddy fields are flooded.`;
    $("toc").innerHTML = ref.sections.map((s, i) => `<a href="#r${i}">${esc(s.h)}</a>`).join("");
    $("reflectionBody").innerHTML = ref.sections.map((s, i) => `<h3 id="r${i}">${esc(s.h)}</h3>` +
      s.p.map((p) => `<p>${esc(p.replace("{final_sentence}", finalSentence).replace("{food_line}", foodLine).replace("{land_line}", landLine).replace("{water_line}", waterLine))}</p>`).join("")).join("");
  }

  $("foot").innerHTML = `${esc(cfg.name)} · EDSD 512, Kathmandu University. ` +
    `Data: WWF India Carbon Footprint Calculator; Poore &amp; Nemecek (2018) via Our World in Data.`;
})();
