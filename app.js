(async function () {
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const WD = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
  const MS_DAY = 86400000;

  const load = (p) => fetch(p, { cache: "no-store" }).then((r) => r.json());
  const [cfg, entries] = await Promise.all([load("data/config.json"), load("data/entries.json").catch(() => [])]);

  // Repo for the log form: owner.github.io/repo/ -> owner/repo (or cfg.repo).
  const repo = cfg.repo || (location.hostname.endsWith("github.io")
    ? location.hostname.split(".")[0] + "/" + location.pathname.split("/").filter(Boolean)[0]
    : "OWNER/REPO");

  const iso = (d) => d.toISOString().slice(0, 10);
  const parse = (s) => new Date(s + "T00:00:00Z");
  const todayNPT = iso(new Date(Date.now() + (5 * 60 + 45) * 60000));
  const start = parse(cfg.start_date);
  const dayOf = (s) => Math.round((parse(s) - start) / MS_DAY) + 1;
  const dateOf = (n) => iso(new Date(start.getTime() + (n - 1) * MS_DAY));
  const todayN = dayOf(todayNPT);
  const byDate = Object.fromEntries(entries.map((e) => [e.date, e]));

  // Same rules as scripts/common.py: suggestions only, confirmed by me in the form.
  function prefill(dateStr) {
    const wd = WD[parse(dateStr).getUTCDay()];
    const r = cfg.routine[wd];
    const c = cfg.commute[r.workday ? "workday" : "holiday"];
    const meatYes = r.meat.toLowerCase().startsWith("yes");
    const dinner = meatYes ? "rice with " + r.meat.split("—").pop().trim() + " curry" : "dal bhat with seasonal vegetables";
    const progress = wd === "Friday" ? "Meat-free Friday (was a meat day before the challenge). Power-off routine at home."
      : meatYes ? "Meat day (one of the 2 allowed). Power-off routine at home." : "No meat today. Power-off routine at home.";
    return {
      date: dateStr,
      meals: `Breakfast: ${cfg.breakfast}\nLunch: ${r.workday ? "office tiffin" : "home lunch"}\nDinner: ${dinner}`,
      meat: r.meat, eggs: "2", commute: c.text, travel_min: String(c.travel_min), km: String(c.km),
      gym_type: r.gym_type, gym_min: String(r.gym_min), screen_hours: String(r.screen_hours),
      power: cfg.power_default, progress,
    };
  }
  const formUrl = (dateStr) => {
    const p = new URLSearchParams({ template: "daily-log.yml", title: "Log: " + dateStr, ...prefill(dateStr) });
    return `https://github.com/${repo}/issues/new?${p.toString().replace(/\+/g, "%20")}`;
  };

  // Overview
  $("course").textContent = cfg.course;
  if (cfg.simulated) document.querySelector("footer").textContent = "Simulated case study: every entry is an emulation of the persona, not a real diary. Days 1–18 were written by hand; from Day 19 a script adds one entry each night at 9 PM Nepal time until Day 30.";
  $("title").textContent = cfg.title;
  $("who").textContent = cfg.name + " · " + cfg.persona.join(" · ");
  const shownDay = Math.min(Math.max(todayN, 0), cfg.days);
  $("dayNow").textContent = todayN < 1 ? "Starts soon" : todayN > cfg.days ? "Complete" : `Day ${shownDay}`;
  $("dayOf").textContent = `of ${cfg.days}`;
  $("logged").textContent = `${entries.length} day${entries.length === 1 ? "" : "s"} logged`;
  const C = 2 * Math.PI * 52;
  const fg = $("ringFg");
  fg.style.strokeDasharray = C;
  fg.style.strokeDashoffset = C;
  requestAnimationFrame(() => { fg.style.strokeDashoffset = C * (1 - entries.length / cfg.days); });

  const lt = $("logToday");
  if (todayN >= 1 && todayN <= cfg.days && !byDate[todayNPT]) lt.href = formUrl(todayNPT);
  else if (byDate[todayNPT]) { lt.textContent = "Today is logged ✓"; lt.className = "btn ghost"; lt.removeAttribute("href"); }
  else lt.className = "btn hidden";

  const sum = (f) => entries.reduce((a, e) => a + (Number(f(e)) || 0), 0);
  const stats = [
    ["Gym days", entries.filter((e) => e.gym_min > 0).length],
    ["Eggs eaten", sum((e) => e.eggs)],
    ["Meat days", entries.filter((e) => e.meat).length],
    ["Km travelled", Math.round(sum((e) => e.km))],
    ["Trips", entries.filter((e) => e.trip).length],
  ];
  $("stats").innerHTML = stats.map(([k, v]) => `<div class="stat"><div class="big">${v}</div><div class="muted small">${k}</div></div>`).join("");
  $("changes").innerHTML = cfg.changes.map((c) => `<li><b>${esc(c.title)}</b><span class="muted small">${esc(c.detail)}</span></li>`).join("");
  $("household").innerHTML = cfg.household.map((h) => `<li>${esc(h)}</li>`).join("");

  const b = cfg.baseline;
  $("fpStart").textContent = `${b.total} t`;
  $("fpEnd").textContent = cfg.final ? `${cfg.final.total} t` : "Day 30";
  const max = Math.max(...Object.values(b.breakdown), 0.1);
  $("fpBars").innerHTML = Object.entries(b.breakdown).map(([k, v]) =>
    `<div class="bar"><span>${esc(k)}</span><div class="track"><div class="fill" style="width:${(v / max) * 100}%"></div></div><span>${v.toFixed(1)}</span></div>`).join("");
  $("fpNote").textContent = `${b.unit}. ${b.measured}.`;
  $("fpImg").src = b.screenshot;
  $("fpShot").href = b.screenshot;

  // Calendar
  const cal = $("cal");
  ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].forEach((d) => cal.insertAdjacentHTML("beforeend", `<div class="wd">${d}</div>`));
  for (let i = 0; i < start.getUTCDay(); i++) cal.insertAdjacentHTML("beforeend", `<div class="cell blank"></div>`);
  for (let n = 1; n <= cfg.days; n++) {
    const d = dateOf(n);
    const label = `<b>${n}</b>${parse(d).getUTCDate()}/${parse(d).getUTCMonth() + 1}`;
    if (byDate[d]) cal.insertAdjacentHTML("beforeend", `<a class="cell done${d === todayNPT ? " today" : ""}" href="#e-${d}">${label}</a>`);
    else if (d === todayNPT) cal.insertAdjacentHTML("beforeend", `<a class="cell today" href="${formUrl(d)}" target="_blank" rel="noopener" title="Log today">${label}</a>`);
    else if (n < todayN) cal.insertAdjacentHTML("beforeend", `<a class="cell missed" href="${formUrl(d)}" target="_blank" rel="noopener" title="Log this day">${label}</a>`);
    else cal.insertAdjacentHTML("beforeend", `<div class="cell">${label}</div>`);
  }

  // Journal
  const cards = $("cards");
  const sorted = [...entries].sort((a, z) => z.date.localeCompare(a.date));
  if (!sorted.length) cards.innerHTML = `<p class="empty">No days logged yet. Use “Log today” or tap a grey day in the calendar.</p>`;
  sorted.forEach((e, i) => {
    const late = e.logged_on && e.logged_on > e.date;
    const tags = [
      e.meat ? `<span class="tag">Meat</span>` : `<span class="tag accent">No meat</span>`,
      e.gym_min ? `<span class="tag">Gym ${e.gym_min}m</span>` : "",
      e.trip ? `<span class="tag accent">Trip</span>` : "",
      e.simulated ? `<span class="tag">Simulated</span>` : late ? `<span class="tag">Logged later</span>` : "",
    ].join("");
    const row = (k, v) => (v === "" || v == null ? "" : `<dt>${k}</dt><dd>${esc(v)}</dd>`);
    cards.insertAdjacentHTML("beforeend", `
      <details class="entry" id="e-${e.date}" ${i === 0 ? "open" : ""}>
        <summary><span><span class="t">Day ${e.day} · ${esc(e.weekday)}</span> <span class="muted small">${e.date}</span></span><span class="tags">${tags}</span></summary>
        <div class="body"><dl>
          ${row("Ate", e.meals)}${row("Meat", e.meat_detail)}${row("Eggs", e.eggs)}
          ${row("Commute / trip", e.commute + (e.travel_min ? ` (${e.travel_min} min, ${e.km} km)` : ""))}${row("Trip place", e.trip)}
          ${row("Gym", e.gym_type + (e.gym_min ? ` — ${e.gym_min} min` : ""))}${row("Screen time", e.screen_hours + " h")}
          ${row("Power saving", e.power)}${row("Progress", e.progress)}
          ${late && !e.simulated ? row("Logged on", e.logged_on) : ""}
        </dl><p class="note">${esc(e.note)}</p></div>
      </details>`);
  });

  // Charts (plain SVG, Day 1-30)
  function bars(el, key, unit) {
    const vals = Array.from({ length: cfg.days }, (_, i) => Number(byDate[dateOf(i + 1)]?.[key]) || 0);
    if (!entries.length) { el.innerHTML = `<p class="empty">Appears once days are logged.</p>`; return; }
    const W = 600, H = 170, pad = 22, bw = (W - pad) / cfg.days, top = Math.max(...vals, 1);
    let s = `<svg viewBox="0 0 ${W} ${H + 18}" role="img" aria-label="${key} by day"><line class="axis" x1="${pad}" y1="${H}" x2="${W}" y2="${H}"/>`;
    s += `<text x="0" y="12">${top}${unit}</text><text x="0" y="${H}">0</text>`;
    vals.forEach((v, i) => {
      const h = (v / top) * (H - 16), x = pad + i * bw + 2;
      if (v) s += `<rect class="b" x="${x}" y="${H - h}" width="${bw - 4}" height="${h}" rx="3"><title>Day ${i + 1}: ${v}${unit}</title></rect>`;
      if ((i + 1) % 5 === 0 || i === 0) s += `<text x="${x + (bw - 4) / 2}" y="${H + 14}" text-anchor="middle">${i + 1}</text>`;
    });
    el.innerHTML = s + "</svg>";
    el.classList.add("chart");
  }
  bars($("chartGym"), "gym_min", "m");
  bars($("chartScreen"), "screen_hours", "h");

  // ---------- Insights ----------
  const W = { bus: 0.1, scooter: 0.09, elec: 0.7, lpg: 2.98, water: 0.35 / 1000, waste: 0.8, paper: 6, screen: 0.02, base: 500,
              food: { vegetarian: 1700, mixed: 2500, meat: 3300 } };
  const BASE = { busKm: 140, scooterKm: 0, units: 115, lpg: 0.5, hh: 4, water: 6500, waste: 3.5, diet: "mixed", paper: 1.5, screen: 11 };
  function wwf(x) { // same maths as the WWF India calculator page
    const transport = x.busKm * 52 * W.bus + x.scooterKm * 52 * W.scooter;
    const energy = (x.units * 12 * W.elec + x.lpg * 14.2 * 12 * W.lpg) / x.hh;
    const household = W.base * x.hh;
    const water = (x.water * 12 * W.water) / x.hh;
    const waste = (x.waste * 52 * W.waste) / x.hh;
    const office = x.paper * 12 * W.paper + x.screen * 365 * W.screen;
    return (transport + energy + household + water + waste + W.food[x.diet] + office) / 1000;
  }
  const base = wwf(BASE);
  const delta = (chg) => wwf({ ...BASE, ...chg }) - base;
  const fmt = (d) => (Math.abs(d) < 0.005 ? "0.00 t" : (d > 0 ? "+" : "−") + Math.abs(d).toFixed(2) + " t");

  const fridays = entries.filter((e) => e.weekday === "Friday");
  const freeFri = fridays.filter((e) => !e.meat).length;
  const weeks = entries.length / 7 || 1;
  const meatPerWeek = entries.filter((e) => e.meat).length / weeks;
  const meters = entries.filter((e) => e.weekday === "Sunday")
    .map((e) => ((e.progress + " " + e.note).match(/(\d{2}) units/) || [])[1]).filter(Boolean).map(Number);
  const tripEntries = entries.filter((e) => e.trip);
  const totalKm = sum((e) => e.km);
  const tripKm = tripEntries.reduce((a, e) => a + e.km, 0);
  const eggs = sum((e) => e.eggs);
  const fixedShare = Math.round((cfg.baseline.breakdown.Household / cfg.baseline.total) * 100);
  const meterSave = meters.length > 1 ? (meters[0] - meters.slice(1).reduce((a, b) => a + b, 0) / (meters.length - 1)) : 0;
  const shareUnits = (meterSave * 52 / 12) * (4 / 7); // weekly whole-house units -> my family's monthly share
  const meterT = delta({ units: BASE.units - shareUnits });

  const cardsData = [
    [meatPerWeek.toFixed(1) + " / week", "Meat days, down from 3",
      `${freeFri} of ${fridays.length} Fridays were meat-free. The only slip was eating out, not at home.`],
    ["0.00 t", "What the calculator sees of that",
      "It has only three diet types. Two meat days a week is still “Mixed”, so the food score stays at 2.5 t."],
    [meters.length ? meters.join(" → ") : "–", "Weekly meter readings (units)",
      meters.length > 1 ? `Switching off saved about ${Math.round(shareUnits)} units a month for my family's share, worth ${fmt(meterT)} a year in the WWF formula.` : "Readings appear each Sunday."],
    [fixedShare + "%", "Of my footprint is fixed",
      `The calculator adds 0.5 t for each person in the household. My 2.0 t can't change, whatever I do.`],
    [tripEntries.length ? Math.round((tripKm / totalKm) * 100) + "%" : "0%", "Of my travel came from trips",
      tripEntries.length ? `${tripEntries.length} Saturday trip${tripEntries.length > 1 ? "s" : ""}. One trip covers about as much distance as ${(tripKm / tripEntries.length / 21).toFixed(1)} office days by bus.` : "No trips yet."],
    [eggs + " eggs", `About ${(eggs * 0.055).toFixed(1)} kg so far`,
      "Not in the carbon score as a separate item, but eggs need feed, land and packaging: part of my wider ecological footprint."],
  ];
  $("insightCards").innerHTML = cardsData.map(([n, h, p]) =>
    `<div class="insight"><div class="big">${esc(n)}</div><h3>${esc(h)}</h3><p>${esc(p)}</p></div>`).join("");

  const rows = [
    ["Meat 3 → 2 days a week (my change)", { diet: "mixed" }, "Still counts as “Mixed diet”."],
    ["Swap Wednesday mutton for chicken", { diet: "mixed" }, "The calculator doesn't ask which meat. In reality mutton is far worse."],
    ["Go fully vegetarian", { diet: "vegetarian" }, "The only food change it can see."],
    ["Switch-off savings from my meter", { units: BASE.units - shareUnits }, `About ${Math.round(shareUnits)} fewer units a month for my family's share.`],
    ["Cut home electricity by 48 units a month", { units: BASE.units - 48 }, "About 40% of our share. Needed to move the score by 0.1 t."],
    ["Screen time 11 → 8 hours a day", { screen: 8 }, ""],
    ["Commute by petrol scooter instead of bus", { busKm: 14, scooterKm: 126 }, "It rates a scooter (0.09 kg/km) cleaner than a bus (0.1 kg/km) per person."],
    ["Household of 5 instead of 4", { hh: 5 }, "Sharing a home makes my score go up, not down."],
  ];
  $("whatIf").innerHTML = rows.map(([label, chg, note]) => {
    const d = delta(chg);
    return `<tr><td>${esc(label)}${note ? `<span class="muted">${esc(note)}</span>` : ""}</td><td class="n${d > 0.005 ? " pos" : ""}">${fmt(d)}</td></tr>`;
  }).join("");

  // ---------- Reflection ----------
  try {
    const ref = await load("data/reflection.json");
    const fin = cfg.final ? `${cfg.final.total} t` : "not measured yet (Day 30 is 16 December)";
    let comment = "I expect it to stay close to 5.8 t, and the reasons are part of what I learned.";
    if (cfg.final) {
      const d = cfg.final.total - cfg.baseline.total;
      comment = Math.abs(d) < 0.05 ? "The number did not move. That was a finding in itself, and the reasons are below."
        : `That is a change of ${d > 0 ? "+" : "−"}${Math.abs(d).toFixed(1)} t.`;
    }
    $("reflectionBody").innerHTML = ref.sections.map((s) => `<h3>${esc(s.h)}</h3>` +
      s.p.map((p) => `<p>${esc(p.replace("{final_comment}", comment).replace("{final}", fin))}</p>`).join("")).join("") +
      `<p class="muted small">Part of the simulated case study.</p>`;
  } catch (err) { $("reflectionBody").textContent = "Reflection not available."; }
})();
