import { useMemo, type ReactNode } from "react"
import { Bar, BarChart, CartesianGrid, LabelList, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts"
import { useData, useStore } from "@/lib/store"
import { filterSessions, fmtDate, fmtNum, fmtPct, pct, weekOf } from "@/lib/metrics"
import { sectionYop } from "@/lib/process"
import {
  overallRate, platformByGroup, progressByGroup, sortKeys, splitKey, studentCounts, weekInfo, weeklyRates,
} from "@/lib/groups"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Progress } from "@/components/ui/progress"
import { Hero } from "@/components/Hero"
import { Badge } from "@/components/ui/badge"
import { CalendarCheck2, CalendarClock, MonitorCheck, BookOpenCheck } from "lucide-react"
import { BandLegend, ChartTip, Delta, KpiTile, Rate, SeriesKey, YOP_HEX, axisProps } from "@/components/shared"

export default function Summary() {
  const data = useData()
  const { yop } = useStore()
  const info = useMemo(() => weekInfo(data), [data])
  const years = yop === "all" ? ["2028", "2029"] : [yop]

  const v = useMemo(() => {
    const sessions = filterSessions(data.sessions, { yop })
    const byWeek = (w: number | null, ss = sessions) => (w ? overallRate(ss.filter((s) => weekOf(s.d, data.programStart) === w)) : NaN)
    const students = studentCounts(data, "year", yop)
    const plat = platformByGroup(data, "year", yop)
    const prog = progressByGroup(data, sessions, "year")
    const totalStudents = [...students.values()].reduce((a, b) => a + b, 0)
    const platT = [...plat.values()].reduce((a, p) => ({ s: a.s + p.students, a: a.a + p.active }), { s: 0, a: 0 })

    const yearCards = years.map((y) => {
      const ys = sessions.filter((s) => sectionYop(s.s) === y)
      const p = plat.get(y)
      return {
        year: y,
        students: students.get(y) ?? 0,
        last: byWeek(info.lastDone, ys),
        prev: byWeek(info.prevDone, ys),
        current: info.inProgress ? byWeek(info.current, ys) : NaN,
        platform: p ? pct(p.active, p.students) : NaN,
        platStudents: p?.students ?? 0,
        platActive: p?.active ?? 0,
        progress: prog.get(y)?.progress ?? NaN,
        weeksDone: prog.get(y)?.weeksDone ?? 0,
      }
    })

    const chart = info.weeks.map((w) => {
      const row: Record<string, string | number> = {
        week: w === info.current && info.inProgress ? `Week ${w} (so far)` : `Week ${w}`,
      }
      for (const y of years) {
        const r = byWeek(w, sessions.filter((s) => sectionYop(s.s) === y))
        if (Number.isFinite(r)) row[y] = Math.round(r)
      }
      return row
    })

    // branch-wise snapshot
    const rates = weeklyRates(data, sessions, "branch")
    const bStudents = studentCounts(data, "branch", yop)
    const bPlat = platformByGroup(data, "branch", yop)
    const bProg = progressByGroup(data, sessions, "branch")
    const branches = sortKeys([...new Set([...rates.keys(), ...bPlat.keys()])], "branch").map((k) => {
      const r = rates.get(k) ?? new Map<number, number>()
      const p = bPlat.get(k)
      return {
        k,
        ...splitKey(k, "branch"),
        students: bStudents.get(k) ?? 0,
        training: rates.has(k),
        platStudents: p?.students ?? 0,
        last: info.lastDone ? r.get(info.lastDone) ?? NaN : NaN,
        prev: info.prevDone ? r.get(info.prevDone) ?? NaN : NaN,
        platform: p ? pct(p.active, p.students) : NaN,
        progress: bProg.get(k)?.progress ?? NaN,
      }
    })

    const progT = [...prog.values()]
    return {
      overall: overallRate(sessions),
      courses: new Set(sessions.map((s) => s.c)).size,
      progress: progT.length ? progT.reduce((a, p) => a + p.progress, 0) / progT.length : NaN,
      weeksDone: progT.length ? progT.reduce((a, p) => a + p.weeksDone, 0) / progT.length : 0,
      totalStudents,
      sections: new Set(sessions.map((s) => s.s)).size,
      last: byWeek(info.lastDone),
      prev: byWeek(info.prevDone),
      current: info.inProgress ? byWeek(info.current) : NaN,
      platform: pct(platT.a, platT.s),
      platNot: platT.s - platT.a,
      platStudents: platT.s,
      platActive: platT.a,
      yearCards,
      chart,
      branches,
    }
  }, [data, yop, info]) // eslint-disable-line react-hooks/exhaustive-deps

  const lastLabel = info.lastDone ? `Week ${info.lastDone}` : "Last week"

  return (
    <div>
      <Hero
        week={info.current}
        totalWeeks={10}
        inProgress={info.inProgress}
        students={v.totalStudents}
        platformStudents={v.platStudents}
        sections={v.sections}
        courses={v.courses}
        attendance={v.overall}
        startLabel={fmtDate(data.programStart, true)}
      />

      <div className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiTile
          label={`Attendance · ${lastLabel}`}
          icon={<CalendarCheck2 />}
          value={fmtPct(v.last, 0)}
          delta={<Delta value={v.last - v.prev} />}
          sub={info.prevDone ? `Week ${info.prevDone}: ${fmtPct(v.prev, 0)}` : undefined}
          accent="var(--bx-blue)"
        />
        <KpiTile
          label={info.inProgress ? `Attendance · Week ${info.current} so far` : "Attendance since start"}
          icon={<CalendarClock />}
          value={fmtPct(info.inProgress ? v.current : v.overall, 0)}
          sub={info.inProgress ? `${info.currentDays} of 5 days done` : undefined}
          accent="var(--au-navy)"
        />
        <KpiTile
          label="Using the ByteXL platform"
          icon={<MonitorCheck />}
          value={fmtPct(v.platform, 0)}
          sub={`${fmtNum(v.platActive)} of ${fmtNum(v.platStudents)} students logged in (last 30 days)`}
          accent="var(--good)"
        />
        <KpiTile
          label="Syllabus progress"
          icon={<BookOpenCheck />}
          value={`${Math.round(v.weeksDone * 10) / 10} / 10`}
          sub="weeks of the training plan completed"
          accent="var(--bx-orange)"
          footer={<Progress value={v.progress} color="var(--bx-orange)" />}
        />
      </div>

      <h2 className="mb-3 mt-8 text-[15px] font-semibold">Year-wise</h2>
      <div className="grid gap-4 md:grid-cols-2">
        {v.yearCards.map((y) => (
          <Card key={y.year} className="print-break overflow-hidden">
            <div className="relative flex items-center justify-between overflow-hidden px-5 py-4 text-white" style={{ background: y.year === "2028" ? "linear-gradient(120deg,#1b5fc4,#1fa2f2)" : "linear-gradient(120deg,#e0531f,#f5913f)" }}>
              <div className="pointer-events-none absolute -right-8 -top-10 size-36 rounded-full bg-white/15" />
              <div className="pointer-events-none absolute right-16 -bottom-12 size-24 rounded-full bg-white/10" />
              <div className="relative">
                <p className="text-lg font-semibold">{y.year} batch</p>
                <p className="text-xs opacity-90">{y.year === "2028" ? "III Year · II Sem" : "II Year · II Sem"}</p>
              </div>
              <div className="relative text-right">
                <p className="text-2xl font-semibold tabular">{fmtNum(y.students)}</p>
                <p className="text-xs opacity-90">in training · {fmtNum(y.platStudents)} on platform</p>
              </div>
            </div>
            <CardContent className="grid grid-cols-2 gap-x-6 gap-y-4 pt-5">
              <Stat label={`Attendance · ${lastLabel}`} value={<Rate value={y.last} />} extra={<Delta value={y.last - y.prev} />} />
              {info.inProgress ? (
                <Stat label={`Week ${info.current} so far`} value={<Rate value={y.current} />} />
              ) : (
                <Stat label={info.prevDone ? `Week ${info.prevDone}` : "Previous week"} value={<Rate value={y.prev} />} />
              )}
              <Stat label="Using the platform" value={<span className="font-medium tabular">{fmtPct(y.platform, 0)}</span>} extra={<span className="text-xs text-muted-foreground tabular">{fmtNum(y.platActive)} of {fmtNum(y.platStudents)}</span>} />
              <Stat
                label="Syllabus progress"
                value={<span className="font-medium tabular">{Math.round(y.weeksDone * 10) / 10} of 10 weeks</span>}
                extra={<Progress value={y.progress} color={YOP_HEX[y.year]} className="mt-1.5 w-28" />}
              />
            </CardContent>
          </Card>
        ))}
      </div>

      <Card className="print-break mt-6">
        <CardHeader>
          <CardTitle>Attendance week by week</CardTitle>
          <CardDescription>Percentage of students present in class</CardDescription>
          {years.length > 1 && <div className="pt-2"><SeriesKey items={years.map((y) => ({ label: `${y} batch`, color: YOP_HEX[y] }))} /></div>}
        </CardHeader>
        <CardContent className="h-[280px]">
          <ResponsiveContainer>
            <BarChart data={v.chart} margin={{ top: 22, right: 8, left: -12, bottom: 0 }} barGap={6} barCategoryGap="30%">
              <CartesianGrid vertical={false} stroke="#e7e7e7" />
              <XAxis dataKey="week" {...axisProps} />
              <YAxis domain={[0, 100]} ticks={[0, 25, 50, 75, 100]} unit="%" {...axisProps} axisLine={false} />
              <Tooltip cursor={{ fill: "rgba(99,102,241,0.06)" }} content={<ChartTip fmt={(x) => `${x}%`} />} />
              {years.map((y) => (
                <Bar key={y} dataKey={y} name={`${y} batch`} fill={YOP_HEX[y]} radius={[6, 6, 0, 0]} maxBarSize={64}>
                  <LabelList dataKey={y} position="top" formatter={(x: number) => `${x}%`} style={{ fontSize: 12, fill: "#191919", fontWeight: 600 }} />
                </Bar>
              ))}
            </BarChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>

      <Card className="print-break mt-6">
        <CardHeader className="flex-row flex-wrap items-end justify-between gap-3">
          <div>
            <CardTitle>Branch-wise at a glance</CardTitle>
            <CardDescription>For section-wise details, open Weekly Attendance, Platform Usage or Syllabus Progress</CardDescription>
          </div>
          <BandLegend />
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Year</TableHead>
                <TableHead>Branch</TableHead>
                <TableHead className="text-right">In training</TableHead>
                <TableHead className="text-right">On platform</TableHead>
                <TableHead>Attendance · {lastLabel}</TableHead>
                <TableHead>Change from Week {info.prevDone ?? "—"}</TableHead>
                <TableHead>Using platform</TableHead>
                <TableHead className="min-w-40">Syllabus progress</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {v.branches.map((b) => (
                <TableRow key={b.k}>
                  <TableCell className="whitespace-nowrap">
                    <span className="mr-2 inline-block size-2 rounded-full" style={{ background: YOP_HEX[b.year] }} />
                    {b.year}
                  </TableCell>
                  <TableCell className="font-medium">{b.branch}</TableCell>
                  <TableCell className="text-right">{b.training ? fmtNum(b.students) : "—"}</TableCell>
                  <TableCell className="text-right">{fmtNum(b.platStudents)}</TableCell>
                  {b.training ? (
                    <>
                      <TableCell><Rate value={b.last} /></TableCell>
                      <TableCell><Delta value={b.last - b.prev} /></TableCell>
                    </>
                  ) : (
                    <TableCell colSpan={2}><Badge variant="muted">Platform only · no training classes</Badge></TableCell>
                  )}
                  <TableCell className="tabular">{fmtPct(b.platform, 0)}</TableCell>
                  <TableCell>
                    {b.training ? (
                      <div className="flex items-center gap-2">
                        <Progress value={b.progress} color={YOP_HEX[b.year]} className="w-20" />
                        <span className="text-xs tabular">{fmtPct(b.progress, 0)}</span>
                      </div>
                    ) : <span className="text-xs text-muted-foreground">—</span>}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  )
}

function Stat({ label, value, extra }: { label: string; value: ReactNode; extra?: ReactNode }) {
  return (
    <div>
      <p className="text-xs text-muted-foreground">{label}</p>
      <div className="mt-1 flex flex-wrap items-center gap-2 text-[17px]">{value}{extra}</div>
    </div>
  )
}

