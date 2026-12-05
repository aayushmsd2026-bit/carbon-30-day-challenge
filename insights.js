// Data story: every number here is computed from data/entries.json, data/config.json
// and the WWF India calculator's own formula, so it updates as new days are added.
(async function () {
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const load = (p) => fetch(p, { cache: "no-store" }).then((r) => r.json());
  const [cfg, E] = await Promise.all([load("data/config.json"), load("data/entries.json").catch(() => [])]);
  if (!E.length) { $("story").innerHTML = `<p class="empty">The data story appears once days are logged.</p>`; return; }

  const r1 = (x) => (Math.round(x * 10) / 10).toFixed(1);
  const r0 = (x) => Math.round(x).toLocaleString("en-US");
  const avg = (a) => (a.length ? a.reduce((s, x) => s + x, 0) / a.length : 0);
  const sum = (a) => a.reduce((s, x) => s + x, 0);
  const n = E.length;
  const work = E.filter((e) => e.weekday !== "Saturday");
  const sats = E.filter((e) => e.weekday === "Saturday");
  const trips = E.filter((e) => e.trip);
  const fridays = E.filter((e) => e.weekday === "Friday");

  // ---------- WWF India formula (same factors as the calculator page) ----------
  const W = { bus: 0.1, scooter: 0.09, car: 0.21, elec: 0.7, lpg: 2.98, water: 0.35 / 1000, waste: 0.8, paper: 6, screen: 0.02, base: 500,
              food: { vegetarian: 1700, mixed: 2500, meat: 3300 } };
  const START = { busKm: 140, scooterKm: 0, units: 115, lpg: 0.5, hh: 4, water: 6500, waste: 3.5, diet: "mixed", paper: 1.5, screen: 11 };
  function wwf(x) {
    const parts = {
      Food: W.food[x.diet],
      Household: W.base * x.hh,
      Transport: x.busKm * 52 * W.bus + x.scooterKm * 52 * W.scooter,
      Energy: (x.units * 12 * W.elec + x.lpg * 14.2 * 12 * W.lpg) / x.hh,
      Office: x.paper * 12 * W.paper + x.screen * 365 * W.screen,
      Waste: (x.waste * 52 * W.waste) / x.hh,
      Water: (x.water * 12 * W.water) / x.hh,
    };
    return { parts, total: sum(Object.values(parts)) / 1000 };
  }
  const start = wwf(START);

  // ---------- Measured from the journal ----------
  const meatDays = E.filter((e) => e.meat).length;
  const weeks = n / 7;
  const meatPerWeek = meatDays / weeks;
  const freeFri = fridays.filter((e) => !e.meat).length;
  const screenAvgWork = avg(work.map((e) => e.screen_hours));
  const screenAvgSat = avg(sats.map((e) => e.screen_hours));
  const screenAvg = avg(E.map((e) => e.screen_hours));
  const screenTotal = sum(E.map((e) => e.screen_hours));
  const screenMax = E.reduce((a, e) => (e.screen_hours > a.screen_hours ? e : a), E[0]);
  const gymTotal = sum(E.map((e) => e.gym_min));
  const gymDays = E.filter((e) => e.gym_min > 0).length;
  const gymAvg = avg(E.map((e) => e.gym_min));
  const busDays = E.filter((e) => e.commute.toLowerCase().includes("bus") && !e.trip);
  const busMin = sum(busDays.map((e) => e.travel_min));
  const busAvgMin = avg(busDays.map((e) => e.travel_min));
  const slowest = busDays.reduce((a, e) => (e.travel_min > a.travel_min ? e : a), busDays[0] || E[0]);
  const km = sum(E.map((e) => e.km));
  const kmPerWeek = km / weeks;
  const tripKm = sum(trips.map((e) => e.km));
  const eggs = sum(E.map((e) => e.eggs));
  const meters = E.filter((e) => e.weekday === "Sunday")
    .map((e) => ({ d: e.date, v: Number(((e.progress + " " + e.note).match(/(\d{2}) units/) || [])[1]) })).filter((m) => m.v);
  const meterStart = meters.length ? meters[0].v : null;
  const meterAfter = meters.length > 1 ? avg(meters.slice(1).map((m) => m.v)) : null;
  const shareUnits = meterAfter ? ((meterStart - meterAfter) * 52 / 12) * (4 / 7) : 0;

  // Score if I re-ran the calculator today with what the journal measured
  const now = wwf({ ...START, busKm: kmPerWeek, screen: screenAvg, units: START.units - shareUnits });

  // ---------- 1. Headline numbers ----------
  const heads = [
    [r1(start.total) + " t", "Starting footprint", `${r1(start.total / 2.0)}× the average person in Nepal`],
    [r1(now.total) + " t", "If I re-ran it today", "Calculator fed with what the journal measured"],
    [r1(meatPerWeek), "Meat days a week", "Down from 3 before the challenge"],
    [r0(screenTotal) + " h", "In front of screens", `${r1(screenTotal / 24)} full days in ${n} days`],
    [r0(busMin / 60) + " h", "On the bus", `${r0(km)} km by public transport`],
    [r0(gymTotal / 60) + " h", "In the gym", `${gymDays} of ${n} days`],
  ];
  $("heads").innerHTML = heads.map(([v, h, s]) => `<div class="stat lg"><div class="big">${v}</div><div class="h">${h}</div><div class="muted small">${s}</div></div>`).join("");

  // ---------- SVG helpers (drawn at the real card width so text stays readable on phones) ----------
  const CW = Math.max(300, ($("story").clientWidth || 640) - 44);
  const narrow = CW < 520;
  function hbars(rows, { unit = "", max, w = CW, hl = [] } = {}) {
    const M = max || Math.max(...rows.map((r) => r[1])) * 1.12, lab = Math.min(170, w * 0.34), rowH = 30, H = rows.length * rowH + 6;
    let s = `<svg viewBox="0 0 ${w} ${H}" class="svg">`;
    rows.forEach(([name, v, note], i) => {
      const y = i * rowH + 4, bw = Math.max(2, ((w - lab - (narrow ? 60 : 110)) * v) / M);
      s += `<text x="0" y="${y + 15}" class="lbl">${esc(name)}</text>`;
      s += `<rect x="${lab}" y="${y + 3}" width="${bw}" height="16" rx="4" class="${hl.includes(i) ? "bar-hl" : "bar"}"/>`;
      s += `<text x="${lab + bw + 6}" y="${y + 15}" class="val">${esc(note ?? r1(v) + unit)}</text>`;
    });
    return s + "</svg>";
  }
  function daybars(key, { unit = "", ref, refLabel, color = (e) => "bar" } = {}) {
    const w = CW, H = narrow ? 150 : 190, pad = 26, days = cfg.days, bw = (w - pad) / days;
    const vals = E.map((e) => e[key]);
    const top = Math.max(...vals, ref || 0) * 1.15;
    const y = (v) => H - (v / top) * (H - 20);
    let s = `<svg viewBox="0 0 ${w} ${H + 20}" class="svg"><line x1="${pad}" y1="${H}" x2="${w}" y2="${H}" class="axis"/>`;
    E.forEach((e) => {
      const x = pad + (e.day - 1) * bw + 2;
      s += `<rect x="${x}" y="${y(e[key])}" width="${bw - 4}" height="${H - y(e[key])}" rx="3" class="${color(e)}"><title>Day ${e.day} (${e.weekday}): ${e[key]}${unit}</title></rect>`;
      if (e.day === 1 || e.day % 5 === 0) s += `<text x="${x + (bw - 4) / 2}" y="${H + 14}" text-anchor="middle" class="tick">${e.day}</text>`;
    });
    const a = avg(vals);
    s += `<line x1="${pad}" x2="${w}" y1="${y(a)}" y2="${y(a)}" class="avgline"/><text x="${w}" y="${y(a) - 4}" text-anchor="end" class="val">average ${r1(a)}${unit}</text>`;
    if (ref != null) s += `<line x1="${pad}" x2="${w}" y1="${y(ref)}" y2="${y(ref)}" class="refline"/><text x="${pad + 2}" y="${y(ref) - 4}" class="tick">${esc(refLabel)}</text>`;
    return s + "</svg>";
  }

  // ---------- 2. Where I stand ----------
  $("standChart").innerHTML = hbars([
    ["Me (start)", start.total], ["World average", 4.8], ["1.5 °C target, 2030", 2.3], ["Nepal average", 2.0], ["India average", 1.9],
  ], { unit: " t", hl: [0] });

  // ---------- 3. Footprint: what I control vs what is fixed ----------
  const order = ["Food", "Household", "Transport", "Energy", "Office", "Waste", "Water"];
  const fixed = { Household: "fixed: 0.5 t per family member", Food: "only 3 diet options", Office: "", Transport: "", Energy: "split across 4 people", Waste: "", Water: "" };
  $("splitChart").innerHTML = hbars(order.map((k) => [k, start.parts[k] / 1000, `${r1(start.parts[k] / 1000)} t · ${r0((start.parts[k] / 1000 / start.total) * 100)}%${fixed[k] && !narrow ? " · " + fixed[k] : ""}`]), { hl: [0, 1], max: 2.9 });

  // ---------- 4. Time vs carbon ----------
  const meals = 1.5, awake = 16;
  const tRows = [
    ["Screens and office paper", screenAvg, W.screen * screenAvg * 365 + START.paper * 12 * W.paper],
    ["Commute and trips", (busMin + sum(trips.map((e) => e.travel_min))) / 60 / n, start.parts.Transport],
    ["Eating", meals, start.parts.Food],
    ["Gym", gymAvg / 60, 0],
  ];
  const usedH = sum(tRows.map((r) => r[1]));
  tRows.push(["Rest of my waking day at home", Math.max(0, awake - usedH), start.parts.Household + start.parts.Energy + start.parts.Water + start.parts.Waste]);
  const cTot = sum(tRows.map((r) => r[2]));
  $("timeCarbon").innerHTML = `<div class="tc-head"><span></span><span>Share of my waking hours</span><span>Share of my carbon</span></div>` +
    tRows.map(([name, h, c]) => {
      const tp = (h / awake) * 100, cp = (c / cTot) * 100;
      return `<div class="tc-row"><span class="lbl">${esc(name)}<span class="muted small">${r1(h)} h/day</span></span>
        <span class="tc-bar"><i class="t" style="width:${tp}%"></i><b>${r0(tp)}%</b></span>
        <span class="tc-bar"><i class="c" style="width:${cp}%"></i><b>${r0(cp)}%</b></span></div>`;
    }).join("");
  $("timeCarbonNote").textContent = `Screens take ${r0((screenAvg / awake) * 100)}% of my waking hours but cause only ${r0((tRows[0][2] / cTot) * 100)}% of my footprint. Eating takes about 1.5 hours a day and causes ${r0((tRows[2][2] / cTot) * 100)}%. Where my time goes is not where my carbon goes.`;

  // ---------- 5. Assumed vs measured ----------
  const sg = (x) => (Math.abs(x) < 0.005 ? "0.00" : (x > 0 ? "+" : "\u2212") + Math.abs(x).toFixed(2)) + " t";
  const rows = [
    ["Bus travel per week", "140 km", `${r0(kmPerWeek)} km`, sg(((kmPerWeek - 140) * 52 * W.bus) / 1000)],
    ["Screen time per day", "11 h", `${r1(screenAvg)} h`, sg(((screenAvg - 11) * 365 * W.screen) / 1000)],
    ["Home electricity (family share)", "115 units", `${r0(115 - shareUnits)} units`, sg(-(shareUnits * 12 * W.elec) / 4 / 1000)],
    ["Meat days per week", "3", r1(meatPerWeek), "0.00 t (still \u201cMixed\u201d)"],
  ];
  $("assumed").innerHTML = `<tr><th></th><th>Calculator input (start)</th><th>Measured in journal</th><th>Effect on score</th></tr>` +
    rows.map((r) => `<tr><td>${r[0]}</td><td>${r[1]}</td><td><b>${r[2]}</b></td><td>${r[3]}</td></tr>`).join("") +
    `<tr class="tot"><td>Footprint (calculator rounds to 1 decimal)</td><td>${start.total.toFixed(2)} t</td><td><b>${(Math.round(now.total * 100) / 100).toFixed(2)} t</b></td><td>${(now.total - start.total >= 0 ? "+" : "−") + Math.abs(now.total - start.total).toFixed(2)} t</td></tr>`;

  // ---------- 6. Week by week ----------
  const wk = [];
  E.forEach((e) => { const i = Math.floor((e.day - 1) / 7); (wk[i] = wk[i] || []).push(e); });
  const wkRows = [
    ["Meat days", (d) => d.filter((e) => e.meat).length, (v) => v, "low"],
    ["Meat-free Friday", (d) => { const f = d.find((e) => e.weekday === "Friday"); return f ? (f.meat ? 0 : 1) : null; }, (v) => (v == null ? "–" : v ? "✓" : "✗"), "high"],
    ["Gym (hours)", (d) => sum(d.map((e) => e.gym_min)) / 60, r1, "high"],
    ["Screen (avg h/day)", (d) => avg(d.map((e) => e.screen_hours)), r1, "low"],
    ["Bus time (hours)", (d) => sum(d.filter((e) => !e.trip).map((e) => e.travel_min)) / 60, r1, ""],
    ["Distance (km)", (d) => sum(d.map((e) => e.km)), r0, ""],
    ["Trips", (d) => d.filter((e) => e.trip).length, (v) => v, ""],
    ["Meter (units/week)", (d) => { const s = d.find((e) => e.weekday === "Sunday"); const m = s && ((s.progress + " " + s.note).match(/(\d{2}) units/) || [])[1]; return m ? Number(m) : null; }, (v) => (v == null ? "–" : v), "low"],
  ];
  const wkHead = wk.map((d, i) => `<th>Week ${i + 1}<span class="muted small">Day ${d[0].day}–${d[d.length - 1].day}${d.length < 7 ? " (so far)" : ""}</span></th>`).join("");
  $("weeks").innerHTML = `<tr><th></th>${wkHead}</tr>` + wkRows.map(([name, f, show, better]) => {
    const vals = wk.map(f);
    const nums = vals.filter((v) => v != null);
    const best = better === "low" ? Math.min(...nums) : better === "high" ? Math.max(...nums) : null;
    return `<tr><td>${name}</td>${vals.map((v) => `<td class="${best != null && v === best && nums.length > 1 ? "best" : ""}">${show(v)}</td>`).join("")}</tr>`;
  }).join("");

  // ---------- 7. Screen time ----------
  $("screenChart").innerHTML = daybars("screen_hours", { unit: " h", ref: 11, refLabel: "calculator input: 11 h", color: (e) => (e.weekday === "Saturday" ? "bar-soft" : "bar") });
  $("screenFacts").innerHTML = facts([
    [r1(screenAvgWork) + " h", "Average workday"],
    [r1(screenAvgSat) + " h", "Average Saturday"],
    [`${screenMax.screen_hours} h`, `Peak: Day ${screenMax.day} (${screenMax.weekday})`],
    [r0((screenAvg / awake) * 100) + "%", "Of waking hours"],
    [r0(screenAvg * 365 * W.screen) + " kg", "CO₂e a year (calculator)"],
    [r1((screenAvg * 365 * W.screen) / (start.total * 10)) + "%", "Of my footprint"],
  ]);

  // ---------- 8. Commute ----------
  const busKmYear = 126 * 52;
  $("commuteChart").innerHTML = hbars([
    ["Public bus (my choice)", (busKmYear * W.bus) / 1000],
    ["Petrol scooter", (busKmYear * W.scooter) / 1000],
    ["Petrol car", (busKmYear * W.car) / 1000],
  ], { unit: " t/yr", hl: [0], max: 1.6 });
  $("commuteFacts").innerHTML = facts([
    [r0(busAvgMin) + " min", "Average round trip"],
    [`${slowest.travel_min} min`, `Slowest: Day ${slowest.day}`],
    [r1(busMin / 60 / Math.max(1, busDays.length) * 26) + " h", "Bus hours a month"],
    [r0((tripKm / Math.max(km, 1)) * 100) + "%", `Of km from ${trips.length} trip${trips.length === 1 ? "" : "s"}`],
  ]);

  // ---------- 9. Gym ----------
  let streak = 0; [...E].reverse().every((e) => (e.gym_min > 0 ? ++streak : false));
  $("gymChart").innerHTML = daybars("gym_min", { unit: " min", color: (e) => (e.weekday === "Saturday" ? "bar-soft" : "bar") });
  $("gymFacts").innerHTML = facts([
    [`${gymDays}/${n}`, "Days trained"],
    [`${streak} days`, "Current streak"],
    [r0(gymAvg) + " min", "Average session"],
    ["0.0 t", "Counted by the calculator"],
  ]);

  // ---------- 10. Food: calculator vs real-world estimate ----------
  // kg CO2e per kg of product: Poore & Nemecek (2018), via Our World in Data (global averages).
  const F = { mutton: 39.72, chicken: 9.87, eggs: 4.67, rice: 4.45, pulses: 1.79, veg: 0.53, wheat: 1.57 };
  // Serving assumptions (raw weight): meat 150 g, 2 eggs 110 g, rice 150 g per dal-bhat meal (2 a day), dal 50 g, veg 200 g a day.
  const perWeek = (meatDaysW, mutton) => ({
    Rice: 0.15 * 2 * 7 * F.rice,
    Eggs: 0.11 * 7 * F.eggs,
    Mutton: mutton * 0.15 * F.mutton,
    Chicken: (meatDaysW - mutton) * 0.15 * F.chicken,
    "Dal and pulses": 0.05 * 2 * 7 * F.pulses,
    Vegetables: 0.2 * 7 * F.veg,
  });
  const before = perWeek(3, 1), during = perWeek(2, 1), swap = perWeek(2, 0);
  const yr = (o) => (sum(Object.values(o)) * 52) / 1000;
  $("foodChart").innerHTML = hbars(Object.entries(during).map(([k, v]) => [k, (v * 52) / 1000, `${r0(v * 52)} kg/yr`]), { hl: [0, 1], max: 0.55 });
  $("foodFacts").innerHTML = facts([
    ["2.5 t", "Calculator food score"],
    [yr(before).toFixed(2) + " t", "Estimate before challenge"],
    [yr(during).toFixed(2) + " t", "Estimate with meat-free Friday"],
    [r0((yr(before) - yr(during)) * 1000) + " kg", "Saved a year by my change"],
    [r0((yr(during) - yr(swap)) * 1000) + " kg", "Extra if mutton → chicken"],
    [r0(((during.Rice + during.Eggs) / sum(Object.values(during))) * 100) + "%", "Of food CO₂e from rice + eggs"],
  ]);
  $("foodNote").textContent = `My real food footprint is probably about half of what the calculator assumes. The surprise is what drives it. Rice eaten twice a day and two eggs every morning cause more than all the meat together. Dropping Friday chicken saves about ${r0((yr(before) - yr(during)) * 1000)} kg a year. Swapping the weekly mutton for chicken would save ${r1((yr(during) - yr(swap)) / (yr(before) - yr(during)))}× more. Rice is a methane crop, grown in flooded fields.`;

  // ---------- 11. Levers ----------
  const lever = (chg) => wwf({ ...START, ...chg }).total - start.total;
  const L = [
    ["Meat 3 → 2 days (my change)", lever({}), "still “Mixed”"],
    ["Go fully vegetarian", lever({ diet: "vegetarian" })],
    ["Switch-off savings (meter)", lever({ units: START.units - shareUnits })],
    ["Cut electricity 48 units/month", lever({ units: START.units - 48 })],
    ["Screens 11 → 8 h/day", lever({ screen: 8 })],
    ["Bus → petrol scooter", lever({ busKm: 14, scooterKm: 126 }), "rated cleaner than bus"],
    ["Bus → petrol car", lever({ busKm: 14, scooterKm: 0 }) + (126 * 52 * W.car) / 1000],
    ["Household of 5, not 4", lever({ hh: 5 }), "sharing raises my score"],
  ];
  const Lmax = Math.max(...L.map((l) => Math.abs(l[1])));
  const w = CW, mid = narrow ? w * 0.5 : w * 0.56, rowH = narrow ? 44 : 30;
  let s = `<svg viewBox="0 0 ${w} ${L.length * rowH + 8 + (narrow ? 18 : 0)}" class="svg"><line x1="${mid}" x2="${mid}" y1="0" y2="${L.length * rowH + 8 + (narrow ? 18 : 0)}" class="axis"/>`;
  L.forEach(([name, d, note], i) => {
    const top = narrow ? 18 : 0;
    const y = i * rowH + 4 + top, bw = (Math.abs(d) / Lmax) * (narrow ? w * 0.3 : w * 0.36), x = d < 0 ? mid - bw : mid;
    s += `<text x="0" y="${narrow ? y - 4 : y + 15}" class="lbl">${esc(name)}</text>`;
    s += `<rect x="${x}" y="${y + 3}" width="${Math.max(bw, 1.5)}" height="16" rx="4" class="${d > 0.005 ? "bar-bad" : "bar"}"/>`;
    const label = (Math.abs(d) < 0.005 ? "0.00" : (d > 0 ? "+" : "−") + Math.abs(d).toFixed(2)) + " t" + (note && !narrow ? " · " + note : "");
    s += `<text x="${d < 0 ? mid + 6 : x + bw + 6}" y="${y + 15}" class="val">${esc(label)}</text>`;
  });
  $("levers").innerHTML = s + "</svg>";

  // ---------- 12. Big takeaways ----------
  const takeaways = [
    `My biggest real change (meat-free Friday, ${freeFri} of ${fridays.length} Fridays kept) counts as zero in the calculator.`,
    `Rice and eggs, not meat, are most of my real food footprint.`,
    `Switching off saved about ${r0(shareUnits)} units a month for my family's share: real, but only about ${r0((shareUnits * 12 * W.elec) / 4)} kg a year.`,
    `${r0(((W.base * 4) / 1000 / start.total) * 100)}% of my score is fixed by family size, and a bigger family would raise it.`,
    `I spend ${r1(screenAvg)} hours a day on screens, which is ${r0((screenAvg / awake) * 100)}% of my waking day but under 2% of my carbon.`,
    `Switching my commute to a petrol car would add ${r1((126 * 52 * W.car - 126 * 52 * W.bus) / 1000 + 0)} t a year, far more than everything I cut this month. The bus is my best habit, and I never chose it for the climate.`,
  ];
  $("takeaways").innerHTML = takeaways.map((t, i) => `<li><span class="num">${i + 1}</span>${esc(t)}</li>`).join("");

  function facts(list) {
    return list.map(([v, l]) => `<div class="fact"><div class="v">${esc(v)}</div><div class="muted small">${esc(l)}</div></div>`).join("");
  }
})();
