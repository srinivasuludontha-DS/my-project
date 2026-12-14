import { useRef, useState, type DragEvent } from "react"
import { CheckCircle2, CircleDashed, Download, FileSpreadsheet, Loader2, RotateCcw, UploadCloud } from "lucide-react"
import { useStore } from "@/lib/store"
import { buildDashboardData, detectKind, parseCsv, type CsvKind } from "@/lib/process"
import { download, fmtDate, fmtNum, toCsv } from "@/lib/metrics"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { PageHeader } from "@/components/shared"
import { cn } from "@/lib/utils"
import type { DashboardData } from "@/lib/types"

type Slot = Exclude<CsvKind, "unknown">
interface Loaded { name: string; rows: Record<string, string>[] }

const SLOTS: { kind: Slot; title: string; hint: string; required: boolean }[] = [
  { kind: "attendance", title: "Detailed attendance", hint: "detailed-attendance-<date>.csv", required: true },
  { kind: "active", title: "Active students (1 month)", hint: "active_students_1month_<date>.csv", required: true },
  { kind: "inactive", title: "Inactive students (1 month)", hint: "inactive_students_1month_<date>.csv", required: true },
  { kind: "plan", title: "Syllabus plan (optional)", hint: "Course, Planned Weeks, Planned Hours", required: false },
]

