# Anurag University · Skilling Program Dashboard

React + shadcn/ui (Vite, Tailwind v4) dashboard for the ByteXL × Anurag University skilling program,
deployed on **ByteXL Nimbus**.

Pages (each with a Year-wise / Branch-wise / Section-wise switch and a 2028 / 2029 batch filter):
Summary · Weekly Attendance (all weeks side by side, Download + Print) · Platform Usage (logged in vs
not logged in, list of students not logged in) · Syllabus Progress (weeks completed of the 10-week plan) ·
Update Data.

## Run locally
```bash
npm install
npm run dev
```

## Updating the data (every day / week)
The site is static (see Dockerfile), so the numbers everyone sees come from
`public/data/dashboard-data.json`.

**Option A – in the browser (no tools needed)**
1. Open the dashboard → **Update Data**.
2. Drop the 3 exports: detailed attendance, active students (1 month), inactive students (1 month).
   Optionally add `syllabus-plan.csv`.
3. Click **Build dashboard** – your browser shows the new numbers immediately.
4. Click **Download dashboard-data.json**, replace `public/data/dashboard-data.json` in this project,
   commit and redeploy on Nimbus. Everyone now sees the new data.

**Option B – terminal**
```bash
# put the files in data-input/ as attendance.csv, active.csv, inactive.csv (+ syllabus-plan.csv)
npm run data      # writes public/data/dashboard-data.json
```
Then commit and redeploy.

## How numbers are calculated
- **Attendance %** = present check-ins ÷ marked check-ins (each FN / AN session counts separately).
- **Weeks** run Monday–Sunday from the first training Monday (30 Nov 2026 = Week 1). The running week is
  shown as "so far"; "Change" compares the last two completed weeks.
- **Platform** figures cover students in sections that have training sessions, for YOP 2028 and 2029.
  "Active" = logged in within the last 30 days (from the active-students export).
- **Syllabus progress** = training days held per section ÷ planned weeks (default 10, set per course in
  `data-input/syllabus-plan.csv`).

## Privacy note
`dashboard-data.json` includes student names and roll numbers (no emails or phone numbers).
Anyone with the deployed link can see them, so share the link only with the intended audience.
