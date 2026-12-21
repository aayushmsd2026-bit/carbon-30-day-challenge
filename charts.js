// "The month in charts": plain-SVG charts drawn at the real card width, redrawn on resize.
(async function () {
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const load = (p) => fetch(p, { cache: "no-store" }).then((r) => r.json());
  const [cfg, E] = await Promise.all([load("data/config.json"), load("data/entries.json").catch(() => [])]);
  if (!E.length) return;
  const { WWF, START, COMMUTE_KM, wwf, food, measure, sum, avg } = Model;
  const M = measure(E);
  const C = { navy: "var(--navy)", red: "var(--red)", ring: "var(--ring)", gold: "var(--gold)", pink: "var(--pink)", sage: "var(--sage)", border: "var(--border)", stone: "var(--stone)", palegold: "var(--straw-soft)" };
  const f1 = (x) => (Math.round(x * 10) / 10).toFixed(1);

  const startW = wwf(START);
  const nowW = wwf({ ...START, otherKm: M.kmPerWeek - COMMUTE_KM, units: START.units - M.shareUnits, screen: M.screenAvg });
  const foodNow = food({ meatDays: 2, mutton: true, eggs: 2, riceMeals: M.riceMeals });

  const W = (el) => Math.max(260, el.clientWidth);

  // ---------- helpers ----------
  function hbars(el, rows, { unit = "", max, dp = 1, lab } = {}) {
    const w = W(el), L = lab ?? Math.min(150, w * 0.36), rowH = 34, H = rows.length * rowH;
    const M_ = max || Math.max(...rows.map((r) => r.v)) * 1.18;
    let s = `<svg viewBox="0 0 ${w} ${H}" class="svg">`;
    rows.forEach((r, i) => {
      const y = i * rowH, bw = Math.max(3, ((w - L - 54) * r.v) / M_);
      s += `<text x="0" y="${y + 21}" class="lbl">${esc(r.k)}</text>`;
      s += `<rect x="${L}" y="${y + 8}" width="${bw}" height="18" rx="5" style="fill:${r.c}"><title>${esc(r.k)}: ${r.v.toFixed(dp)}${unit}</title></rect>`;
      s += `<text x="${L + bw + 7}" y="${y + 21}" class="val strong">${r.v.toFixed(dp)}${unit}</text>`;
    });
    el.innerHTML = s + "</svg>";
  }
  function vbars(el, rows, { unit = "", dp = 0, h = 210, ref, refLabel, tipUnit = unit } = {}) {
    const w = W(el), pad = 8, top = Math.max(...rows.map((r) => r.v), ref || 0) * 1.2, bw = (w - pad * 2) / rows.length;
    const y = (v) => h - 26 - (v / top) * (h - 52);
    let s = `<svg viewBox="0 0 ${w} ${h}" class="svg"><line x1="0" x2="${w}" y1="${h - 26}" y2="${h - 26}" class="axis"/>`;
    rows.forEach((r, i) => {
      const x = pad + i * bw + bw * 0.16, bwi = bw * 0.68;
      s += `<rect x="${x}" y="${y(r.v)}" width="${bwi}" height="${h - 26 - y(r.v)}" rx="6" style="fill:${r.c}"><title>${esc(r.k)}: ${r.v.toFixed(dp)}${tipUnit}</title></rect>`;
      s += `<text x="${x + bwi / 2}" y="${y(r.v) - 7}" text-anchor="middle" class="val strong">${r.v.toFixed(dp)}${unit}</text>`;
      s += `<text x="${x + bwi / 2}" y="${h - 8}" text-anchor="middle" class="tick">${esc(r.k)}</text>`;
    });
    if (ref != null) s += `<line x1="0" x2="${w}" y1="${y(ref)}" y2="${y(ref)}" class="ref"/><text x="2" y="${y(ref) + 14}" class="val" style="fill:var(--red)">${esc(refLabel)}</text>`;
    el.innerHTML = s + "</svg>";
  }
  function daily(el, key, { unit = "", color = C.ring, ref, refLabel, kind = "line", h = 200, rows = E, showAvg = true } = {}) {
    const E_ = rows;
    const w = W(el), padL = 4, padB = 24, days = cfg.days, xs = (d) => padL + ((d - 1) / (days - 1)) * (w - padL * 2);
    const vals = E_.map((e) => e[key]), top = Math.max(...vals, ref || 0) * 1.2, a = avg(vals);
    const y = (v) => h - padB - (v / top) * (h - padB - 16);
    let s = `<svg viewBox="0 0 ${w} ${h}" class="svg"><line x1="0" x2="${w}" y1="${h - padB}" y2="${h - padB}" class="axis"/>`;
    if (kind === "line") {
      const pts = E_.map((e) => [xs(e.day), y(e[key])]);
      const d = pts.map((p, i) => `${i ? "L" : "M"}${p[0].toFixed(1)},${p[1].toFixed(1)}`).join("");
      s += `<path d="${d}L${pts[pts.length - 1][0]},${h - padB}L${pts[0][0]},${h - padB}Z" style="fill:${color};opacity:.18"/>`;
      s += `<path d="${d}" style="fill:none;stroke:${color};stroke-width:2.5;stroke-linejoin:round"/>`;
      E_.forEach((e, i) => { s += `<circle cx="${pts[i][0]}" cy="${pts[i][1]}" r="${e.weekday === "Saturday" ? 4 : 2.6}" style="fill:${e.weekday === "Saturday" ? "var(--gold)" : color}"><title>Day ${e.day} (${e.weekday}): ${e[key]}${unit}</title></circle>`; });
    } else {
      const bw = (w - padL * 2) / days;
      E_.forEach((e) => { const x = padL + (e.day - 1) * bw + 1.5; s += `<rect x="${x}" y="${y(e[key])}" width="${Math.max(1, bw - 3)}" height="${h - padB - y(e[key])}" rx="3" style="fill:${e.weekday === "Saturday" ? "var(--gold)" : color}"><title>Day ${e.day} (${e.weekday}): ${e[key]}${unit}</title></rect>`; });
    }
    if (showAvg) s += `<line x1="0" x2="${w}" y1="${y(a)}" y2="${y(a)}" class="avg"/><text x="${w - 2}" y="${y(a) - 6}" text-anchor="end" class="val strong">average ${f1(a)}${unit}</text>`;
    if (ref != null) s += `<line x1="0" x2="${w}" y1="${y(ref)}" y2="${y(ref)}" class="ref"/><text x="4" y="${y(ref) - 6}" class="val" style="fill:var(--red)">${esc(refLabel)}</text>`;
    [1, 10, 20, 30].forEach((d) => { s += `<text x="${Math.min(w - 10, Math.max(8, xs(d)))}" y="${h - 6}" text-anchor="middle" class="tick">Day ${d}</text>`; });
    el.innerHTML = s + "</svg>";
  }
  function donut(el, parts, centre, sub) {
    const w = W(el), size = Math.min(210, w * 0.48), r = size / 2 - 14, cx = size / 2, cy = size / 2, total = sum(parts.map((p) => p.v));
    let a0 = -Math.PI / 2, s = `<div class="donut"><svg viewBox="0 0 ${size} ${size}" width="${size}" height="${size}">`;
    parts.forEach((p) => {
      const a1 = a0 + (p.v / total) * Math.PI * 2, large = a1 - a0 > Math.PI ? 1 : 0;
      const x0 = cx + r * Math.cos(a0), y0 = cy + r * Math.sin(a0), x1 = cx + r * Math.cos(a1), y1 = cy + r * Math.sin(a1);
      if (p.v > 0) s += `<path d="M${x0},${y0}A${r},${r} 0 ${large} 1 ${x1},${y1}" style="fill:none;stroke:${p.c};stroke-width:24"><title>${esc(p.k)}: ${f1(p.v)}</title></path>`;
      a0 = a1;
    });
    s += `<text x="${cx}" y="${cy + 6}" text-anchor="middle" class="dc">${esc(centre)}</text><text x="${cx}" y="${cy + 26}" text-anchor="middle" class="tick">${esc(sub)}</text></svg>`;
    s += `<ul class="dleg">${parts.map((p) => `<li><i style="background:${p.c}"></i>${esc(p.k)}<b>${f1(p.v)} t</b><span>${Math.round((p.v / total) * 100)}%</span></li>`).join("")}</ul></div>`;
    el.innerHTML = s;
  }
  function grouped(el, rows, { unit = " t" } = {}) {
    const w = W(el), L = Math.min(110, w * 0.3), rowH = 44, H = rows.length * rowH, max = Math.max(...rows.flatMap((r) => [r.a, r.b])) * 1.2;
    let s = `<svg viewBox="0 0 ${w} ${H}" class="svg">`;
    rows.forEach((r, i) => {
      const y = i * rowH, sc = (v) => Math.max(2, ((w - L - 48) * v) / max);
      s += `<text x="0" y="${y + 24}" class="lbl">${esc(r.k)}</text>`;
      s += `<rect x="${L}" y="${y + 6}" width="${sc(r.a)}" height="13" rx="4" style="fill:var(--navy)"/><text x="${L + sc(r.a) + 6}" y="${y + 17}" class="val">${r.a.toFixed(2)}</text>`;
      s += `<rect x="${L}" y="${y + 22}" width="${sc(r.b)}" height="13" rx="4" style="fill:var(--gold)"/><text x="${L + sc(r.b) + 6}" y="${y + 33}" class="val">${r.b.toFixed(2)}</text>`;
    });
    el.innerHTML = s + "</svg>";
  }

  // ---------- data ----------
  const wk = [];
  E.forEach((e) => { const i = Math.floor((e.day - 1) / 7); (wk[i] = wk[i] || []).push(e); });
  let cum = 0;
  const bagLine = E.filter((e) => e.plastic != null).map((e) => ({ ...e, bagsCum: (cum += e.plastic) }));
  const estFood = sum(Object.values(foodNow));

  function drawAll() {
    hbars($("ch-stand"), [
      { k: "Me, Day 1", v: startW.total / 1000, c: C.red },
      { k: "World average", v: 4.8, c: C.navy },
      { k: "1.5 °C target", v: 2.3, c: C.gold },
      { k: "Nepal average", v: 2.0, c: C.ring },
      { k: "India average", v: 1.9, c: C.ring },
    ], { unit: " t" });
    donut($("ch-donut"), [
      { k: "Food", v: startW.parts.Food / 1000, c: C.gold },
      { k: "Household", v: startW.parts.Household / 1000, c: C.navy },
      { k: "Transport", v: startW.parts.Transport / 1000, c: C.ring },
      { k: "Energy", v: startW.parts.Energy / 1000, c: C.pink },
      { k: "Office", v: startW.parts.Office / 1000, c: C.red },
      { k: "Waste and water", v: (startW.parts.Waste + startW.parts.Water) / 1000, c: C.border },
    ], (startW.total / 1000).toFixed(1) + " t", "a year, Day 1");
    grouped($("ch-vs"), [
      { k: "Food", a: nowW.parts.Food / 1000, b: estFood / 1000 },
      { k: "Household", a: nowW.parts.Household / 1000, b: nowW.parts.Household / 1000 },
      { k: "Transport", a: nowW.parts.Transport / 1000, b: nowW.parts.Transport / 1000 },
      { k: "Energy", a: nowW.parts.Energy / 1000, b: nowW.parts.Energy / 1000 },
      { k: "Office", a: nowW.parts.Office / 1000, b: nowW.parts.Office / 1000 },
    ]);
    daily($("ch-screen"), "screen_hours", { unit: " h", color: C.ring, ref: 11, refLabel: "told the calculator: 11 h" });
    daily($("ch-gym"), "gym_min", { unit: " min", color: C.navy, kind: "bars" });
    const fd = Object.entries(foodNow).sort((a, b) => b[1] - a[1]);
    vbars($("ch-food"), fd.map(([k, v], i) => ({ k: k.replace("Dal and pulses", "Dal").replace("Vegetables", "Veg"), v, c: [C.navy, C.red, C.gold, C.ring, C.pink, C.border][i] })), { unit: "", tipUnit: " kg CO₂e a year" });
    hbars($("ch-commute"), [
      { k: "Bus (mine)", v: (COMMUTE_KM * 52 * WWF.bus) / 1000, c: C.moss || "var(--moss)" },
      { k: "Petrol scooter", v: (COMMUTE_KM * 52 * WWF.scooter) / 1000, c: C.ring },
      { k: "Petrol car", v: (COMMUTE_KM * 52 * WWF.car) / 1000, c: C.red },
    ], { unit: " t", dp: 2 });
    vbars($("ch-meat"), [{ k: "Before", v: 3, c: C.border }, ...wk.map((d, i) => ({ k: `Wk ${i + 1}${d.length < 7 ? "*" : ""}`, v: d.filter((e) => e.meat).length, c: i === 0 ? C.pink : C.navy }))], { ref: 2, refLabel: "target", h: 200, tipUnit: " meat days" });
    daily($("ch-bags"), "bagsCum", { unit: " bags", color: C.sage, rows: bagLine, showAvg: false, h: 180 });
    vbars($("ch-meter"), M.meters.map((m, i) => ({ k: `Sun, Day ${m.day}`, v: m.v, c: i === 0 ? C.border : C.navy })), { unit: "", h: 200, tipUnit: " units that week" });
    const tr = E.filter((e) => !e.trip && e.travel_min);
    hbars($("ch-time"), [
      { k: "Screens", v: M.screenAvg, c: C.ring },
      { k: "Bus", v: avg(tr.map((e) => e.travel_min)) / 60 * (tr.length / E.length), c: C.gold },
      { k: "Eating", v: 1.5, c: C.red },
      { k: "Gym", v: M.gymMin / 60 / M.n, c: C.navy },
    ], { unit: " h", max: 12 });
  }
  // notes under charts (static per load)
  const nt = (id, html) => { const n = $(id); if (n) n.innerHTML = html; };
  nt("nt-stand", `I start at <b>${(startW.total / 2000).toFixed(1)}×</b> the average person in Nepal, and above the world average.`);
  nt("nt-donut", `Food and the fixed household charge make up <b>${Math.round(((startW.parts.Food + startW.parts.Household) / startW.total) * 100)}%</b>.`);
  nt("nt-vs", `Black: WWF calculator. Gold: my estimate. Only food differs: <b>${(nowW.parts.Food / 1000).toFixed(1)} t</b> vs <b>${(estFood / 1000).toFixed(2)} t</b>.`);
  nt("nt-screen", `Gold dots are Saturdays. I told the calculator 11 h; the diary says <b>${f1(M.screenAvg)} h</b>.`);
  nt("nt-gym", `<b>${E.filter((e) => e.gym_min > 0).length} of ${M.n}</b> days, ${Math.round(M.gymMin / 60)} hours in total. Gold bars are Saturdays.`);
  nt("nt-food", `kg CO₂e a year, global averages. Rice and mutton are neck and neck; chicken is small.`);
  nt("nt-commute", `A car would add <b>${((COMMUTE_KM * 52 * (WWF.car - WWF.bus)) / 1000).toFixed(2)} t</b> a year. The calculator rates a scooter slightly cleaner than the bus.`);
  nt("nt-meat", `Week 1 had the Friday slip. Since then: <b>two meat days a week</b>. * = Week 5 has only 2 days.`);
  nt("nt-bags", `<b>${M.bags}</b> bags refused since Day 8, about ${M.bagDays ? Math.round((M.bags / M.bagDays) * 365) : 0} a year at this pace.`);
  nt("nt-meter", `Whole-building units per week. The drop after week 1 is real but small: about <b>${Math.round((M.shareUnits * 12 * 0.7) / 4)} kg</b> CO₂e a year for my share.`);
  nt("nt-time", `Average hours a day. Screens take most of my day but almost none of my carbon.`);

  drawAll();
  let t; addEventListener("resize", () => { clearTimeout(t); t = setTimeout(drawAll, 200); });
})();
