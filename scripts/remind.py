"""Daily 9 PM (Nepal) check: if today's entry is missing, prepare a reminder issue
with a link to the pre-filled log form. Skips outside Day 1-30 or if already logged.
Optional: DATE=YYYY-MM-DD to test a specific day.
"""
import datetime as dt
import json
import os

from common import ROOT, day_number, form_url, load, today_npt


def out(**kv):
    with open(os.environ.get("GITHUB_OUTPUT", os.devnull), "a", encoding="utf-8") as fh:
        for k, v in kv.items():
            fh.write(f"{k}={v}\n")
    print(kv)


def main():
    cfg = load("config.json")
    date = dt.date.fromisoformat(os.environ["DATE"]) if os.environ.get("DATE") else today_npt()
    n = day_number(cfg, date)
    if not 1 <= n <= cfg["days"]:
        return out(skip="true", reason=f"Day {n} is outside the challenge")
    if any(e["date"] == date.isoformat() for e in load("entries.json")):
        return out(skip="true", reason="already logged")
    url = form_url(os.environ.get("REPO", "OWNER/REPO"), cfg, date)
    body = (f"Day {n} of {cfg['days']} ({date:%A, %d %B %Y}) is not logged yet.\n\n"
            f"**[Open today's pre-filled log →]({url})**\n\n"
            "Check each field, change what was different, write your note, tick the box and submit. "
            "This reminder closes itself once the day is saved.")
    (ROOT / "reminder.md").write_text(body, encoding="utf-8")
    out(skip="false", title=f"Reminder: log Day {n} ({date.isoformat()})")


if __name__ == "__main__":
    main()
