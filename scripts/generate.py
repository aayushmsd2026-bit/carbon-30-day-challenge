"""Write one simulated journal entry for a day of the challenge (default: today in Nepal).

Rules come from data/config.json (routine) and data/note_pool.json (journal notes).
Randomness is seeded by the date, so re-running a day gives the same entry.
Skips if the day already has an entry or is outside Day 1-30.
Optional env: DATE=YYYY-MM-DD.
"""
import datetime as dt
import json
import os
import random

from common import ROOT, day_number, load, today_npt, weekday

TRIPS = [("Dhulikhel", 32, 140), ("Bhaktapur Durbar Square", 8, 50), ("Changunarayan", 14, 80), ("Nagarkot", 34, 150)]
LUNCH = ["dal bhat (office canteen)", "chowmein (office canteen)", "dal bhat with saag (office canteen)",
         "roti and aloo tarkari (office canteen)", "beaten rice and chana (office canteen)", "packed lunch from home: roti and tarkari"]
VEG_DINNER = ["dal bhat with cauliflower tarkari", "dal bhat with saag and radish achar", "rice, rajma and gundruk",
              "dal bhat with pumpkin tarkari", "rice, mixed dal and mula ko achar", "roti, paneer and peas", "veg momo at home",
              "dhido and gundruk ko jhol", "veg thukpa", "roti, black dal and saag"]
FINAL_NOTE = ("Day 30. Over the month my meat days fell from three a week to two, with one slip, and the house now "
              "switches off chargers and the router without me asking. The calculator will probably show almost no "
              "change, because its diet boxes are too broad and the household part is fixed. The real result is the "
              "habits, and seeing which choices matter most: what I eat, not the lights I switch off.")


def output(**kv):
    with open(os.environ.get("GITHUB_OUTPUT", os.devnull), "a", encoding="utf-8") as fh:
        for k, v in kv.items():
            fh.write(f"{k}={v}\n")
    print(kv)


def pick_note(rng, pool, used, tags, fmt):
    for tag in tags:
        options = [n for n in pool if n["when"] == tag and n["id"] not in used]
        if options:
            n = rng.choice(options)
            return n["id"], n["text"].format(**fmt)
    left = [n for n in pool if n["id"] not in used and n["when"] in ("workday", tags[-1])] or pool
    n = rng.choice(left)
    return n["id"], n["text"].format(**fmt)


def main():
    cfg = load("config.json")
    entries = load("entries.json")
    pool = load("note_pool.json")
    date = dt.date.fromisoformat(os.environ["DATE"]) if os.environ.get("DATE") else today_npt()
    n = day_number(cfg, date)
    if not 1 <= n <= cfg["days"]:
        return output(added="false", reason=f"Day {n} is outside the challenge")
    if any(e["date"] == date.isoformat() for e in entries):
        return output(added="false", reason="already has an entry")

    rng = random.Random(f"aayush-{date.isoformat()}")
    wd = weekday(date)
    r = cfg["routine"][wd]
    sat = wd == "Saturday"

    # Trip: about once every 1-2 weeks, on Saturday.
    trip = None
    if sat:
        past = [dt.date.fromisoformat(e["date"]) for e in entries if e.get("trip")]
        gap = (date - max(past)).days if past else 99
        if gap >= 14 or (gap >= 7 and rng.random() < 0.5):
            last = [e["trip"] for e in entries if e.get("trip")][-1:]
            trip = rng.choice([t for t in TRIPS if t[0] not in last])

    meat = wd in ("Wednesday", "Thursday")
    meat_detail = "Yes — mutton" if wd == "Wednesday" else "Yes — chicken" if wd == "Thursday" else (
        "No — meat-free Friday" if wd == "Friday" else "No")
    dinner = ("rice with mutton curry" if wd == "Wednesday" else "rice with chicken curry" if wd == "Thursday"
              else rng.choice(VEG_DINNER))
    lunch = f"dal bhat at a {trip[0]} restaurant" if trip else "home lunch" if sat else rng.choice(LUNCH)

    if trip:
        commute, km, mins = f"Day trip to {trip[0]} (public bus)", trip[1], trip[2]
    elif sat:
        commute, km, mins = "Saturday holiday — stayed home", 0, 0
    else:
        commute, km, mins = cfg["commute"]["workday"]["text"], 21, rng.choice([80, 85, 90, 95, 100, 105, 110])

    gym_min = 45 if sat else rng.choice([55, 60, 60, 65, 70])
    screen = (4 if trip else rng.choice([5, 6])) if sat else rng.choice([9, 9.5, 10, 10.5, 11])
    meter = rng.choice([43, 44, 45, 46])
    power = ("- Missed: nobody was home, chargers stayed on all day" if trip
             else "- Lights and chargers off before bed\n- Router off at 11 pm")
    progress = ("Meat-free Friday kept" if wd == "Friday" else "Meat day (one of the two)" if meat else "No meat today")
    if wd == "Sunday":
        progress += f". Meter: {meter} units this week"

    used = {e.get("note_id") for e in entries}
    if n == cfg["days"]:
        note_id, note = "final", FINAL_NOTE
    else:
        tags = (["trip"] if trip else ["saturday"] if sat else
                ["sunday"] if wd == "Sunday" else [wd.lower(), "workday"] if wd in ("Wednesday", "Thursday", "Friday") else ["workday"])
        note_id, note = pick_note(rng, pool, used, tags, {"trip": trip[0] if trip else "", "meter": meter, "screen": screen})

    entry = {
        "date": date.isoformat(), "day": n, "weekday": wd,
        "meals": f"Breakfast: {cfg['breakfast']}\nLunch: {lunch}\nDinner: {dinner}",
        "meat": meat, "meat_detail": meat_detail, "eggs": 2,
        "commute": commute, "travel_min": mins, "km": km, "trip": trip[0] if trip else "",
        "gym_type": r["gym_type"], "gym_min": gym_min, "screen_hours": screen,
        "power": power, "progress": progress, "note": note, "note_id": note_id,
        "logged_on": date.isoformat(), "issue": 0, "simulated": True,
    }
    entries.append(entry)
    entries.sort(key=lambda e: e["date"])
    (ROOT / "data" / "entries.json").write_text(json.dumps(entries, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    output(added="true", day=n, date=date.isoformat())


if __name__ == "__main__":
    main()
