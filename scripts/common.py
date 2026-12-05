"""Shared helpers: Nepal date, day numbers and routine pre-fill.

The pre-fill only suggests values. Nothing is saved until the owner
confirms the entry through the "Daily log" issue form.
"""
import datetime as dt
import json
import pathlib
import urllib.parse

ROOT = pathlib.Path(__file__).resolve().parent.parent
NPT = dt.timezone(dt.timedelta(hours=5, minutes=45))
WEEKDAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"]


def load(name):
    return json.loads((ROOT / "data" / name).read_text(encoding="utf-8"))


def today_npt():
    return dt.datetime.now(NPT).date()


def day_number(cfg, date):
    start = dt.date.fromisoformat(cfg["start_date"])
    return (date - start).days + 1


def weekday(date):
    return WEEKDAYS[date.weekday()]


def prefill(cfg, date):
    wd = weekday(date)
    r = cfg["routine"][wd]
    c = cfg["commute"]["workday" if r["workday"] else "holiday"]
    meat_yes = r["meat"].lower().startswith("yes")
    dinner = "rice with " + r["meat"].split("—")[-1].strip() + " curry" if meat_yes else "dal bhat with seasonal vegetables"
    lunch = "dal bhat (office canteen)" if r["workday"] else "home lunch"
    meals = f"Breakfast: {cfg['breakfast']}\nLunch: {lunch}\nDinner: {dinner}"
    if wd == "Friday":
        progress = "Meat-free Friday (was a meat day before the challenge). Power-off routine at home."
    elif meat_yes:
        progress = "Meat day (one of the 2 allowed). Power-off routine at home."
    else:
        progress = "No meat today. Power-off routine at home."
    return {
        "date": date.isoformat(),
        "meals": meals,
        "meat": r["meat"],
        "eggs": "2",
        "commute": c["text"],
        "travel_min": str(c["travel_min"]),
        "km": str(c["km"]),
        "trip": "",
        "gym_type": r["gym_type"],
        "gym_min": str(r["gym_min"]),
        "screen_hours": str(r["screen_hours"]),
        "power": cfg["power_default"],
        "progress": progress,
    }


def form_url(repo, cfg, date):
    params = {"template": "daily-log.yml", "title": f"Log: {date.isoformat()}"}
    params.update({k: v for k, v in prefill(cfg, date).items() if v != ""})
    return f"https://github.com/{repo}/issues/new?" + urllib.parse.urlencode(params, quote_via=urllib.parse.quote)
