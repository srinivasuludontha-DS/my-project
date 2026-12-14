/** One aggregated training session: a section's FN or AN block on one date. */
export interface SessionAgg {
  d: string // date YYYY-MM-DD
  s: string // section, e.g. CSE-A-2028
  c: string // course (short name)
  t: string // trainer
  slot: "FN" | "AN"
  p: number // present
  a: number // absent
  h: number // scheduled hours of the session
}

export interface StudentRec {
  r: string // roll no
  n: string // name
  s: string // section
  p: number // sessions present
  tot: number // sessions marked
  lp: string | null // last date present
  ls: string | null // platform last-seen date (YYYY-MM-DD), null = never / not found
  pl: boolean // present on the latest attendance date
  pf: "active" | "never" | "missing" // platform status
}

export interface PlatformSection {
  s: string
  enrolled: number
  active: number
  never: number
  today: number
  d7: number
  d30: number
}

export interface NeverStudent {
  r: string
  n: string
  s: string
}

export interface PlanRow {
  course: string
  weeks: number
  hours: number | null
}

export interface DashboardData {
  version: 1
  generatedAt: string
  programStart: string // Monday of week 1
  attendanceFrom: string
  attendanceTo: string
  platformAsOf: string | null
  sessions: SessionAgg[]
  students: StudentRec[]
  platform: PlatformSection[]
  never: NeverStudent[]
  plan: PlanRow[]
}

export type Yop = "all" | "2028" | "2029"
