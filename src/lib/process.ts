import Papa from "papaparse"
import type { DashboardData, NeverStudent, PlanRow, PlatformSection, SessionAgg, StudentRec } from "./types"

/** Training batches tracked by this dashboard (YOP). Platform rows from other years are ignored. */
export const TRACKED_YOPS = ["2028", "2029"]
export const DEFAULT_PLAN_WEEKS = 10

type Row = Record<string, string>

export function parseCsv(text: string): Row[] {
  const res = Papa.parse<Row>(text.replace(/^﻿/, ""), {
    header: true,
    skipEmptyLines: true,
    transformHeader: (h) => h.trim(),
  })
  return res.data
}

export type CsvKind = "attendance" | "active" | "inactive" | "plan" | "unknown"

/** Works out which export a CSV is from its headers / contents. */
export function detectKind(rows: Row[], fileName = ""): CsvKind {
  if (!rows.length) return "unknown"
  const cols = Object.keys(rows[0])
  if (cols.includes("Attendance Status")) return "attendance"
  if (cols.some((c) => /planned/i.test(c))) return "plan"
  if (cols.includes("Last Seen")) {
    if (/inactive/i.test(fileName)) return "inactive"
    if (/active/i.test(fileName)) return "active"
    const never = rows.filter((r) => /never/i.test(r["Last Seen"] ?? "")).length
    return never > rows.length / 2 ? "inactive" : "active"
  }
  return "unknown"
}

export const shortCourse = (c: string) =>
  c.replace(/^AnuragU\s*-\s*/i, "").replace(/^20\d\d\s*-\s*/, "").trim()

export const sectionYop = (s: string) => s.match(/(\d{4})$/)?.[1] ?? ""
export const sectionBranch = (s: string) => s.split("-").slice(0, -2).join("-") || s

const pad = (n: number) => String(n).padStart(2, "0")

/** "30-11-2026" -> "2026-11-30" */
function ddmmyyyy(d: string): string {
  const m = d.trim().match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$/)
  return m ? `${m[3]}-${pad(+m[2])}-${pad(+m[1])}` : d.trim()
}

const MONTHS: Record<string, number> = {
  january: 1, february: 2, march: 3, april: 4, may: 5, june: 6,
  july: 7, august: 8, september: 9, october: 10, november: 11, december: 12,
}

/** "14 December 2026 at 8:54 pm" -> "2026-12-14"; "Never" -> null */
function lastSeenDate(v: string | undefined): string | null {
  if (!v) return null
  const m = v.trim().match(/^(\d{1,2})\s+([A-Za-z]+)\s+(\d{4})/)
  if (!m) return null
  const mo = MONTHS[m[2].toLowerCase()]
  return mo ? `${m[3]}-${pad(mo)}-${pad(+m[1])}` : null
}

/** "09:00 AM" -> minutes after midnight */
function clock(v: string): number | null {
  const m = v.trim().match(/^(\d{1,2}):(\d{2})\s*([AP]M)?$/i)
  if (!m) return null
  let h = +m[1] % 12
  if (m[3]?.toUpperCase() === "PM") h += 12
  return h * 60 + +m[2]
}

/** Session start/end in minutes, repairing AM/PM slips seen in the export (e.g. "01:20 AM" start, "11:45 PM" end). */
function sessionWindow(start: string, end: string) {
  let s = clock(start) ?? 9 * 60
  let e = clock(end) ?? s + 60
  if (s < 7 * 60) s += 12 * 60 // 01:20 AM -> 01:20 PM
  if (e >= 20 * 60 && e - 12 * 60 > s) e -= 12 * 60 // 11:45 PM -> 11:45 AM
  if (e <= s) e += 12 * 60
  const hours = Math.min(Math.max((e - s) / 60, 0), 8)
  return { slot: (s < 12 * 60 ? "FN" : "AN") as "FN" | "AN", hours: Math.round(hours * 100) / 100 }
}

export function addDays(iso: string, n: number): string {
  const d = new Date(iso + "T00:00:00Z")
  d.setUTCDate(d.getUTCDate() + n)
  return d.toISOString().slice(0, 10)
}

export function mondayOf(iso: string): string {
  const d = new Date(iso + "T00:00:00Z")
  const dow = (d.getUTCDay() + 6) % 7
  return addDays(iso, -dow)
}

export interface BuildInput {
  attendance: Row[]
  active: Row[]
  inactive: Row[]
  plan?: Row[]
  previousPlan?: PlanRow[]
}

