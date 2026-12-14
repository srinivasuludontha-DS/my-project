import { useMemo, useState } from "react"
import { Download, Printer } from "lucide-react"
import { useData, useStore } from "@/lib/store"
import { download, filterSessions, fmtDate, fmtNum, fmtPct, toCsv, unique, weekRange } from "@/lib/metrics"
import { sectionBranch } from "@/lib/process"
import { LEVEL_LABEL, overallRate, sortKeys, splitKey, studentCounts, weekInfo, weeklyRates, type Level } from "@/lib/groups"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Button } from "@/components/ui/button"
import { BandLegend, Delta, GroupCells, GroupHeads, LevelControls, PageHeader, Rate } from "@/components/shared"

export default function WeeklyAttendance() {
  const data = useData()
  const { yop } = useStore()
  const [level, setLevel] = useState<Level>("branch")
  const [branch, setBranch] = useState("all")
  const info = useMemo(() => weekInfo(data), [data])

  const sessions = useMemo(() => filterSessions(data.sessions, { yop }), [data, yop])
  const branches = unique(sessions.map((s) => sectionBranch(s.s))).sort()
  const scoped = level === "section" && branch !== "all" ? sessions.filter((s) => sectionBranch(s.s) === branch) : sessions

  const rates = useMemo(() => weeklyRates(data, scoped, level), [data, scoped, level])
  const students = useMemo(() => studentCounts(data, level, yop), [data, level, yop])
  const keys = sortKeys([...rates.keys()], level)

  const weekHead = (w: number) => {
    const { start } = weekRange(w, data.programStart)
    return { title: `Week ${w}`, sub: w === info.current && info.inProgress ? "so far" : fmtDate(start) }
  }
  const totalRow = info.weeks.map((w) => overallRate(scoped.filter((s) => weekRange(w, data.programStart).start <= s.d && s.d <= weekRange(w, data.programStart).end)))
  const change = (r: Map<number, number>) => (info.lastDone && info.prevDone ? (r.get(info.lastDone) ?? NaN) - (r.get(info.prevDone) ?? NaN) : NaN)

  const exportCsv = () => {
    const cols = level === "year" ? ["Year"] : level === "branch" ? ["Year", "Branch"] : ["Year", "Branch", "Section"]
    const header = [...cols, "Students", ...info.weeks.map((w) => `Week ${w}${w === info.current && info.inProgress ? " (so far)" : ""} %`), `Change Week ${info.prevDone}→${info.lastDone}`]
    const body = keys.map((k) => {
      const c = splitKey(k, level)
      const r = rates.get(k)!
      const g = level === "year" ? [c.year] : level === "branch" ? [c.year, c.branch] : [c.year, c.branch, c.section]
      const ch = change(r)
      return [...g, students.get(k) ?? "", ...info.weeks.map((w) => (r.has(w) ? Math.round(r.get(w)!) : "")), Number.isFinite(ch) ? Math.round(ch) : ""]
    })
    download(`AU-weekly-attendance-${level}.csv`, toCsv([header, ...body]))
  }

  return (
    <div>
      <PageHeader
        title="Weekly Attendance"
        description="Attendance % for every week, side by side. Switch between year, branch and section."
        actions={
          <>
            <Button variant="outline" onClick={exportCsv}><Download />Download</Button>
            <Button variant="outline" onClick={() => window.print()}><Printer />Print</Button>
          </>
        }
      />

      <Card className="print-break">
        <CardHeader className="flex-row flex-wrap items-center justify-between gap-3">
          <div>
            <CardTitle>{LEVEL_LABEL[level]} attendance</CardTitle>
            <CardDescription>“Change” compares Week {info.lastDone ?? "—"} with Week {info.prevDone ?? "—"}</CardDescription>
          </div>
          <LevelControls level={level} onLevel={setLevel} branch={branch} onBranch={setBranch} branches={branches} />
        </CardHeader>
        <CardContent>
          <div className={level === "section" ? "max-h-[640px] overflow-auto" : ""}>
            <Table>
              <TableHeader>
                <TableRow>
                  <GroupHeads level={level} />
                  <TableHead className="text-right">Students</TableHead>
                  {info.weeks.map((w) => {
                    const h = weekHead(w)
                    return (
                      <TableHead key={w}>
                        {h.title}
                        <span className="block text-[10px] font-normal normal-case tracking-normal">{h.sub}</span>
                      </TableHead>
                    )
                  })}
                  <TableHead>Change</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {keys.map((k) => {
                  const r = rates.get(k)!
                  return (
                    <TableRow key={k}>
                      <GroupCells k={k} level={level} />
                      <TableCell className="text-right">{fmtNum(students.get(k) ?? NaN)}</TableCell>
                      {info.weeks.map((w) => (
                        <TableCell key={w}><Rate value={r.get(w) ?? NaN} /></TableCell>
                      ))}
                      <TableCell><Delta value={change(r)} /></TableCell>
                    </TableRow>
                  )
                })}
                {level !== "year" && (
                  <TableRow className="bg-muted/50 font-semibold hover:bg-muted/50">
                    <TableCell colSpan={level === "branch" ? 2 : 3}>Total</TableCell>
                    <TableCell className="text-right">{fmtNum(keys.reduce((a, k) => a + (students.get(k) ?? 0), 0))}</TableCell>
                    {totalRow.map((t, i) => <TableCell key={i}>{fmtPct(t, 0)}</TableCell>)}
                    <TableCell />
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </div>
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
            <BandLegend />
            <p className="text-xs text-muted-foreground">A dash (—) means that group had no class in that week.</p>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
