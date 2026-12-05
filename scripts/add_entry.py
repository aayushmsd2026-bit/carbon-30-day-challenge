"""Save one confirmed daily log (from a GitHub issue form) into data/entries.json.

Reads ISSUE_BODY, ISSUE_NUMBER and ISSUE_CREATED from the environment.
On problems it writes errors.md and exits with code 1.
"""
import datetime as dt
import json
import os
import re
import sys

from common import NPT, ROOT, day_number, load, today_npt, weekday

FIELDS = {
    "Date": "date", "What I ate": "meals", "Meat today": "meat", "Eggs eaten": "eggs",
    "Commute or trip": "commute", "Travel time (minutes)": "travel_min",
    "Distance travelled (km)": "km", "Trip place (if any)": "trip", "Gym workout": "gym_type",
    "Gym minutes": "gym_min", "Laptop/screen time (hours)": "screen_hours",
    "Power-saving actions": "power", "Challenge progress": "progress",
    "Journal note": "note", "Confirmation": "confirm",
}


def parse(body):
    out, key = {}, None
    for line in body.replace("\r\n", "\n").split("\n"):
        m = re.match(r"^###\s+(.*)$", line)
        if m:
            key = FIELDS.get(m.group(1).strip())
            if key:
                out[key] = []
            continue
        if key:
            out[key].append(line)
    vals = {k: "\n".join(v).strip() for k, v in out.items()}
    return {k: ("" if v == "_No response_" else v) for k, v in vals.items()}


def num(v, kind, errors, name):
    if v == "":
        return 0
    try:
        return kind(re.sub(r"[^\d.]", "", v) or "x")
    except ValueError:
        errors.append(f"**{name}** should be a number (got `{v}`).")
        return 0


def main():
    cfg = load("config.json")
    f = parse(os.environ.get("ISSUE_BODY", ""))
    errors = []
    try:
        date = dt.date.fromisoformat(f.get("date", ""))
    except ValueError:
        date = None
        errors.append("**Date** must look like 2026-12-05.")
    if date:
        n = day_number(cfg, date)
        if not 1 <= n <= cfg["days"]:
            errors.append(f"**Date** {date} is outside the challenge (Day 1 = {cfg['start_date']}, {cfg['days']} days).")
        if date > today_npt():
            errors.append(f"**Date** {date} is in the future. Log a day after it has happened.")
    if not f.get("note"):
        errors.append("**Journal note** is empty. Write a few sentences in your own words.")
    if "[x]" not in f.get("confirm", "").lower():
        errors.append("Tick the **Confirmation** box.")

    entry = None
    if date:
        created = os.environ.get("ISSUE_CREATED", "")
        try:
            logged_on = dt.datetime.fromisoformat(created.replace("Z", "+00:00")).astimezone(NPT).date()
        except ValueError:
            logged_on = today_npt()
        meat = f.get("meat", "")
        entry = {
            "date": date.isoformat(),
            "day": day_number(cfg, date),
            "weekday": weekday(date),
            "meals": f.get("meals", ""),
            "meat": meat.lower().startswith("yes"),
            "meat_detail": meat,
            "eggs": num(f.get("eggs", ""), int, errors, "Eggs eaten"),
            "commute": f.get("commute", ""),
            "travel_min": num(f.get("travel_min", ""), int, errors, "Travel time"),
            "km": num(f.get("km", ""), float, errors, "Distance"),
            "trip": f.get("trip", ""),
            "gym_type": f.get("gym_type", ""),
            "gym_min": num(f.get("gym_min", ""), int, errors, "Gym minutes"),
            "screen_hours": num(f.get("screen_hours", ""), float, errors, "Screen time"),
            "power": f.get("power", ""),
            "progress": f.get("progress", ""),
            "note": f.get("note", ""),
            "logged_on": logged_on.isoformat(),
            "issue": int(os.environ.get("ISSUE_NUMBER", "0") or 0),
        }

    if errors:
        (ROOT / "errors.md").write_text("I could not save this log yet:\n\n- " + "\n- ".join(errors)
                                       + "\n\nEdit the issue to fix it; the bot will try again.", encoding="utf-8")
        sys.exit(1)

    path = ROOT / "data" / "entries.json"
    entries = [e for e in json.loads(path.read_text(encoding="utf-8")) if e["date"] != entry["date"]]
    entries.append(entry)
    entries.sort(key=lambda e: e["date"])
    path.write_text(json.dumps(entries, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    with open(os.environ.get("GITHUB_OUTPUT", os.devnull), "a", encoding="utf-8") as fh:
        fh.write(f"date={entry['date']}\nday={entry['day']}\n")
    print(f"Saved Day {entry['day']} ({entry['date']})")


if __name__ == "__main__":
    main()
