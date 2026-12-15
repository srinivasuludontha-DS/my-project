import { useMemo, useState } from "react"
import { Download, Search } from "lucide-react"
import { useData, useStore } from "@/lib/store"
import { download, fmtDate, fmtNum, fmtPct, pct, toCsv, unique } from "@/lib/metrics"
import { sectionBranch } from "@/lib/process"
import { LEVEL_LABEL, inYop, platformByGroup, sortKeys, trainingGroups, type Level } from "@/lib/groups"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import { Progress } from "@/components/ui/progress"
import { GroupCells, GroupHeads, KpiTile, LevelControls, PageHeader } from "@/components/shared"

export default function PlatformUsage() {
  const data = useData()
  const { yop } = useStore()
  const [level, setLevel] = useState<Level>("branch")
  const [branch, setBranch] = useState("all")
  const [q, setQ] = useState("")

  const all = useMemo(() => platformByGroup(data, "year", yop), [data, yop])
  const groups = useMemo(() => platformByGroup(data, level, yop), [data, level, yop])
  const branches = unique([...platformByGroup(data, "section", yop).keys()].map(sectionBranch)).sort()
  const keys = sortKeys([...groups.keys()], level).filter((k) => level !== "section" || branch === "all" || sectionBranch(k) === branch)

  const tot = [...all.values()].reduce((a, p) => ({ s: a.s + p.students, a: a.a + p.active, n: a.n + p.never }), { s: 0, a: 0, n: 0 })

  const inTraining = useMemo(() => trainingGroups(data, level), [data, level])
  const needle = q.trim().toLowerCase()
  const notLogged = data.never
    .filter((n) => inYop(n.s, yop))
    .filter((n) => !needle || `${n.n} ${n.r} ${n.s}`.toLowerCase().includes(needle))

  return (
    <div>
      <PageHeader
        title="Platform Usage"
        description={<>All 2028 &amp; 2029 students on the ByteXL platform, including branches without training classes. Logins counted for the last 30 days, updated on <b>{data.platformAsOf ? fmtDate(data.platformAsOf, true) : "—"}</b>.</>}
      />

      <div className="grid gap-4 sm:grid-cols-3">
        <KpiTile label="Students on the platform" value={fmtNum(tot.s)} sub="All branches of the selected batch" accent="var(--series-2028)" />
        <KpiTile label="Using the platform" value={fmtPct(pct(tot.a, tot.s), 0)} sub={`${fmtNum(tot.a)} students logged in`} accent="var(--good)" />
        <KpiTile label="Not logged in yet" value={fmtNum(tot.n)} sub="Need a reminder from their coordinator" accent="var(--critical)" />
      </div>

      <Card className="print-break mt-6">
        <CardHeader className="flex-row flex-wrap items-center justify-between gap-3">
          <CardTitle>{LEVEL_LABEL[level]} platform usage</CardTitle>
          <LevelControls level={level} onLevel={setLevel} branch={branch} onBranch={setBranch} branches={branches} />
        </CardHeader>
        <CardContent>
          <div className={level === "section" ? "max-h-[640px] overflow-auto" : ""}>
            <Table>
              <TableHeader>
                <TableRow>
                  <GroupHeads level={level} />
                  {level !== "year" && <TableHead>Training classes</TableHead>}
                  <TableHead className="text-right">Students</TableHead>
                  <TableHead className="text-right">Logged in</TableHead>
                  <TableHead className="text-right">Not logged in</TableHead>
                  <TableHead className="min-w-48">Usage</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {keys.map((k) => {
                  const g = groups.get(k)!
                  const u = pct(g.active, g.students)
                  return (
                    <TableRow key={k}>
                      <GroupCells k={k} level={level} />
                      {level !== "year" && (
                        <TableCell>{inTraining.has(k) ? <Badge variant="good">Yes</Badge> : <Badge variant="muted">Platform only</Badge>}</TableCell>
                      )}
                      <TableCell className="text-right">{fmtNum(g.students)}</TableCell>
                      <TableCell className="text-right">{fmtNum(g.active)}</TableCell>
                      <TableCell className="text-right">{g.never ? <span className="font-semibold text-red-700">{g.never}</span> : 0}</TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <Progress value={u} color="var(--good)" className="w-28" />
                          <span className="text-xs font-medium tabular">{fmtPct(u, 0)}</span>
                        </div>
                      </TableCell>
                    </TableRow>
                  )
                })}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      <Card className="print-break mt-6">
        <CardHeader className="flex-row flex-wrap items-end justify-between gap-3">
          <div>
            <CardTitle>Students who have not logged in yet ({fmtNum(notLogged.length)})</CardTitle>
            <CardDescription>Share with section coordinators</CardDescription>
          </div>
          <div className="no-print flex items-center gap-2">
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input className="w-60 pl-8" placeholder="Search name, roll no or section" value={q} onChange={(e) => setQ(e.target.value)} />
            </div>
            <Button variant="outline" onClick={() => download("AU-not-logged-in.csv", toCsv([["Roll No", "Name", "Section"], ...notLogged.map((s) => [s.r, s.n, s.s])]))}>
              <Download />Download
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          <div className="max-h-[420px] overflow-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Roll No</TableHead>
                  <TableHead>Name</TableHead>
                  <TableHead>Section</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {notLogged.map((s) => (
                  <TableRow key={s.r + s.s}>
                    <TableCell className="font-mono text-xs">{s.r}</TableCell>
                    <TableCell className="font-medium">{s.n}</TableCell>
                    <TableCell>{s.s}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