export function buildDashboardData(input: BuildInput): DashboardData {
  const { attendance, active, inactive } = input
  if (!attendance.length) throw new Error("The attendance file has no rows.")

  // ---- platform (active / inactive exports) ----
  const platformByEmail = new Map<string, { ls: string | null; pf: "active" | "never" }>()
  const platformRows: { s: string; ls: string | null; pf: "active" | "never"; n: string; r: string }[] = []
  let platformAsOf: string | null = null
  const ingest = (rows: Row[], pf: "active" | "never") => {
    for (const r of rows) {
      const email = (r["Student Email"] ?? "").trim().toLowerCase()
      const s = (r["Batch"] ?? "").trim()
      const ls = pf === "active" ? lastSeenDate(r["Last Seen"]) : null
      if (ls && (!platformAsOf || ls > platformAsOf)) platformAsOf = ls
      if (email) platformByEmail.set(email, { ls, pf })
      if (TRACKED_YOPS.includes(sectionYop(s)))
        platformRows.push({ s, ls, pf, n: (r["Student Name"] ?? "").trim(), r: email.split("@")[0].toUpperCase() })
    }
  }
  ingest(active, "active")
  ingest(inactive, "never")

  const platMap = new Map<string, PlatformSection>()
  const asOf = platformAsOf as string | null
  for (const p of platformRows) {
    let ps = platMap.get(p.s)
    if (!ps) platMap.set(p.s, (ps = { s: p.s, enrolled: 0, active: 0, never: 0, today: 0, d7: 0, d30: 0 }))
    ps.enrolled++
    if (p.pf === "never") ps.never++
    else {
      ps.active++
      if (p.ls && asOf) {
        if (p.ls === asOf) ps.today++
        else if (p.ls > addDays(asOf, -7)) ps.d7++
        else ps.d30++
      } else ps.d30++
    }
  }
  const never: NeverStudent[] = platformRows
    .filter((p) => p.pf === "never")
    .map((p) => ({ r: p.r, n: p.n, s: p.s }))
    .sort((a, b) => a.s.localeCompare(b.s) || a.n.localeCompare(b.n))

  // ---- attendance ----
  const sessMap = new Map<string, SessionAgg>()
  const stuMap = new Map<string, StudentRec & { email: string; dates: Set<string> }>()
  let from = "9999-99-99"
  let to = "0000-00-00"
  for (const r of attendance) {
    const d = ddmmyyyy(r["Date"] ?? "")
    const s = (r["Batch"] ?? "").trim()
    if (!d || !s) continue
    if (d < from) from = d
    if (d > to) to = d
    const { slot, hours } = sessionWindow(r["Session Start Time"] ?? "", r["Session End Time"] ?? "")
    const course = shortCourse(r["Course"] ?? "")
    const trainer = (r["Educator Name"] ?? "").replace(/\s+/g, " ").trim()
    const present = /^present$/i.test((r["Attendance Status"] ?? "").trim())
    const key = `${d}|${s}|${slot}|${trainer}`
    let sa = sessMap.get(key)
    if (!sa) sessMap.set(key, (sa = { d, s, c: course, t: trainer, slot, p: 0, a: 0, h: hours }))
    if (present) sa.p++
    else sa.a++
    sa.h = Math.max(sa.h, hours)

    const email = (r["Email"] ?? "").trim().toLowerCase()
    const roll = (r["Roll No"] ?? "").trim().toUpperCase()
    const id = email || roll
    let st = stuMap.get(id)
    if (!st) {
      const plat = platformByEmail.get(email)
      stuMap.set(id, (st = {
        r: roll, n: (r["Student Name"] ?? "").trim(), s, p: 0, tot: 0, lp: null,
        ls: plat?.ls ?? null, pl: false, pf: plat?.pf ?? "missing", email, dates: new Set(),
      }))
    }
    st.tot++
    if (present) {
      st.p++
      st.dates.add(d)
      if (!st.lp || d > st.lp) st.lp = d
    }
  }
  const students: StudentRec[] = [...stuMap.values()].map(({ email: _e, dates, ...rest }) => ({
    ...rest,
    pl: dates.has(to),
  }))

  // ---- plan (training progress targets) ----
  const courses = [...new Set([...sessMap.values()].map((x) => x.c))].sort()
  const planIn = new Map<string, PlanRow>()
  for (const p of input.previousPlan ?? []) planIn.set(p.course, p)
  for (const r of input.plan ?? []) {
    const course = shortCourse(r["Course"] ?? "")
    if (!course) continue
    const weeks = parseFloat(r["Planned Weeks"] ?? "")
    const hours = parseFloat(r["Planned Hours"] ?? "")
    planIn.set(course, {
      course,
      weeks: Number.isFinite(weeks) && weeks > 0 ? weeks : DEFAULT_PLAN_WEEKS,
      hours: Number.isFinite(hours) && hours > 0 ? hours : null,
    })
  }
  const plan: PlanRow[] = courses.map((c) => planIn.get(c) ?? { course: c, weeks: DEFAULT_PLAN_WEEKS, hours: null })

  return {
    version: 1,
    generatedAt: new Date().toISOString(),
    programStart: mondayOf(from),
    attendanceFrom: from,
    attendanceTo: to,
    platformAsOf: asOf,
    sessions: [...sessMap.values()].sort((a, b) => a.d.localeCompare(b.d) || a.s.localeCompare(b.s)),
    students,
    platform: [...platMap.values()].sort((a, b) => a.s.localeCompare(b.s)),
    never,
    plan,
  }
}