export default function UpdateData() {
  const { data, published, source, useLocal, resetToPublished } = useStore()
  const [files, setFiles] = useState<Partial<Record<Slot, Loaded>>>({})
  const [unknown, setUnknown] = useState<string[]>([])
  const [busy, setBusy] = useState(false)
  const [built, setBuilt] = useState<DashboardData | null>(null)
  const [err, setErr] = useState<string | null>(null)
  const [drag, setDrag] = useState(false)
  const input = useRef<HTMLInputElement>(null)

  const addFiles = async (list: FileList | File[]) => {
    setErr(null)
    setBuilt(null)
    const next = { ...files }
    const bad: string[] = []
    for (const f of Array.from(list)) {
      const rows = parseCsv(await f.text())
      const kind = detectKind(rows, f.name)
      if (kind === "unknown") bad.push(f.name)
      else next[kind] = { name: f.name, rows }
    }
    setFiles(next)
    setUnknown(bad)
  }

  const ready = !!(files.attendance && files.active && files.inactive)

  const build = () => {
    setBusy(true)
    setErr(null)
    setTimeout(() => {
      try {
        const d = buildDashboardData({
          attendance: files.attendance!.rows,
          active: files.active!.rows,
          inactive: files.inactive!.rows,
          plan: files.plan?.rows,
          previousPlan: data?.plan,
        })
        useLocal(d)
        setBuilt(d)
      } catch (e) {
        setErr((e as Error).message)
      } finally {
        setBusy(false)
      }
    }, 30)
  }

  const onDrop = (e: DragEvent) => {
    e.preventDefault()
    setDrag(false)
    if (e.dataTransfer.files?.length) addFiles(e.dataTransfer.files)
  }

  const planTemplate = () =>
    download(
      "syllabus-plan.csv",
      toCsv([["Course", "Planned Weeks", "Planned Hours"], ...(data?.plan ?? []).map((p) => [p.course, p.weeks, p.hours ?? ""])]),
    )

  return (
    <div className="max-w-5xl">
      <PageHeader
        title="Update Data"
        description="Upload the latest platform exports. The dashboard rebuilds instantly in your browser — then publish it so everyone sees the new numbers."
      />

      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Published data</CardTitle>
            <CardDescription>What everyone who opens the dashboard sees</CardDescription>
          </CardHeader>
          <CardContent className="text-[13px]">
            {published ? (
              <p>Attendance {fmtDate(published.attendanceFrom)} – <b>{fmtDate(published.attendanceTo, true)}</b> · platform as of {published.platformAsOf ? fmtDate(published.platformAsOf) : "—"}</p>
            ) : (
              <p className="text-muted-foreground">Nothing published yet.</p>
            )}
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex-row items-start justify-between gap-3">
            <div>
              <CardTitle>On this browser</CardTitle>
              <CardDescription>{source === "local" ? "You are viewing your own upload" : "Same as published"}</CardDescription>
            </div>
            {source === "local" && <Badge variant="warn">Local upload</Badge>}
          </CardHeader>
          <CardContent className="flex flex-wrap items-center justify-between gap-3 text-[13px]">
            {data ? <p>Attendance to <b>{fmtDate(data.attendanceTo, true)}</b></p> : <p className="text-muted-foreground">No data loaded.</p>}
            {source === "local" && <Button size="sm" variant="outline" onClick={resetToPublished}><RotateCcw />Back to published</Button>}
          </CardContent>
        </Card>
      </div>

      <Card className="mt-6">
        <CardHeader>
          <CardTitle>1 · Add the exports</CardTitle>
          <CardDescription>Drop all files at once — each one is recognised from its columns.</CardDescription>
        </CardHeader>
        <CardContent>
          <div
            onDragOver={(e) => { e.preventDefault(); setDrag(true) }}
            onDragLeave={() => setDrag(false)}
            onDrop={onDrop}
            onClick={() => input.current?.click()}
            className={cn(
              "flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed px-6 py-10 text-center transition-colors",
              drag ? "border-primary bg-secondary" : "border-border hover:border-primary/50 hover:bg-muted/40",
            )}
          >
            <UploadCloud className="size-9 text-primary" />
            <p className="mt-3 text-sm font-medium">Drag & drop CSV files here, or click to browse</p>
            <p className="mt-1 text-xs text-muted-foreground">Attendance, active students, inactive students — and optionally the syllabus plan</p>
            <input ref={input} type="file" accept=".csv,text/csv" multiple hidden onChange={(e) => e.target.files && addFiles(e.target.files)} />
          </div>

          <div className="mt-5 grid gap-3 sm:grid-cols-2">
            {SLOTS.map((s) => {
              const f = files[s.kind]
              return (
                <div key={s.kind} className={cn("flex items-start gap-3 rounded-lg border p-3", f && "border-emerald-200 bg-emerald-50/50")}>
                  {f ? <CheckCircle2 className="mt-0.5 size-5 text-emerald-600" /> : <CircleDashed className="mt-0.5 size-5 text-muted-foreground" />}
                  <div className="min-w-0">
                    <p className="text-[13px] font-medium">{s.title}{s.required && <span className="text-red-600"> *</span>}</p>
                    <p className="truncate text-xs text-muted-foreground">{f ? `${f.name} · ${fmtNum(f.rows.length)} rows` : s.hint}</p>
                  </div>
                </div>
              )
            })}
          </div>
          {unknown.length > 0 && <p className="mt-3 text-xs text-red-700">Not recognised: {unknown.join(", ")}</p>}

          <div className="mt-5 flex flex-wrap items-center gap-3">
            <Button disabled={!ready || busy} onClick={build}>
              {busy ? <Loader2 className="animate-spin" /> : <FileSpreadsheet />}
              Build dashboard
            </Button>
            <Button variant="ghost" onClick={planTemplate}><Download />Syllabus plan template</Button>
            {err && <span className="text-sm text-red-700">{err}</span>}
          </div>

          {built && (
            <div className="mt-5 rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-[13px] text-emerald-900">
              <p className="font-semibold">Dashboard updated on this browser.</p>
              <p className="mt-1">
                Attendance {fmtDate(built.attendanceFrom)} – {fmtDate(built.attendanceTo, true)} · {fmtNum(built.students.length)} students ·
                {" "}{fmtNum(built.sessions.length)} sessions · platform as of {built.platformAsOf ? fmtDate(built.platformAsOf) : "—"}.
                {" "}<a href="#/summary" className="font-medium underline">Open the summary →</a>
              </p>
            </div>
          )}
        </CardContent>
      </Card>

      <Card className="mt-6">
        <CardHeader>
          <CardTitle>2 · Publish for everyone</CardTitle>
          <CardDescription>The site is static, so the shared numbers live in one data file inside the Nimbus project.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4 text-[13px]">
          <ol className="list-decimal space-y-2 pl-5">
            <li>
              <Button size="sm" variant="outline" disabled={!data} onClick={() => data && download("dashboard-data.json", JSON.stringify(data), "application/json")}>
                <Download />Download dashboard-data.json
              </Button>
            </li>
            <li>In the Nimbus project, replace <code className="rounded bg-muted px-1">public/data/dashboard-data.json</code> with the downloaded file.</li>
            <li>Commit and redeploy. Everyone opening the link now sees the new data.</li>
          </ol>
          <p className="text-muted-foreground">
            Prefer the terminal? Put the CSVs in <code className="rounded bg-muted px-1">data-input/</code> as attendance.csv, active.csv, inactive.csv
            (and syllabus-plan.csv), then run <code className="rounded bg-muted px-1">npm run data</code>.
          </p>
        </CardContent>
      </Card>
    </div>
  )
}
