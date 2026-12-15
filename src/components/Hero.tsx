import { BookOpen, LayoutGrid, MonitorSmartphone, Users } from "lucide-react"
import { fmtNum } from "@/lib/metrics"

interface Props {
  week: number
  totalWeeks: number
  inProgress: boolean
  students: number
  platformStudents: number
  sections: number
  courses: number
  attendance: number
  startLabel: string
}

/** Attendance ring */
function Ring({ value }: { value: number }) {
  const r = 52
  const c = 2 * Math.PI * r
  const v = Number.isFinite(value) ? Math.max(0, Math.min(100, value)) : 0
  return (
    <div className="relative grid size-[150px] place-items-center">
      <svg viewBox="0 0 128 128" className="absolute inset-0 -rotate-90">
        <defs>
          <linearGradient id="ringGrad" x1="0" x2="1" y1="0" y2="1">
            <stop offset="0%" stopColor="#5fd3ff" />
            <stop offset="100%" stopColor="#1fa2f2" />
          </linearGradient>
        </defs>
        <circle cx="64" cy="64" r={r} fill="none" stroke="rgba(255,255,255,0.12)" strokeWidth="11" />
        <circle
          cx="64" cy="64" r={r} fill="none" stroke="url(#ringGrad)" strokeWidth="11" strokeLinecap="round"
          strokeDasharray={c} strokeDashoffset={c * (1 - v / 100)}
          style={{ transition: "stroke-dashoffset 1.2s cubic-bezier(.2,.8,.2,1)" }}
        />
      </svg>
      <div className="text-center">
        <p className="text-[34px] font-semibold leading-none tracking-tight tabular">{Math.round(v)}%</p>
        <p className="mt-1 text-[11px] text-white/70">attendance</p>
      </div>
    </div>
  )
}

export function Hero({ week, totalWeeks, inProgress, students, platformStudents, sections, courses, attendance, startLabel }: Props) {
  return (
    <section className="print-break relative overflow-hidden rounded-3xl bg-[#1d2347] text-white shadow-xl shadow-[#1d2347]/20">
      {/* decoration */}
      <div className="pointer-events-none absolute inset-0">
        <div className="absolute -left-24 -top-24 size-80 rounded-full bg-[#be1e2d] opacity-35 blur-3xl" />
        <div className="absolute -bottom-32 right-10 size-96 rounded-full bg-[#1fa2f2] opacity-30 blur-3xl" />
        <div className="absolute right-1/3 top-0 size-64 rounded-full bg-[#f06d37] opacity-15 blur-3xl" />
        <div
          className="absolute inset-0 opacity-[0.07]"
          style={{ backgroundImage: "radial-gradient(#fff 1px, transparent 1px)", backgroundSize: "22px 22px" }}
        />
      </div>

      <div className="relative grid gap-8 p-7 sm:p-9 lg:grid-cols-[1fr_auto] lg:items-center">
        <div>
          <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-white/85">
            <span className="size-1.5 rounded-full bg-[#5fd3ff]" />
            Anurag University × ByteXL
          </span>
          <h1 className="mt-4 text-3xl font-semibold leading-tight tracking-tight sm:text-[40px]">
            Technical Skilling Program
          </h1>
          <p className="mt-2 max-w-xl text-[15px] text-white/70">
            2028 &amp; 2029 batches · training started {startLabel}
          </p>

          {/* 10-week timeline */}
          <div className="mt-7 max-w-xl">
            <div className="mb-2 flex items-baseline justify-between text-[13px]">
              <span className="text-white/70">Program timeline</span>
              <span className="font-semibold">
                Week {week} <span className="font-normal text-white/60">of {totalWeeks}</span>
              </span>
            </div>
            <div className="flex gap-1.5">
              {Array.from({ length: totalWeeks }, (_, i) => {
                const n = i + 1
                const done = n < week || (n === week && !inProgress)
                const current = n === week && inProgress
                return (
                  <div key={n} className="relative h-2.5 flex-1 overflow-hidden rounded-full bg-white/12">
                    {done && <div className="absolute inset-0 rounded-full bg-gradient-to-r from-[#5fd3ff] to-[#1fa2f2]" />}
                    {current && <div className="absolute inset-y-0 left-0 w-1/2 animate-pulse rounded-full bg-[#5fd3ff]" />}
                  </div>
                )
              })}
            </div>
          </div>

          <div className="mt-7 flex flex-wrap gap-3">
            {[
              { icon: <Users />, value: fmtNum(students), label: "Students in training" },
              { icon: <MonitorSmartphone />, value: fmtNum(platformStudents), label: "Students on platform" },
              { icon: <LayoutGrid />, value: fmtNum(sections), label: "Sections" },
              { icon: <BookOpen />, value: fmtNum(courses), label: "Courses" },
            ].map((s) => (
              <div key={s.label} className="flex items-center gap-3 rounded-2xl border border-white/10 bg-white/[0.07] px-4 py-3 backdrop-blur">
                <span className="grid size-9 place-items-center rounded-xl bg-white/10 text-[#5fd3ff] [&_svg]:size-[18px]">{s.icon}</span>
                <div>
                  <p className="text-xl font-semibold leading-none tabular">{s.value}</p>
                  <p className="mt-1 text-[11px] text-white/60">{s.label}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="flex flex-col items-center gap-2 justify-self-center rounded-3xl border border-white/10 bg-white/[0.06] px-8 py-6 backdrop-blur">
          <Ring value={attendance} />
          <p className="text-[12px] text-white/70">Overall since 30 Nov</p>
        </div>
      </div>
    </section>
  )
}
