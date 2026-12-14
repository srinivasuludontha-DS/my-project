import { useMemo, useState } from "react"
import { useData, useStore } from "@/lib/store"
import { filterSessions, fmtDate, fmtPct, unique } from "@/lib/metrics"
import { sectionBranch, sectionYop } from "@/lib/process"
import { LEVEL_LABEL, progressByGroup, sectionProgress, sortKeys, splitKey, type Level } from "@/lib/groups"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Progress } from "@/components/ui/progress"
import { GroupCells, GroupHeads, KpiTile, LevelControls, PageHeader, YOP_HEX } from "@/components/shared"

const fmtWeeks = (n: number) => (Math.round(n * 10) / 10).toString()

export default function SyllabusProgress() {
  const data = useData()
  const { yop } = useStore()
  const [level, setLevel] = useState<Level>("branch")
  const [branch, setBranch] = useState("all")

  const sessions = useMemo(() => filterSessions(data.sessions, { yop }), [data, yop])
  const years = useMemo(() => progressByGroup(data, sessions, "year"), [data, sessions])
  const groups = useMemo(() => progressByGroup(data, sessions, level), [data, sessions, level])
  const secs = useMemo(() => sectionProgress(data, sessions), [data, sessions])
  const branches = unique(sessions.map((s) => sectionBranch(s.s))).sort()
  const keys = sortKeys([...groups.keys()], level).filter((k) => level !== "section" || branch === "all" || sectionBranch(k) === branch)

  return (
    <div>
      <PageHeader
        title="Syllabus Progress"
        description="How many weeks of the 10-week training plan each group has completed."
      />

      <div className="grid gap-4 sm:grid-cols-2">
        {sortKeys([...years.keys()], "year").map((y) => {
          const g = years.get(y)!
          return (
            <KpiTile
              key={y}
              label={`${y} batch`}
              value={`${fmtWeeks(g.weeksDone)} of ${fmtWeeks(g.weeksPlanned)} weeks`}
              sub={`${fmtPct(g.progress, 0)} of the syllabus completed`}
              accent={YOP_HEX[y]}
              footer={<Progress value={g.progress} color={YOP_HEX[y]} />}
            />
          )
        })}
      </div>

      <Card className="print-break mt-6">
        <CardHeader className="flex-row flex-wrap items-center justify-between gap-3">
          <div>
            <CardTitle>{LEVEL_LABEL[level]} progress</CardTitle>
            <CardDescription>One training day per section counts as one week completed</CardDescription>
          </div>
          <LevelControls level={level} onLevel={setLevel} branch={branch} onBranch={setBranch} branches={branches} />
        </CardHeader>
        <CardContent>
          <div className={level === "section" ? "max-h-[640px] overflow-auto" : ""}>
            <Table>
              <TableHeader>
                <TableRow>
                  <GroupHeads level={level} />
                  <TableHead>Course</TableHead>
                  <TableHead>Weeks completed</TableHead>
                  <TableHead className="min-w-48">Progress</TableHead>
                  {level === "section" && <TableHead>Last class</TableHead>}
                </TableRow>
              </TableHeader>
              <TableBody>
                {keys.map((k) => {
                  const g = groups.get(k)!
                  const y = splitKey(k, level).year
                  return (
                    <TableRow key={k}>
                      <GroupCells k={k} level={level} />
                      <TableCell className="max-w-80 text-[12.5px] text-muted-foreground">
                        {level === "year" ? `${g.courses.length} courses` : g.courses.join(", ")}
                      </TableCell>
                      <TableCell className="tabular">{fmtWeeks(g.weeksDone)} of {fmtWeeks(g.weeksPlanned)}</TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <Progress value={g.progress} color={YOP_HEX[y] ?? YOP_HEX[sectionYop(k)]} className="w-28" />
                          <span className="text-xs font-medium tabular">{fmtPct(g.progress, 0)}</span>
                        </div>
                      </TableCell>
                      {level === "section" && <TableCell className="text-muted-foreground">{fmtDate(secs.get(k)!.last)}</TableCell>}
                    </TableRow>
                  )
                })}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
