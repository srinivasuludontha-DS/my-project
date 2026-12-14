import { addDays, sectionBranch, sectionYop } from "./process"
import type { DashboardData, SessionAgg, Yop } from "./types"

export const pct = (p: number, total: number) => (total > 0 ? (p / total) * 100 : NaN)
export const fmtPct = (v: number, digits = 1) => (Number.isFinite(v) ? `${v.toFixed(digits)}%` : "—")
export const fmtNum = (v: number) => (Number.isFinite(v) ? v.toLocaleString("en-IN") : "—")
export const fmtDelta = (v: number, unit = " pts") =>
  Number.isFinite(v) ? `${v > 0 ? "+" : v < 0 ? "−" : "±"}${Math.abs(v).toFixed(1)}${unit}` : "—"

const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]
const DOW = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"]
export const fmtDate = (iso: string, withYear = false) => {
  const d = new Date(iso + "T00:00:00Z")
  return `${d.getUTCDate()} ${MON[d.getUTCMonth()]}${withYear ? " " + d.getUTCFullYear() : ""}`
}
export const fmtDay = (iso: string) => `${DOW[new Date(iso + "T00:00:00Z").getUTCDay()]}, ${fmtDate(iso)}`
export const weekday = (iso: string) => new Date(iso + "T00:00:00Z").getUTCDay()
export const monthKey = (iso: string) => iso.slice(0, 7)
export const fmtMonth = (key: string) => `${MON[+key.slice(5, 7) - 1]} ${key.slice(0, 4)}`

export function weekOf(iso: string, programStart: string) {
  const ms = new Date(iso + "T00:00:00Z").getTime() - new Date(programStart + "T00:00:00Z").getTime()
  return Math.floor(ms / (7 * 86400000)) + 1
}
export function weekRange(n: number, programStart: string) {
  const start = addDays(programStart, (n - 1) * 7)
  return { start, end: addDays(start, 6) }
}
export function weekLabel(n: number, programStart: string, long = false) {
  const { start } = weekRange(n, programStart)
  const fri = addDays(start, 4)
  return long ? `Week ${n} · ${fmtDate(start)} – ${fmtDate(fri)}` : `Week ${n}`
}

export interface SessionFilter {
  yop?: Yop
  branch?: string
  section?: string
  trainer?: string
  slot?: "all" | "FN" | "AN"
  course?: string
}

export function filterSessions(sessions: SessionAgg[], f: SessionFilter) {
  return sessions.filter(
    (s) =>
      (!f.yop || f.yop === "all" || sectionYop(s.s) === f.yop) &&
      (!f.branch || f.branch === "all" || sectionBranch(s.s) === f.branch) &&
      (!f.section || f.section === "all" || s.s === f.section) &&
      (!f.trainer || f.trainer === "all" || s.t === f.trainer) &&
      (!f.course || f.course === "all" || s.c === f.course) &&
      (!f.slot || f.slot === "all" || s.slot === f.slot),
  )
}

export interface Agg {
  key: string
  present: number
  absent: number
  marked: number
  rate: number
  sessions: number
  hours: number
  days: number
  sections: number
}

export function aggregate(sessions: SessionAgg[], keyFn: (s: SessionAgg) => string): Agg[] {
  const m = new Map<string, { p: number; a: number; n: number; h: number; d: Set<string>; sec: Set<string> }>()
  for (const s of sessions) {
    const k = keyFn(s)
    let g = m.get(k)
    if (!g) m.set(k, (g = { p: 0, a: 0, n: 0, h: 0, d: new Set(), sec: new Set() }))
    g.p += s.p
    g.a += s.a
    g.n++
    g.h += s.h
    g.d.add(s.d)
    g.sec.add(s.s)
  }
  return [...m.entries()].map(([key, g]) => ({
    key, present: g.p, absent: g.a, marked: g.p + g.a, rate: pct(g.p, g.p + g.a),
    sessions: g.n, hours: g.h, days: g.d.size, sections: g.sec.size,
  }))
}

export const total = (sessions: SessionAgg[]) => aggregate(sessions, () => "all")[0] ?? {
  key: "all", present: 0, absent: 0, marked: 0, rate: NaN, sessions: 0, hours: 0, days: 0, sections: 0,
}

/** Weeks that have data, ascending */
export function weeksIn(data: DashboardData) {
  return [...new Set(data.sessions.map((s) => weekOf(s.d, data.programStart)))].sort((a, b) => a - b)
}

/**
 * Sessions for a week, optionally limited to the weekdays the comparison week has
 * (like-for-like when the current week is still in progress).
 */
export function sessionsForWeek(data: DashboardData, sessions: SessionAgg[], week: number, weekdays?: Set<number>) {
  return sessions.filter(
    (s) => weekOf(s.d, data.programStart) === week && (!weekdays || weekdays.has(weekday(s.d))),
  )
}

export function weekdaysOf(data: DashboardData, sessions: SessionAgg[], week: number) {
  return new Set(sessions.filter((s) => weekOf(s.d, data.programStart) === week).map((s) => weekday(s.d)))
}

/** Status band for an attendance % (matches the colour guide used across the dashboard). */
export function band(rate: number): "good" | "watch" | "low" | "none" {
  if (!Number.isFinite(rate)) return "none"
  if (rate >= 80) return "good"
  if (rate >= 65) return "watch"
  return "low"
}

export const sectionsInTraining = (data: DashboardData) => new Set(data.sessions.map((s) => s.s))

export function unique<T>(xs: T[]) {
  return [...new Set(xs)]
}

export function toCsv(rows: (string | number)[][]) {
  return rows
    .map((r) => r.map((v) => {
      const s = String(v ?? "")
      return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
    }).join(","))
    .join("\n")
}

export function download(name: string, content: string, type = "text/csv") {
  const blob = new Blob([content], { type })
  const url = URL.createObjectURL(blob)
  const a = document.createElement("a")
  a.href = url
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
