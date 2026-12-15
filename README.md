# Anurag University · Skilling Program Dashboard

React + shadcn/ui (Vite, Tailwind v4) dashboard for the ByteXL × Anurag University skilling program,
deployed on **ByteXL Nimbus**.

Pages (each with a Year-wise / Branch-wise / Section-wise switch and a 2028 / 2029 batch filter):
Summary · Weekly Attendance (all weeks side by side, Download + Print) · Platform Usage (logged in vs
not logged in, list of students not logged in) · Syllabus Progress (weeks completed of the 10-week plan) ·
Update Data.

## Run it
```bash
npm install
npm start          # builds the site, then starts the dashboard server on port 5173
```
Open http://localhost:5173 (in a Nimbus workspace: the `/proxy/5173/` link).
The terminal prints the **admin password** used to publish data.

### Admin password
- Set your own with the `ADMIN_PASSWORD` environment variable, e.g. `ADMIN_PASSWORD=MySecret123 npm start`
  (or in Nimbus' environment settings for the deployment).
- If it is not set, a password is generated on first start and saved in `storage/admin-password.txt`
  (also printed in the server log).

## Updating the data (everyone sees it immediately)
1. Open the dashboard → upload icon (top right) → enter the admin password.
2. Drop the 3 exports: detailed attendance, active students (1 month), inactive students (1 month)
   (optionally `syllabus-plan.csv`).
3. Click **Publish for everyone**. Anyone who opens or refreshes the dashboard sees the new data.

Published data is saved in `storage/` (the last 15 versions are kept in `storage/history/`).
**`storage/` must be on persistent storage** in Nimbus (mount a volume at `/app/storage`), otherwise a
redeploy/restart falls back to the data bundled in `public/data/dashboard-data.json`.

## Deploying on Nimbus
The `Dockerfile` builds the site and runs `node server/index.mjs` on port **5173** (change with `PORT`).
Settings: `PORT`, `ADMIN_PASSWORD`, `DATA_DIR` (default `/app/storage`).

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
