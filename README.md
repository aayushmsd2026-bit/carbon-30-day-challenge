# My Carbon Footprint: 30-Day Challenge

> **Simulated case study.** Every entry (`"simulated": true` in `data/entries.json`) is an emulation of the persona, not a real diary, and the site labels them. Days 1–18 were written by hand. From Day 19, `scripts/generate.py` runs every night at 9:00 PM Nepal time through `.github/workflows/daily.yml`. It adds that day's entry using the routine rules, a date-seeded random choice and `data/note_pool.json`, then stops after Day 30 (16 Dec 2026). The daily log form still works if you want to replace a day by hand.

The daily journal for my EDSD 512 assignment (Kathmandu University). It runs from 17 November to 16 December 2026.

**How entries work:** every day is pre-filled from my usual routine. I check it, change anything that was different, and write the journal note myself. Then I submit. Nothing is saved until I confirm it, so the site shows a real record. Days logged after their date get a "Logged later" tag.

My two changes:
1. Meat 3 days → 2 days a week. Friday is now meat-free.
2. Switch off unused power at home: lights, chargers, TV and Wi-Fi at night.

## What's inside

| Path | What it does |
|---|---|
| `index.html`, `styles.css` | The page. Plain HTML/CSS/JS, no build step. |
| `model.js` | All the maths: WWF calculator factors, the food estimate (Poore & Nemecek 2018 via Our World in Data) and the numbers measured from the diary |
| `story.js` | The interactive part: quiz, three changes scored, before/after, simulator, receipt, beyond carbon (land and water), time vs carbon, day chart, weekly table, levers, brief checklist |
| `charts.js` | “The month in charts”: 11 plain-SVG charts (benchmarks, donut, calculator vs estimate, screen time, gym, meat per week, meter, food by item, commute, average day, plastic bags) |
| `app.js` | Progress bar, calendar, diary cards with filters, reflection |
| `data/reflection.json` | The written reflection (some lines fill in from the data) |
| `data/config.json` | Challenge settings, my routine (used for pre-fill), my two changes, household, footprint results |
| `data/entries.json` | Confirmed daily entries (starts empty) |
| `.github/ISSUE_TEMPLATE/daily-log.yml` | The daily log form |
| `scripts/add_entry.py` | Checks a submitted log and saves it to `entries.json` |
| `scripts/generate.py` | Writes one simulated entry for a day (rules, date-seeded randomness, note pool) |
| `data/note_pool.json` | Journal notes the generator picks from, without repeating |
| `.github/workflows/save-log.yml` | Runs when I submit a log: saves it, commits, pushes and closes the issue |
| `.github/workflows/daily.yml` | Runs at 9:00 PM Nepal time (15:15 UTC). Adds that day's entry, commits and pushes. It skips days that already have an entry and stops after Day 30. It can also be run by hand. |

No paid APIs and no secrets. It uses only the built-in `GITHUB_TOKEN`.

## Setup (about 10 minutes)

1. **Create the repo.** On GitHub, click **New repository**. Name it e.g. `carbon-30-day-challenge`, make it **Public** (free GitHub Pages needs this) and click **Create**.
2. **Upload the files.** Click **uploading an existing file**. Drag in *everything inside* this folder, including the hidden `.github` folder. On a Mac, press `Cmd + Shift + .` in Finder to see it. Then click **Commit changes**.
   - Or use Terminal: `git init && git add . && git commit -m "Initial site" && git branch -M main && git remote add origin https://github.com/<you>/carbon-30-day-challenge.git && git push -u origin main`
3. **Let workflows push.** Go to **Settings → Actions → General → Workflow permissions**, choose **Read and write permissions** and click **Save**.
4. **Turn on GitHub Pages.** Go to **Settings → Pages → Build and deployment**. Set Source to **Deploy from a branch** and Branch to **main**, folder **/ (root)**. Click **Save**. After 1–2 minutes the site is at `https://<you>.github.io/carbon-30-day-challenge/`.
5. **Check Issues is on.** In **Settings → General → Features**, keep **Issues** ticked.
6. **Test the nightly job.** Go to **Actions → Daily entry (9 PM Nepal) → Run workflow**. It adds today's entry if it is missing.

## Daily use

- Entries are added automatically at 9 PM. To replace a day by hand, tap **Log today** (or a day in the calendar) and submit the form.
- The form opens pre-filled. Fix anything that was different, write 3–5 sentences, tick the box and click **Submit new issue**.
- Within about a minute the bot saves it, closes the issue and the site updates.
- **To fix an entry:** edit the closed issue. The bot saves the new version.
- **Missed days (including Days 1–19):** tap a grey day in the calendar. Its form opens pre-filled for that date. Fill it in honestly from memory, notes or photos. It will be tagged "Logged later".
- On a trip day, write the place in **Trip place** and change the commute, km and time.

Only logs I open myself are saved. Issues from anyone else are ignored.

## At the end (Day 30)

Run the WWF calculator again with the same household assumptions. Then add the result in `data/config.json`:

```json
"final": { "total": 5.4 }
```

Use your own number in place of 5.4. Add the new screenshot to `assets/` too. The overview will then show start and end side by side.
