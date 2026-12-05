// Shared numbers for the whole page. Everything is derived from the diary and these factors.
window.Model = (function () {
  // WWF India calculator factors (copied from the calculator page's own code).
  const WWF = {
    bus: 0.1, scooter: 0.09, car: 0.21, elec: 0.7, lpg: 2.98, water: 0.35 / 1000,
    waste: 0.8, paper: 6, screen: 0.02, perPerson: 500,
    diet: { vegetarian: 1700, mixed: 2500, meat: 3300 },
  };
  // kg CO2e per kg of food: Poore & Nemecek (2018), via Our World in Data (global averages).
  const FOOD = { mutton: 39.72, chicken: 9.87, eggs: 4.67, rice: 4.45, pulses: 1.79, veg: 0.53 };
  // Land (m2 per kg) and freshwater withdrawals (litres per kg): same study, via Our World in Data.
  const LAND = { mutton: 369.81, chicken: 12.22, eggs: 6.27, rice: 2.8, pulses: 15.57, veg: 0.38 };
  const WATER = { mutton: 1802.8, chicken: 660, eggs: 577.7, rice: 2248.4, pulses: 435.7, veg: 102.5 };
  // Portion assumptions (kg).
  const PORTION = { meat: 0.15, egg: 0.055, rice: 0.15, dal: 0.05, veg: 0.2 };
  const COMMUTE_KM = 126; // Kaushaltar <-> Babarmahal, 21 km x 6 days

  const sum = (a) => a.reduce((s, x) => s + x, 0);
  const avg = (a) => (a.length ? sum(a) / a.length : 0);

  // Same maths as the WWF calculator. Returns kg per year by category.
  function wwf(x) {
    const parts = {
      Food: WWF.diet[x.diet],
      Household: WWF.perPerson * x.hh,
      Transport: (x.otherKm * WWF.bus + COMMUTE_KM * WWF[x.mode]) * 52,
      Energy: (x.units * 12 * WWF.elec + x.lpg * 14.2 * 12 * WWF.lpg) / x.hh,
      Office: x.paper * 12 * WWF.paper + x.screen * 365 * WWF.screen,
      Waste: (x.waste * 52 * WWF.waste) / x.hh,
      Water: (x.water * 12 * WWF.water) / x.hh,
    };
    return { parts, total: sum(Object.values(parts)) };
  }
  const dietBox = (meatDays) => (meatDays === 0 ? "vegetarian" : meatDays >= 5 ? "meat" : "mixed");

  // Kilograms of each food eaten in a year.
  function foodKg(x) {
    const mutton = x.mutton && x.meatDays > 0 ? 1 : 0;
    return {
      Rice: x.riceMeals * 365 * PORTION.rice,
      Eggs: x.eggs * 365 * PORTION.egg,
      Mutton: mutton * 52 * PORTION.meat,
      Chicken: (x.meatDays - mutton) * 52 * PORTION.meat,
      "Dal and pulses": 2 * 365 * PORTION.dal,
      Vegetables: 365 * PORTION.veg,
    };
  }
  const KEY = { Rice: "rice", Eggs: "eggs", Mutton: "mutton", Chicken: "chicken", "Dal and pulses": "pulses", Vegetables: "veg" };
  const per = (table) => (x) => { const k = foodKg(x), o = {}; for (const n in k) o[n] = k[n] * table[KEY[n]]; return o; };
  const land = per(LAND), water = per(WATER);

  // Real-world food estimate, kg per year by item.
  function food(x) {
    const mutton = x.mutton && x.meatDays > 0 ? 1 : 0;
    const w = {
      Rice: x.riceMeals * 7 * PORTION.rice * FOOD.rice,
      Eggs: x.eggs * 7 * PORTION.egg * FOOD.eggs,
      Mutton: mutton * PORTION.meat * FOOD.mutton,
      Chicken: (x.meatDays - mutton) * PORTION.meat * FOOD.chicken,
      "Dal and pulses": 2 * 7 * PORTION.dal * FOOD.pulses,
      Vegetables: 7 * PORTION.veg * FOOD.veg,
    };
    const out = {};
    for (const k in w) out[k] = w[k] * 52;
    return out;
  }

  // Everything measured from the diary.
  function measure(E) {
    const n = E.length, weeks = n / 7 || 1;
    const isRice = (s) => /rice|dal bhat|bhat\b/i.test(s);
    const riceMeals = avg(E.map((e) => e.meals.split("\n").slice(1).filter(isRice).length));
    const meters = E.filter((e) => e.weekday === "Sunday")
      .map((e) => ({ day: e.day, v: Number(((e.progress + " " + e.note).match(/(\d{2}) units/) || [])[1]) })).filter((m) => m.v);
    const meterSaving = meters.length > 1 ? meters[0].v - avg(meters.slice(1).map((m) => m.v)) : 0; // units/week, whole building
    const shareUnits = (meterSaving * 52 / 12) * (4 / 7); // my family's monthly share
    const km = sum(E.map((e) => e.km));
    const fridays = E.filter((e) => e.weekday === "Friday");
    return {
      n, weeks, riceMeals, meters, shareUnits, km,
      kmPerWeek: km / weeks,
      meatDays: E.filter((e) => e.meat).length,
      meatPerWeek: E.filter((e) => e.meat).length / weeks,
      fridays: fridays.length, freeFridays: fridays.filter((e) => !e.meat).length,
      screenAvg: avg(E.map((e) => e.screen_hours)),
      gymMin: sum(E.map((e) => e.gym_min)),
      trips: E.filter((e) => e.trip),
      eggs: sum(E.map((e) => e.eggs)),
      bags: sum(E.map((e) => e.plastic || 0)),
      bagDays: E.filter((e) => e.plastic != null).length,
    };
  }

  // My real starting inputs (what I gave the calculator on day one).
  const START = { diet: "mixed", hh: 4, otherKm: 140 - COMMUTE_KM, mode: "bus", units: 115, lpg: 0.5, paper: 1.5, screen: 11, waste: 3.5, water: 6500 };

  return { LAND, WATER, land, water, foodKg, WWF, FOOD, PORTION, COMMUTE_KM, START, wwf, food, dietBox, measure, sum, avg };
})();
