/**
 * Builds public/data/dashboard-data.json from the platform exports.
 *
 *   1. Put the latest exports in data-input/ :
 *        attendance.csv   (Detailed attendance export)
 *        active.csv       (Active students – 1 month)
 *        inactive.csv     (Inactive students – 1 month)
 *        syllabus-plan.csv (optional: Course, Planned Weeks, Planned Hours)
 *   2. npm run data
 *   3. Commit + redeploy on Nimbus.
 *
 * The in-app "Update Data" page does the same thing in the browser.
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs"
import { resolve } from "node:path"
import { buildDashboardData, parseCsv } from "../src/lib/process.ts"

const dir = resolve(process.argv[2] ?? "data-input")
const read = (f: string) => {
  const p = resolve(dir, f)
  if (!existsSync(p)) return null
  return parseCsv(readFileSync(p, "utf8"))
}

const attendance = read("attendance.csv")
const active = read("active.csv")
const inactive = read("inactive.csv")
if (!attendance || !active || !inactive) {
  console.error(`Missing files in ${dir}. Need attendance.csv, active.csv and inactive.csv.`)
  process.exit(1)
}
const data = buildDashboardData({ attendance, active, inactive, plan: read("syllabus-plan.csv") ?? undefined })
const out = resolve("public/data/dashboard-data.json")
writeFileSync(out, JSON.stringify(data))
console.log(
  `Wrote ${out}\n  attendance ${data.attendanceFrom} → ${data.attendanceTo}, ${data.sessions.length} sessions, ` +
    `${data.students.length} students, platform as of ${data.platformAsOf}`,
)
