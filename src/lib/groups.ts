import { sectionBranch, sectionYop } from "./process"
import { pct, weekOf } from "./metrics"
import type { DashboardData, SessionAgg, Yop } from "./types"

export type Level = "year" | "branch" | "section"

export const LEVEL_LABEL: Record<Level, string> = { year: "Year-wise", branch: "Branch-wise", section: "Section-wise" }

/** Group key for a section at a level. Branch keys keep the year, because CSE 2028 and CSE 2029 are different courses. */
export function groupOf(section: string, level: Level) {
  const y = sectionYop(section)
  if (level === "year") return y
  if (level === "branch") return `${y}|${sectionBranch(section)}`
  return section
}

export function splitKey(key: string, level: Level) {
  if (level === "year") return { year: key, branch: "", section: "" }
  if (level === "branch") {
    const [year, branch] = key.split("|")
    return { year, branch, section: "" }
  }
  return { year: sectionYop(key), branch: sectionBranch(key), section: key }
}

export function sortKeys(keys: string[], level: Level) {
  return [...keys].sort((a, b) => {
    const A = splitKey(a, level)
    const B = splitKey(b, level)
    return A.year.localeCompare(B.year) || A.branch.localeCompare(B.branch) || A.section.localeCompare(B.section)
  })
}

export const inYop = (section: string, yop: Yop) => yop === "all" || sectionYop(section) === yop

/** Students in training per group (from the attendance roster). */
export function studentCounts(data: DashboardData, level: Level, yop: Yop) {
  const m = new Map<string, number>()
  for (const s of data.students) {
    if (!inYop(s.s, yop)) continue
    const k = groupOf(s.s, level)
    m.set(k, (m.get(k) ?? 0) + 1)
  }
  return m
}

/** Weeks with data, and whether the latest one is still running (fewer than 5 training days and it is the current week). */
export function weekInfo(data: DashboardData) {
  const weeks = [...new Set(data.sessions.map((s) => weekOf(s.d, data.programStart)))].sort((a, b) => a - b)
  const last = weeks[weeks.length - 1]
  const lastDays = new Set(data.sessions.filter((s) => weekOf(s.d, data.programStart) === last).map((s) => s.d)).size
  const inProgress = lastDays < 5
  const completed = inProgress ? weeks.slice(0, -1) : weeks
  return {
    weeks,
    current: last,
    currentDays: lastDays,
    inProgress,
    /** latest fully completed week, and the one before it (for "change") */
    lastDone: completed[completed.length - 1] ?? null,
    prevDone: completed[completed.length - 2] ?? null,
  }
}

/** Attendance % per group per week: Map<groupKey, Map<week, rate>> */
export function weeklyRates(data: DashboardData, sessions: SessionAgg[], level: Level) {
  const acc = new Map<string, Map<number, { p: number; m: number }>>()
  for (const s of sessions) {
    const k = groupOf(s.s, level)
    const w = weekOf(s.d, data.programStart)
    const g = acc.get(k) ?? new Map()
    const c = g.get(w) ?? { p: 0, m: 0 }
    c.p += s.p
    c.m += s.p + s.a
    g.set(w, c)
    acc.set(k, g)
  }
  const out = new Map<string, Map<number, number>>()
  for (const [k, g] of acc) out.set(k, new Map([...g].map(([w, c]) => [w, pct(c.p, c.m)])))
  return out
}

export function overallRate(sessions: SessionAgg[]) {
  let p = 0
  let m = 0
  for (const s of sessions) {
    p += s.p
    m += s.p + s.a
  }
  return pct(p, m)
}

/** Platform login status per group, for every 2028/2029 student on the platform (whether or not their section is in training). */
export function platformByGroup(data: DashboardData, level: Level, yop: Yop) {
  const m = new Map<string, { students: number; active: number; never: number }>()
  for (const p of data.platform) {
    if (!inYop(p.s, yop)) continue
    const k = groupOf(p.s, level)
    const g = m.get(k) ?? { students: 0, active: 0, never: 0 }
    g.students += p.enrolled
    g.active += p.active
    g.never += p.never
    m.set(k, g)
  }
  return m
}

/** Weeks completed per section (training days held, capped at the plan) and the course it belongs to. */
export function sectionProgress(data: DashboardData, sessions: SessionAgg[]) {
  const planBy = new Map(data.plan.map((p) => [p.course, p.weeks]))
  const m = new Map<string, { course: string; days: Set<string>; last: string }>()
  for (const s of sessions) {
    const g = m.get(s.s) ?? { course: s.c, days: new Set<string>(), last: s.d }
    g.days.add(s.d)
    if (s.d > g.last) g.last = s.d
    m.set(s.s, g)
  }
  return new Map(
    [...m].map(([sec, g]) => {
      const planned = planBy.get(g.course) ?? 10
      const done = Math.min(g.days.size, planned)
      return [sec, { course: g.course, done, planned, progress: (done / planned) * 100, last: g.last }]
    }),
  )
}

export function progressByGroup(data: DashboardData, sessions: SessionAgg[], level: Level) {
  const secs = sectionProgress(data, sessions)
  const m = new Map<string, { courses: Set<string>; done: number; planned: number; progress: number; n: number }>()
  for (const [sec, p] of secs) {
    const k = groupOf(sec, level)
    const g = m.get(k) ?? { courses: new Set<string>(), done: 0, planned: 0, progress: 0, n: 0 }
    g.courses.add(p.course)
    g.done += p.done
    g.planned += p.planned
    g.progress += p.progress
    g.n++
    m.set(k, g)
  }
  return new Map(
    [...m].map(([k, g]) => [k, { courses: [...g.courses], weeksDone: g.done / g.n, weeksPlanned: g.planned / g.n, progress: g.progress / g.n }]),
  )
}

/** Group keys that have training classes. */
export function trainingGroups(data: DashboardData, level: Level) {
  return new Set(data.sessions.map((s) => groupOf(s.s, level)))
}
