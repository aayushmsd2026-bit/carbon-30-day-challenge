// The interactive story. All numbers are computed from the diary (data/entries.json) and model.js.
(async function () {
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const load = (p) => fetch(p, { cache: "no-store" }).then((r) => r.json());
  const [cfg, E] = await Promise.all([load("data/config.json"), load("data/entries.json").catch(() => [])]);
  if (!E.length) return;

  const { WWF, FOOD, COMMUTE_KM, START, wwf, food, land, water, dietBox, measure, sum, avg } = Model;
  const M = measure(E);
  const t = (kg, d = 1) => (kg / 1000).toFixed(d);
  const kgs = (kg) => Math.round(kg).toLocaleString("en-US");
  const MINUS = "−";
  const signed = (kg, d = 2) => (Math.abs(kg) < 5 ? "0.00" : (kg > 0 ? "+" : MINUS) + Math.abs(kg / 1000).toFixed(d)) + " t";
  const fmtDate = (s) => new Date(s + "T00:00:00Z").toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
  const NEPAL = 2000, TARGET = 2300, WORLD = 4800;

  const tip = $("tip");
  const showTip = (ev, html) => { tip.innerHTML = html; tip.style.opacity = 1; tip.style.left = Math.min(ev.clientX + 12, innerWidth - 250) + "px"; tip.style.top = ev.clientY + 14 + "px"; };
  const hideTip = () => { tip.style.opacity = 0; };

  // Baselines
  const startW = wwf(START);
  const rice0 = Math.round(M.riceMeals * 2) / 2;
  const foodBefore = food({ meatDays: 3, mutton: true, eggs: 2, riceMeals: M.riceMeals });
  const foodNow = food({ meatDays: 2, mutton: true, eggs: 2, riceMeals: M.riceMeals });
  const foodSwap = food({ meatDays: 2, mutton: false, eggs: 2, riceMeals: M.riceMeals });
  const fridaySaving = sum(Object.values(foodBefore)) - sum(Object.values(foodNow));
  const swapSaving = sum(Object.values(foodNow)) - sum(Object.values(foodSwap));
  const switchSaving = (M.shareUnits * 12 * WWF.elec) / 4;

  // ---------- The short version ----------
  const fn = sum(Object.values(foodNow));
  const reShare = Math.round(((foodNow.Rice + foodNow.Eggs) / fn) * 100);
  const meatShare = Math.round(((foodNow.Mutton + foodNow.Chicken) / fn) * 100);
  $("trio").innerHTML = `
    <div style="--c:var(--red)"><div class="n">${t(startW.total)} t</div><p>My starting footprint: ${(startW.total / NEPAL).toFixed(1)} times the average person in Nepal.</p></div>
    <div style="--c:var(--navy)"><div class="n">0.00 t</div><p>What ${M.freeFridays} meat-free Friday${M.freeFridays === 1 ? "" : "s"} did to my WWF score. Its diet boxes are too broad to see them.</p></div>
    <div style="--c:var(--gold)"><div class="n" style="color:var(--navy)">${reShare}%</div><p>of my food emissions come from rice and eggs. Meat is ${meatShare}%, and most of that is one plate of mutton a week.</p></div>`;

  // ---------- 01 Quiz ----------
  const plate = { "Mutton (once a week)": foodNow.Mutton, "Chicken (once a week)": foodNow.Chicken, "Rice": foodNow.Rice, "Two eggs a day": foodNow.Eggs };
  const plateTop = Object.entries(plate).sort((a, b) => b[1] - a[1])[0][0];
  const plus5 = wwf({ ...START, hh: 5 }).total - startW.total;
  const Q = [
    { q: "Which item on my plate puts out the most CO₂e in a year?", opts: Object.keys(plate), right: plateTop,
      a: Object.entries(plate).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k}: ${kgs(v)} kg`).join(" · ") + `. I eat rice about ${M.riceMeals.toFixed(1)} times a day, and rice paddies give off methane.` },
    { q: "How much did a month of meat-free Fridays lower my WWF score?", opts: ["0.8 t", "0.3 t", "0.1 t", "Not at all"], right: "Not at all",
      a: "The calculator has three diet boxes: vegetarian, mixed and high-meat. Two meat days a week is still “mixed”, so food stays at 2.5 t. Using real food data, the saving is about " + kgs(fridaySaving) + " kg a year." },
    { q: "Per kilometre, which does the WWF calculator rate as cleaner: my bus or a petrol scooter?", opts: ["The bus", "The scooter", "They’re the same"], right: "The scooter",
      a: "It counts the bus at 0.1 kg CO₂e per km and a scooter at 0.09. On a packed Kathmandu bus, the real figure per passenger is probably far lower. The weak spot is the factor." },
    { q: "If a fifth person moved in with my family, my footprint would…", opts: ["Go up", "Go down", "Stay the same"], right: "Go up",
      a: `Up by ${t(plus5, 2)} t. The calculator charges 0.5 t for every person at home. Bills get shared, but the charge grows faster.` },
  ];
  let answered = 0, correct = 0;
  $("quizBox").innerHTML = Q.map((x, i) => `<div class="card q" id="q${i}"><div class="qn">Q${i + 1}</div><h4>${esc(x.q)}</h4><div class="opts">${x.opts.map((o) => `<button type="button" data-q="${i}" data-o="${esc(o)}">${esc(o)}</button>`).join("")}</div><div class="ans"><span class="big">${esc(x.right)}</span>${esc(x.a)}</div></div>`).join("");
  $("quizBox").addEventListener("click", (ev) => {
    const b = ev.target.closest("button"); if (!b) return;
    const i = +b.dataset.q, box = $("q" + i); if (box.classList.contains("done")) return;
    box.classList.add("done"); answered++;
    box.querySelectorAll("button").forEach((x) => { x.disabled = true; if (x.dataset.o === Q[i].right) x.classList.add("right"); });
    if (b.dataset.o === Q[i].right) correct++; else b.classList.add("wrong");
    $("quizScore").textContent = answered === Q.length
      ? `You got ${correct} of ${Q.length}. ${correct === Q.length ? "Better than I did." : correct >= 2 ? "Not bad. I got one." : "Same as me. Keep scrolling."}`
      : `${answered} of ${Q.length} answered.`;
  });

  // ---------- 02 Simulator ----------
  const D = { meatDays: 2, mutton: true, eggs: 2, riceMeals: rice0, mode: "bus", units: Math.round(START.units - M.shareUnits), screen: Math.round(M.screenAvg * 2) / 2, hh: 4 };
  const S = { ...D };
  const ctl = [
    { k: "meatDays", label: "Meat days a week", min: 0, max: 7, step: 1, show: (v) => v, hint: "Before the challenge: 3" },
    { k: "mutton", label: "Wednesday’s meat", seg: [[true, "Mutton"], [false, "Chicken"]] },
    { k: "eggs", label: "Eggs a day", min: 0, max: 4, step: 1, show: (v) => v },
    { k: "riceMeals", label: "Rice meals a day", min: 0, max: 3, step: 0.5, show: (v) => v, hint: `My diary average: ${M.riceMeals.toFixed(1)}` },
    { k: "mode", label: "Office commute (126 km a week)", seg: [["bus", "Bus"], ["scooter", "Scooter"], ["car", "Car"]] },
    { k: "units", label: "Home electricity, my family’s share", min: 30, max: 200, step: 1, show: (v) => v + " units/month" },
    { k: "screen", label: "Screen time a day", min: 2, max: 14, step: 0.5, show: (v) => v + " h" },
    { k: "hh", label: "People at home", min: 1, max: 8, step: 1, show: (v) => v },
  ];
  function drawControls() {
    $("controls").innerHTML = ctl.map((c) => c.seg
      ? `<div class="ctl"><label>${c.label}</label><div class="seg" data-k="${c.k}">${c.seg.map(([v, l]) => `<button type="button" data-v="${v}" class="${String(S[c.k]) === String(v) ? "on" : ""}">${l}</button>`).join("")}</div></div>`
      : `<div class="ctl"><label for="c-${c.k}">${c.label}<b id="v-${c.k}">${c.show(S[c.k])}</b></label><input type="range" id="c-${c.k}" data-k="${c.k}" min="${c.min}" max="${c.max}" step="${c.step}" value="${S[c.k]}">${c.hint ? `<div class="hint">${c.hint}</div>` : ""}</div>`).join("") +
      `<button type="button" class="reset" id="reset">Back to my real month</button>`;
  }
  drawControls();
  $("controls").addEventListener("input", (ev) => {
    const k = ev.target.dataset.k; if (!k) return;
    S[k] = +ev.target.value; $("v-" + k).textContent = ctl.find((c) => c.k === k).show(S[k]); simulate();
  });
  $("controls").addEventListener("click", (ev) => {
    if (ev.target.id === "reset") { Object.assign(S, D); drawControls(); simulate(); return; }
    const b = ev.target.closest(".seg button"); if (!b) return;
    const k = b.parentElement.dataset.k; S[k] = b.dataset.v === "true" ? true : b.dataset.v === "false" ? false : b.dataset.v;
    [...b.parentElement.children].forEach((x) => x.classList.toggle("on", x === b)); simulate();
  });
  const startEst = startW.total - startW.parts.Food + sum(Object.values(food({ meatDays: 3, mutton: true, eggs: 2, riceMeals: M.riceMeals })));
  const COLORS = { Food: "var(--gold)", Household: "rgba(228,234,240,.42)", Transport: "var(--ring)", Energy: "var(--pink)", Office: "var(--palegold)", Other: "rgba(228,234,240,.18)" };
  function simulate() {
    const x = { ...START, diet: dietBox(S.meatDays), hh: S.hh, mode: S.mode, units: S.units, screen: S.screen };
    const w = wwf(x);
    const f = food(S), fT = sum(Object.values(f));
    const est = w.total - w.parts.Food + fT;
    const parts = { Food: fT, Household: w.parts.Household, Transport: w.parts.Transport, Energy: w.parts.Energy, Office: w.parts.Office, Other: w.parts.Waste + w.parts.Water };
    const pos = (kg) => Math.max(0, Math.min(100, (kg / 7000) * 100));
    const dW = w.total - startW.total, dE = est - startEst;
    const box = { vegetarian: "vegetarian", mixed: "mixed", meat: "high-meat" }[x.diet];
    let verdict = `The calculator puts this version of me in its “${box}” diet box, so it counts ${t(w.parts.Food)} t for food. With real food data it’s ${t(fT, 2)} t.`;
    if (est <= TARGET) verdict += ` This version of me meets the 1.5 °C target of 2.3 t.`;
    else verdict += ` To reach the 2.3 t target, this version of me still needs to cut ${t(est - TARGET, 2)} t, and ${t(w.parts.Household)} t of it is the household charge that no habit can touch.`;
    if (S.mode !== "bus") verdict += ` The ${S.mode} adds ${t(w.parts.Transport - wwf({ ...x, mode: "bus" }).parts.Transport, 2)} t a year compared with the bus.`;
    $("simResult").innerHTML = `
      <div class="duo">
        <div><div class="lab">WWF calculator</div><div class="v">${t(w.total)} t</div><div class="d ${dW < -5 ? "down" : dW > 5 ? "up" : ""}">${signed(dW)} vs my start</div></div>
        <div><div class="lab">My own estimate</div><div class="v e">${t(est)} t</div><div class="d ${dE < -5 ? "down" : dE > 5 ? "up" : ""}">${signed(dE)} vs my start</div></div>
      </div>
      <div class="scale" aria-hidden="true"><div class="track"></div>
        <div class="mk" style="left:${pos(NEPAL)}%"><span>Nepal 2.0</span></div>
        <div class="mk alt" style="left:${pos(TARGET)}%"><span>1.5 °C target 2.3</span></div>
        <div class="mk" style="left:${pos(WORLD)}%"><span>World 4.8</span></div>
        <div class="mk alt" style="left:${pos(startW.total)}%"><span>My start ${t(startW.total)}</span></div>
        <div class="dot w" style="left:${pos(w.total)}%" title="WWF calculator"></div>
        <div class="dot e" style="left:${pos(est)}%" title="My estimate"></div>
      </div>
      <div class="lab muted small">What my estimate is made of</div>
      <div class="stack">${Object.entries(parts).map(([k, v]) => `<i style="width:${(v / est) * 100}%;background:${COLORS[k]}" title="${k}: ${t(v, 2)} t"></i>`).join("")}</div>
      <div class="keys">${Object.entries(parts).map(([k, v]) => `<span style="--c:${COLORS[k]}">${k === "Other" ? "Water and waste" : k} ${t(v, 2)}</span>`).join("")}</div>
      <p class="verdict">${verdict}</p>`;
    $("simBar").innerHTML = `<span>WWF says<b>${t(w.total)} t</b></span><span>My estimate<b>${t(est)} t</b></span>`;
  }
  simulate();

  // ---------- 03 Receipt ----------
  const startNoSwitch = wwf(START);
  const nowW = wwf({ ...START, otherKm: M.kmPerWeek - COMMUTE_KM, units: START.units - M.shareUnits, screen: M.screenAvg });
  const ln = (a, b, cls = "") => `<div class="ln ${cls}"><span>${a}</span><span>${b}</span></div>`;
  const tripKmWeek = sum(M.trips.map((e) => e.km)) / M.weeks;
  const lines = [
    `<div class="logo">CO₂</div>`,
    `<div class="c hd">KAUSHALTAR CARBON STORE</div>`,
    `<div class="c">Receipt for one year of me</div>`,
    `<div class="c">at the pace of Days 1–${M.n}</div>`, "<hr>",
    ln("FOOD", "kg CO₂e"),
    ln(`Rice, ${M.riceMeals.toFixed(1)} meals/day`, kgs(foodNow.Rice)),
    ln("Mutton, Wednesdays", kgs(foodNow.Mutton)),
    ln("Eggs, 2 a day", kgs(foodNow.Eggs)),
    ln("Chicken, Thursdays", kgs(foodNow.Chicken)),
    ln("Dal and pulses", kgs(foodNow["Dal and pulses"])),
    ln("Vegetables", kgs(foodNow.Vegetables)), "<hr>",
    ln("GETTING AROUND", ""),
    ln(`Bus, ${Math.round(M.kmPerWeek)} km/week`, kgs(nowW.parts.Transport)),
    ln(`incl. ${M.trips.length} trip${M.trips.length === 1 ? "" : "s"}`, kgs(tripKmWeek * 52 * WWF.bus), "sub"), "<hr>",
    ln("HOME, MY SHARE OF 4", ""),
    ln("Electricity and cooking gas", kgs(nowW.parts.Energy)),
    ln("Waste", kgs(nowW.parts.Waste)),
    ln("Water", kgs(nowW.parts.Water)),
    ln(`Screens, ${M.screenAvg.toFixed(1)} h/day + paper`, kgs(nowW.parts.Office)), "<hr>",
    ln("Household charge", kgs(nowW.parts.Household)),
    ln("WWF: 0.5 t per person at home", "", "sub"), "<hr>",
    ln("ALREADY TAKEN OFF", ""),
    ln("Meat-free Fridays", MINUS + kgs(fridaySaving), "neg"),
    ln("Switching things off", MINUS + kgs(switchSaving), "neg"), "<hr>",
  ];
  const myTotal = nowW.total - nowW.parts.Food + sum(Object.values(foodNow));
  lines.push(ln("TOTAL, MY ESTIMATE", t(myTotal, 2) + " t", "tot"));
  lines.push(ln("WWF calculator total", t(nowW.total, 2) + " t"));
  lines.push(ln("Average person in Nepal", "2.00 t"));
  lines.push(`<div class="ft">Biggest single line: the household charge.<br>Best return available: Wednesday mutton<br>swapped for chicken saves ${kgs(swapSaving)} kg.<br>No refunds on rice.</div><div class="bars"></div>`);
  $("receiptBox").innerHTML = lines.join("");
  const biggest = [["the household charge", nowW.parts.Household], ["the bus", nowW.parts.Transport], ["rice", foodNow.Rice], ["mutton", foodNow.Mutton]].sort((a, b) => b[1] - a[1]);
  $("receiptCopy").innerHTML = `<div class="big" style="margin-top:30px">${t(myTotal, 2)} t</div>
    <p class="muted" style="margin-top:6px">my estimate for a year, against ${t(nowW.total, 2)} t from the WWF calculator</p>
    <p>The top three lines are ${biggest[0][0]}, ${biggest[1][0]} and ${biggest[2][0]}. Together they make up ${Math.round(((biggest[0][1] + biggest[1][1] + biggest[2][1]) / myTotal) * 100)}% of the bill. My meat-free Fridays and switching off take only ${kgs(fridaySaving + switchSaving)} kg off it, and plastic bags are not on the bill at all.</p>`;

  // ---------- 04 Blocks ----------
  const tripMin = sum(M.trips.map((e) => e.travel_min));
  const busMin = sum(E.filter((e) => !e.trip).map((e) => e.travel_min));
  const hrs = {
    Screens: M.screenAvg,
    Commute: (busMin + tripMin) / 60 / M.n,
    Eating: 1.5,
    Gym: M.gymMin / 60 / M.n,
  };
  hrs.Home = Math.max(0, 16 - sum(Object.values(hrs)));
  const co2 = { Screens: nowW.parts.Office, Commute: nowW.parts.Transport, Eating: sum(Object.values(foodNow)), Gym: 0,
    Home: nowW.parts.Household + nowW.parts.Energy + nowW.parts.Water + nowW.parts.Waste };
  const BC = { Screens: "var(--ring)", Commute: "var(--gold)", Eating: "var(--red)", Gym: "var(--navy)", Home: "var(--stone)" };
  const NAME = { Screens: "Screens (work and phone)", Commute: "Travel", Eating: "Eating", Gym: "Gym", Home: "Rest of the day at home" };
  const WHY = { Screens: "laptop, phone and paper", Commute: "the bus and trips", Eating: "the food itself", Gym: "the calculator counts nothing", Home: "electricity, gas, water, waste and the household charge" };
  const totH = sum(Object.values(hrs)), totC = sum(Object.values(co2));
  const pct = (v, tot) => Math.round((v / tot) * 100);
  $("blocks").innerHTML = `<div class="tv-head"><span></span><span>Share of my waking day <small>(16 hours)</small></span><span>Share of my carbon <small>(a year)</small></span></div>` +
    Object.keys(hrs).map((k) => `<div class="tv-row">
      <div class="tv-name"><b>${NAME[k]}</b><small>${hrs[k].toFixed(1)} hours a day</small></div>
      <div class="tv-bar" data-tip="${NAME[k]}: ${hrs[k].toFixed(1)} of 16 waking hours"><i style="width:${pct(hrs[k], totH)}%;background:var(--ring)"></i><b>${pct(hrs[k], totH)}% of my day</b></div>
      <div class="tv-bar" data-tip="${NAME[k]}: ${(co2[k] / 1000).toFixed(2)} t CO₂e a year, from ${WHY[k]}"><i style="width:${pct(co2[k], totC)}%;background:var(--red)"></i><b>${pct(co2[k], totC)}% of my carbon</b></div>
    </div>`).join("");
  $("blocksNote").innerHTML = `<b>In plain words:</b> screens take ${pct(hrs.Screens, totH)}% of my waking day but cause only ${pct(co2.Screens, totC)}% of my carbon. Eating takes about ${pct(hrs.Eating, totH)}% of my day but causes ${pct(co2.Eating, totC)}%. So the things I spend the most time on are not the things that pollute the most.`;
  new IntersectionObserver((es, o) => es.forEach((e) => { if (e.isIntersecting) { $("blocks").classList.add("in"); o.disconnect(); } }), { threshold: 0.2 }).observe($("blocks"));

  // ---------- 05 Day by day ----------
  const metrics = {
    screen_hours: { label: "Screen time", unit: " h", ref: 11, refLabel: "what I told the calculator: 11 h" },
    gym_min: { label: "Gym", unit: " min" },
    travel_min: { label: "Travel time", unit: " min" },
    km: { label: "Distance", unit: " km" },
  };
  let metric = "screen_hours", selDay = null;
  $("metricSeg").innerHTML = Object.entries(metrics).map(([k, m]) => `<button type="button" data-m="${k}">${m.label}</button>`).join("");
  $("metricSeg").addEventListener("click", (ev) => { const b = ev.target.closest("button"); if (b) { metric = b.dataset.m; selDay = null; drawDays(); } });
  function drawDays() {
    const m = metrics[metric];
    [...$("metricSeg").children].forEach((b) => b.classList.toggle("on", b.dataset.m === metric));
    const w = Math.max(300, $("dayChart").clientWidth), H = w < 520 ? 160 : 200, pad = 28, bw = (w - pad) / cfg.days;
    const vals = E.map((e) => e[metric]), top = Math.max(...vals, m.ref || 0) * 1.15 || 1;
    const y = (v) => H - (v / top) * (H - 18);
    const a = avg(vals);
    if (selDay == null) selDay = E.reduce((b, e) => (e[metric] > b[metric] ? e : b), E[0]).day;
    let s = `<svg viewBox="0 0 ${w} ${H + 22}" class="svg" role="img" aria-label="${m.label} by day"><line x1="${pad}" x2="${w}" y1="${H}" y2="${H}" class="axis"/>`;
    for (let d = 1; d <= cfg.days; d++) {
      const x = pad + (d - 1) * bw + 1.5, e = E.find((z) => z.day === d);
      if (e) s += `<rect class="b ${e.weekday === "Saturday" ? "soft" : ""} ${d === selDay ? "sel" : ""}" data-day="${d}" data-tip="Day ${d}, ${e.weekday}: ${e[metric]}${m.unit}" x="${x}" y="${y(e[metric])}" width="${Math.max(1, bw - 3)}" height="${Math.max(1, H - y(e[metric]))}" rx="3"/>`;
      else s += `<rect x="${x}" y="${H - 3}" width="${Math.max(1, bw - 3)}" height="3" rx="1.5" class="g"/>`;
      if (d === 1 || d % 5 === 0) s += `<text x="${x + bw / 2 - 1.5}" y="${H + 15}" text-anchor="middle" class="tick">${d}</text>`;
    }
    s += `<line x1="${pad}" x2="${w}" y1="${y(a)}" y2="${y(a)}" class="avg"/><text x="${w}" y="${y(a) - 5}" text-anchor="end" class="val">average ${a.toFixed(1)}${m.unit}</text>`;
    if (m.ref) s += `<line x1="${pad}" x2="${w}" y1="${y(m.ref)}" y2="${y(m.ref)}" class="ref"/><text x="${pad + 4}" y="${y(m.ref) - 5}" class="val">${m.refLabel}</text>`;
    $("dayChart").innerHTML = s + "</svg>";
    readDay();
    const mx = E.reduce((b, e) => (e[metric] > b[metric] ? e : b), E[0]);
    const mn = E.reduce((b, e) => (e[metric] < b[metric] ? e : b), E[0]);
    const tot = sum(vals);
    const totLabel = metric === "km" ? `${Math.round(tot)} km` : metric === "screen_hours" ? `${Math.round(tot)} h (${(tot / 24).toFixed(1)} days)` : `${(tot / 60).toFixed(1)} h`;
    $("dayFacts").innerHTML = [
      [a.toFixed(1) + m.unit, "Daily average"],
      [mx[metric] + m.unit, `Highest: Day ${mx.day}, ${mx.weekday}`],
      [mn[metric] + m.unit, `Lowest: Day ${mn.day}, ${mn.weekday}`],
      [totLabel, `Total over ${M.n} days`],
    ].map(([v, l]) => `<div class="fact"><div class="v">${esc(v)}</div><div class="l">${esc(l)}</div></div>`).join("");
  }
  function readDay() {
    const e = E.find((z) => z.day === selDay), m = metrics[metric];
    $("dayRead").innerHTML = e ? `<div class="k">Day ${e.day} · ${e.weekday}, ${fmtDate(e.date)}</div><div class="h">${e[metric]}${m.unit.trim() === "h" ? " hours" : m.unit}</div><p>${esc(e.note)}</p>` : "";
  }
  $("dayChart").addEventListener("click", (ev) => {
    const r = ev.target.closest("rect[data-day]"); if (!r) return;
    selDay = +r.dataset.day;
    $("dayChart").querySelectorAll("rect.b").forEach((x) => x.classList.toggle("sel", +x.dataset.day === selDay)); readDay();
  });

  drawDays();
  let rw; addEventListener("resize", () => { clearTimeout(rw); rw = setTimeout(drawDays, 150); });

  // ---------- 06 Week by week ----------
  const wk = [];
  E.forEach((e) => { const i = Math.floor((e.day - 1) / 7); (wk[i] = wk[i] || []).push(e); });
  const meterOf = (d) => { const s = d.find((e) => e.weekday === "Sunday"); const v = s && ((s.progress + " " + s.note).match(/(\d{2}) units/) || [])[1]; return v ? +v : null; };
  const rowsW = [
    ["Meat days", (d) => d.filter((e) => e.meat).length, (v) => v, "low"],
    ["Meat-free Friday", (d) => { const f = d.find((e) => e.weekday === "Friday"); return f ? (f.meat ? 0 : 1) : null; }, (v) => (v == null ? "–" : v ? "Kept" : "Missed"), "high"],
    ["Eggs", (d) => sum(d.map((e) => e.eggs)), (v) => v, ""],
    ["Gym (hours)", (d) => sum(d.map((e) => e.gym_min)) / 60, (v) => v.toFixed(1), "high"],
    ["Screens (hours a day)", (d) => avg(d.map((e) => e.screen_hours)), (v) => v.toFixed(1), "low"],
    ["On the bus (hours)", (d) => sum(d.map((e) => e.travel_min)) / 60, (v) => v.toFixed(1), ""],
    ["Distance (km)", (d) => sum(d.map((e) => e.km)), (v) => Math.round(v), ""],
    ["Trips", (d) => d.filter((e) => e.trip).map((e) => e.trip).join(", ") || "–", (v) => v, ""],
    ["Meter (units that week)", meterOf, (v) => (v == null ? "–" : v), "low"],
  ];
  $("weekTable").innerHTML = `<tr><th></th>${wk.map((d, i) => `<th>Week ${i + 1}<small>Days ${d[0].day}–${d[d.length - 1].day}${d.length < 7 ? ", so far" : ""}</small></th>`).join("")}</tr>` +
    rowsW.map(([name, f, show, better]) => {
      const vals = wk.map(f), full = wk.map((d) => d.length === 7);
      const nums = vals.filter((v, i) => typeof v === "number" && full[i]);
      const best = better === "low" ? Math.min(...nums) : better === "high" ? Math.max(...nums) : null;
      return `<tr><td>${name}</td>${vals.map((v, i) => `<td class="${best != null && nums.length > 1 && full[i] && v === best ? "best" : ""}">${esc(show(v))}</td>`).join("")}</tr>`;
    }).join("");

  // ---------- 07 Levers ----------
  const lv = (chg) => wwf({ ...START, ...chg }).total - startW.total;
  const L = [
    ["Meat 3 → 2 days a week (my change)", 0, "still “mixed”"],
    ["Mutton → chicken on Wednesdays", 0, "it doesn’t ask which meat"],
    ["Go fully vegetarian", lv({ diet: "vegetarian" })],
    ["Switching things off (my meter)", lv({ units: START.units - M.shareUnits })],
    ["Cut electricity by 48 units a month", lv({ units: START.units - 48 })],
    ["Screens 11 → 8 hours a day", lv({ screen: 8 })],
    ["Commute by petrol scooter", lv({ mode: "scooter" }), "rated cleaner than the bus"],
    ["Commute by petrol car", lv({ mode: "car" })],
    ["Five people at home, not four", lv({ hh: 5 })],
    ["Live alone", lv({ hh: 1 }), "smaller household charge"],
  ].sort((a, b) => a[1] - b[1]);
  function drawLevers() {
    const w = Math.max(300, $("leverChart").clientWidth), narrow = w < 560;
    const mid = narrow ? w * 0.42 : w * 0.5, rowH = narrow ? 46 : 32, max = Math.max(...L.map((l) => Math.abs(l[1])));
    const span = narrow ? w * 0.28 : w * 0.3, lx = narrow ? 0 : 0;
    let s = `<svg viewBox="0 0 ${w} ${L.length * rowH + 8}" class="svg"><line x1="${mid}" x2="${mid}" y1="0" y2="${L.length * rowH + 4}" class="axis"/>`;
    L.forEach(([name, d, note], i) => {
      const y = i * rowH + (narrow ? 18 : 4), bw = Math.max(1.5, (Math.abs(d) / max) * span), x = d < 0 ? mid - bw : mid;
      s += narrow ? `<text x="${lx}" y="${y - 4}" class="lbl">${esc(name)}</text>` : `<text x="${d < 0 ? mid - bw - 8 : mid - 8}" y="${y + 15}" text-anchor="end" class="lbl">${esc(name)}</text>`;
      s += `<rect x="${x}" y="${y + 3}" width="${bw}" height="16" rx="4" class="${d > 5 ? "bad" : "neg"}"/>`;
      const label = signed(d) + (note && !narrow ? " · " + note : "");
      s += `<text x="${d < 0 ? mid + 8 : x + bw + 8}" y="${y + 15}" class="val">${esc(label)}</text>`;
    });
    $("leverChart").innerHTML = s + "</svg>";
  }
  drawLevers();
  addEventListener("resize", () => setTimeout(drawLevers, 160));

  // ---------- Three changes, scored ----------
  const spark = (pts, { w = 260, h = 60, cls = "" } = {}) => {
    if (pts.length < 2) return `<svg viewBox="0 0 ${w} ${h}" class="svg"></svg>`;
    const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
    const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(0, ...ys), y1 = Math.max(...ys) || 1;
    const X = (x) => 6 + ((x - x0) / (x1 - x0 || 1)) * (w - 12), Y = (y) => h - 8 - ((y - y0) / (y1 - y0 || 1)) * (h - 20);
    const d = pts.map((p, i) => `${i ? "L" : "M"}${X(p[0]).toFixed(1)},${Y(p[1]).toFixed(1)}`).join("");
    const last = pts[pts.length - 1];
    return `<svg viewBox="0 0 ${w} ${h}" class="svg spark ${cls}"><path d="${d}"/><circle cx="${X(last[0])}" cy="${Y(last[1])}" r="3.5"/>` +
      pts.map((p) => `<text x="${X(p[0])}" y="${Y(p[1]) - 7}" text-anchor="middle" class="val">${cls === "meter" ? p[1] : ""}</text>`).join("") + `</svg>`;
  };
  const strip = E.map((e) => `<i class="${e.meat ? (e.weekday === "Friday" ? "slip" : "m") : "v"}" title="Day ${e.day} (${e.weekday}): ${e.meat ? esc(e.meat_detail) : "no meat"}"></i>`).join("") +
    Array.from({ length: cfg.days - E.length }, () => `<i class="u"></i>`).join("");
  let cum = 0; const bagPts = E.filter((e) => e.plastic != null).map((e) => [e.day, (cum += e.plastic)]);
  const bagsYear = M.bagDays ? Math.round((M.bags / M.bagDays) * 365) : 0;
  const three = [
    { k: "Meat 3 → 2 days a week", big: `${M.freeFridays}/${M.fridays}`, bigL: "Fridays kept meat-free",
      vis: `<div class="strip">${strip}</div><div class="keys"><span style="--c:var(--navy)">meat</span><span style="--c:var(--sage)">no meat</span><span style="--c:var(--gold)">Friday slip</span></div>`,
      stat: `${M.meatPerWeek.toFixed(1)} meat days a week, down from 3. Real-world saving: about ${kgs(fridaySaving)} kg CO₂e a year.`,
      w: "Tying it to one weekday.", h: "Eating out: the only slip was a farewell lunch.", s: "Friday chicken was the lightest meat to cut. Mutton is four times heavier." },
    { k: "Switch off unused power", big: M.meters.map((m) => m.v).join(" → ") || "–", bigL: "meter units a week, whole building",
      vis: spark(M.meters.map((m) => [m.day, m.v]), { cls: "meter" }),
      stat: `About ${Math.round(M.shareUnits)} fewer units a month for my family’s share: roughly ${kgs(switchSaving)} kg CO₂e a year.`,
      w: "Router off at 11 pm became automatic within a week.", h: "Trip days: nobody at home to switch anything off.", s: "My mother’s induction cooking, not the lights, drives our meter." },
    { k: "Say no to plastic bags", big: M.bags, bigL: `bags refused since Day 8`,
      vis: spark(bagPts, { cls: "bags" }),
      stat: `At this pace, about ${bagsYear} bags a year won’t end up at Sisdol landfill or in the Bagmati. The kitchen drawer held 31 when I started.`,
      w: "Keeping the cloth bag inside my office bag.", h: "Shopkeepers bag things before you can say no.", s: "How quickly a drawer fills: 31 bags in a few months." },
  ];
  $("threeBox").innerHTML = three.map((c, i) => `<article class="card chg"><div class="ix">CHANGE ${i + 1}</div><h3>${c.k}</h3><div class="big">${esc(c.big)}</div><div class="muted small">${esc(c.bigL)}</div>
    <div class="vis">${c.vis}</div><p class="stat">${esc(c.stat)}</p>
    <dl class="wws"><dt>Worked</dt><dd>${esc(c.w)}</dd><dt>Hard</dt><dd>${esc(c.h)}</dd><dt>Surprise</dt><dd>${esc(c.s)}</dd></dl></article>`).join("");

  // ---------- Before and after ----------
  const fin = cfg.final;
  const endW = nowW;
  const endTotal = fin ? fin.exact ?? fin.total : endW.total / 1000;
  const cats = ["Food", "Household", "Transport", "Energy", "Office", "Waste", "Water"];
  const maxC = Math.max(...cats.map((c) => Math.max(startW.parts[c], endW.parts[c])));
  $("baBox").innerHTML = `<div>
    <div class="ba-top">
      <div class="ba-n"><div class="lab">Day 1</div><div class="v">${t(startW.total)} t</div><div class="muted small">entered 17 Nov</div></div>
      <div class="ba-arrow">→</div>
      <div class="ba-n"><div class="lab">Day 30</div><div class="v ${fin ? "" : "proj"}">${endTotal.toFixed(1)} t</div><div class="muted small">${fin ? "same calculator, diary inputs" : `projected from Days 1–${M.n}; final on 16 Dec`}</div></div>
    </div>
    <a class="ba-shot" href="${cfg.baseline.screenshot}" target="_blank" rel="noopener"><img src="${cfg.baseline.screenshot}" alt="Day 1 calculator screenshot"><span>Day 1 screenshot<br>Day 30 screenshot added on 16 Dec</span></a>
    <p class="aside">The number hardly moves because the calculator only listens to what it asks about. My biggest change, a meat-free Friday, sits inside a “mixed diet” box that doesn’t change. The small shifts you can see are a few more bus kilometres, a little less screen time and a little less electricity.</p></div>
    <div class="card" style="padding:26px"><h3 class="sm">By category, tonnes CO₂e a year</h3><div class="pairs">${cats.map((c) => `<div class="pair"><span class="lbl">${c}</span>
      <span class="bars"><i class="s" style="width:${(startW.parts[c] / maxC) * 100}%"></i><i class="e" style="width:${(endW.parts[c] / maxC) * 100}%"></i></span>
      <span class="nums">${t(startW.parts[c], 2)} → ${t(endW.parts[c], 2)}</span></div>`).join("")}</div>
    <div class="keys" style="margin-top:16px"><span style="--c:var(--border)">Day 1</span><span style="--c:var(--navy)">${fin ? "Day 30" : "Now"}</span></div></div>`;

  // ---------- Beyond carbon ----------
  const fx = { meatDays: 2, mutton: true, eggs: 2, riceMeals: M.riceMeals };
  const LD = land(fx), WT = water(fx), sL = sum(Object.values(LD)), sW = sum(Object.values(WT));
  const ropani = (m2) => m2 / 508.72;
  const tank = (l) => l / 6000;
  const RANK = ["var(--navy)", "var(--sage)", "var(--pink)", "#B5BEA4", "#EED3CB", "var(--border)"];
  const stackBar = (obj, total) => { const es = Object.entries(obj).sort((a, b) => b[1] - a[1]);
    return `<div class="stack tall">${es.map(([k, v], i) => `<i style="width:${(v / total) * 100}%;background:${RANK[i]}" title="${k}: ${Math.round((v / total) * 100)}%"></i>`).join("")}</div>
    <div class="keys">${es.map(([k, v], i) => `<span style="--c:${RANK[i]}">${k} ${Math.round((v / total) * 100)}%</span>`).join("")}</div>`; };
  const ropGrid = () => { const tot = ropani(sL), mut = ropani(LD.Mutton), n = Math.ceil(tot);
    return `<div class="rop">${Array.from({ length: n }, (_, i) => { const fill = Math.max(0, Math.min(1, mut - i)), rest = Math.max(0, Math.min(1, tot - i)) - fill;
      return `<i><b style="width:${fill * 100}%"></b><u style="left:${fill * 100}%;width:${rest * 100}%"></u></i>`; }).join("")}</div>`; };
  const tanks = Math.round(tank(sW)), riceTanks = Math.round(tank(WT.Rice));
  $("beyondBox").innerHTML = `
    <article class="card eco"><p class="tagline">Connection 1 · Land</p><h3>One plate of mutton a week takes ${Math.round((LD.Mutton / sL) * 100)}% of the farmland behind my food.</h3>
      <div class="big">${ropani(LD.Mutton).toFixed(1)} ropani</div><div class="muted small">of land a year for Wednesday mutton, out of ${ropani(sL).toFixed(1)} ropani for everything I eat</div>
      ${ropGrid()}<div class="keys"><span style="--c:var(--navy)">mutton</span><span style="--c:var(--sage)">everything else</span><span>1 square = 1 ropani</span></div>
      ${stackBar(LD, sL)}
      <p>Sheep and goats need wide grazing land and feed crops. Swapping that one weekly plate for chicken would free about ${ropani(LD.Mutton - LD.Mutton * (12.22 / 369.81)).toFixed(1)} ropani a year, more than every other change on my plate put together.</p></article>
    <article class="card eco"><p class="tagline">Connection 2 · Water</p><h3>Rice is ${Math.round((WT.Rice / sW) * 100)}% of the fresh water behind my food.</h3>
      <div class="big">${Math.round(WT.Rice / 1000).toLocaleString("en-US")},000 L</div><div class="muted small">a year for my rice, about ${riceTanks} water tankers</div>
      <div class="tanks">${Array.from({ length: tanks }, (_, i) => `<i class="${i < riceTanks ? "r" : ""}"></i>`).join("")}</div>
      <div class="keys"><span style="--c:var(--navy)">rice</span><span style="--c:var(--sage)">everything else</span><span>1 tanker = 6,000 L</span></div>
      ${stackBar(WT, sW)}
      <p>Paddy fields are flooded, so rice is thirsty. At home we also buy a tanker every month, pumped from groundwater the valley is already short of. Saving water at home and a little less rice would ease both.</p></article>`;

  // ---------- The brief, step by step ----------
  const ok = (b) => (b ? `<span class="st ok">Done</span>` : `<span class="st wait">Day 30</span>`);
  const brief = [
    ["Step 1 · Discover your carbon footprint", "Calculator completed; 5.8 t recorded with a screenshot; biggest parts identified (food and the household charge).", "#ba", true],
    ["Step 2 · Choose 3–5 changes", "Meat-free Fridays, switching off unused power, and refusing plastic bags.", "#changes", true],
    ["Step 3 · Put the plan into action for 30 days", `A daily diary with meals, travel, gym, screens, power and plastic: ${M.n} of 30 days so far.`, "#diary", M.n >= cfg.days],
    ["Step 4 · Calculate again and reflect", "Day 30 result with the same assumptions; land and water as two links to the wider ecological footprint.", "#ba", !!fin],
    ["Step 5 · Reflection, 500–700 words", "Covers all five points: results, changes, discoveries, two ecological links and one habit to keep.", "#learned", true],
  ];
  $("briefList").innerHTML = brief.map(([h, p, href, done]) => `<li><a href="${href}"><b>${h}</b><span class="p">${esc(p)}</span>${ok(done)}</a></li>`).join("");
})();
