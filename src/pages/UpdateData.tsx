import { useRef, useState, type DragEvent } from "react"
import { CheckCircle2, CircleDashed, Download, KeyRound, Loader2, LockKeyhole, RotateCcw, Send, UploadCloud } from "lucide-react"
import { publishToServer, useStore, verifyPassword } from "@/lib/store"
import { buildDashboardData, detectKind, parseCsv, type CsvKind } from "@/lib/process"
import { download, fmtDate, fmtNum, toCsv } from "@/lib/metrics"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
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

const PW_KEY = "au-skilling-dashboard:pw"

export default function UpdateData() {
  const { data, published, source, serverMode, useLocal, resetToPublished, setPublished } = useStore()
  const [files, setFiles] = useState<Partial<Record<Slot, Loaded>>>({})
  const [unknown, setUnknown] = useState<string[]>([])
  const [busy, setBusy] = useState(false)
  const [done, setDone] = useState<{ d: DashboardData; shared: boolean } | null>(null)
  const [err, setErr] = useState<string | null>(null)
  const [drag, setDrag] = useState(false)
  const [pw, setPw] = useState(() => sessionStorage.getItem(PW_KEY) ?? "")
  const [unlocked, setUnlocked] = useState(() => !!sessionStorage.getItem(PW_KEY))
  const [pwErr, setPwErr] = useState<string | null>(null)
  const [checking, setChecking] = useState(false)
  const input = useRef<HTMLInputElement>(null)

  const unlock = async () => {
    setChecking(true)
    setPwErr(null)
    try {
      await verifyPassword(pw)
      sessionStorage.setItem(PW_KEY, pw)
      setUnlocked(true)
    } catch (e) {
      setPwErr((e as Error).message)
    } finally {
      setChecking(false)
    }
  }

  const addFiles = async (list: FileList | File[]) => {
    setErr(null)
    setDone(null)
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

  const build = () =>
    buildDashboardData({
      attendance: files.attendance!.rows,
      active: files.active!.rows,
      inactive: files.inactive!.rows,
      plan: files.plan?.rows,
      previousPlan: data?.plan,
    })

  const run = () => {
    setBusy(true)
    setErr(null)
    setTimeout(async () => {
      try {
        const d = build()
        if (serverMode) {
          await publishToServer(d, pw)
          setPublished(d)
          setDone({ d, shared: true })
        } else {
          useLocal(d)
          setDone({ d, shared: false })
        }
        setFiles({})
      } catch (e) {
        const msg = (e as Error).message
        if (/password/i.test(msg)) {
          sessionStorage.removeItem(PW_KEY)
          setUnlocked(false)
        }
        setErr(msg)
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
    download("syllabus-plan.csv", toCsv([["Course", "Planned Weeks", "Planned Hours"], ...(data?.plan ?? []).map((p) => [p.course, p.weeks, p.hours ?? ""])]))

  const locked = serverMode && !unlocked

  return (
    <div className="max-w-5xl">
      <PageHeader
        title="Update Data"
        description={
          serverMode
            ? "Upload the latest platform exports. Once published, everyone who opens the dashboard sees the new numbers."
            : "Upload the latest platform exports to refresh the dashboard."
        }
      />

      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Data everyone sees</CardTitle>
            <CardDescription>{serverMode ? "Shared through the dashboard server" : "From the data file in the project"}</CardDescription>
          </CardHeader>
          <CardContent className="text-[13px]">
            {published ? (
              <p>
                Attendance {fmtDate(published.attendanceFrom)} – <b>{fmtDate(published.attendanceTo, true)}</b> · platform as of{" "}
                {published.platformAsOf ? fmtDate(published.platformAsOf) : "—"}
              </p>
            ) : (
              <p className="text-muted-foreground">Nothing published yet.</p>
            )}
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex-row items-start justify-between gap-3">
            <div>
              <CardTitle>Upload mode</CardTitle>
              <CardDescription>{serverMode ? "Uploads go live for everyone" : "Uploads change this browser only"}</CardDescription>
            </div>
            {serverMode ? <Badge variant="good">Live publishing</Badge> : <Badge variant="warn">This browser only</Badge>}
          </CardHeader>
          <CardContent className="flex flex-wrap items-center justify-between gap-3 text-[13px]">
            {source === "local" ? (
              <>
                <p>You are viewing a browser-only upload.</p>
                <Button size="sm" variant="outline" onClick={resetToPublished}><RotateCcw />Back to published</Button>
              </>
            ) : (
              <p className="text-muted-foreground">{serverMode ? "Admin password required to publish." : "Run the dashboard with its server (npm start) to publish for everyone."}</p>
            )}
          </CardContent>
        </Card>
      </div>

      {locked && (
        <Card className="mt-6">
          <CardHeader className="flex-row items-center gap-3">
            <span className="grid size-10 place-items-center rounded-xl bg-secondary text-secondary-foreground"><LockKeyhole className="size-5" /></span>
            <div>
              <CardTitle>Admin password</CardTitle>
              <CardDescription>Only the ByteXL team can publish new data</CardDescription>
            </div>
          </CardHeader>
          <CardContent>
            <form
              className="flex max-w-md flex-wrap items-center gap-2"
              onSubmit={(e) => {
                e.preventDefault()
                if (pw) unlock()
              }}
            >
              <div className="relative flex-1">
                <KeyRound className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                <Input type="password" autoComplete="current-password" className="pl-8" placeholder="Enter admin password" value={pw} onChange={(e) => setPw(e.target.value)} />
              </div>
              <Button type="submit" disabled={!pw || checking}>{checking && <Loader2 className="animate-spin" />}Unlock</Button>
            </form>
            {pwErr && <p className="mt-2 text-sm text-red-700">{pwErr}</p>}
          </CardContent>
        </Card>
      )}

      {!locked && (
        <Card className="mt-6">
          <CardHeader>
            <CardTitle>Add the exports</CardTitle>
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
              <UploadCloud className="size-9 text-[var(--bx-blue)]" />
              <p className="mt-3 text-sm font-medium">Drag & drop CSV files here, or click to browse</p>
              <p className="mt-1 text-xs text-muted-foreground">Attendance, active students, inactive students — and optionally the syllabus plan</p>
              <input ref={input} type="file" accept=".csv,text/csv" multiple hidden onChange={(e) => { if (e.target.files) addFiles(e.target.files); e.target.value = "" }} />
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
              <Button disabled={!ready || busy} onClick={run}>
                {busy ? <Loader2 className="animate-spin" /> : <Send />}
                {serverMode ? "Publish for everyone" : "Update dashboard"}
              </Button>
              <Button variant="ghost" onClick={planTemplate}><Download />Syllabus plan template</Button>
              {err && <span className="text-sm text-red-700">{err}</span>}
            </div>

            {done && (
              <div className="mt-5 rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-[13px] text-emerald-900">
                <p className="font-semibold">{done.shared ? "Published! Everyone now sees the new data." : "Dashboard updated on this browser."}</p>
                <p className="mt-1">
                  Attendance {fmtDate(done.d.attendanceFrom)} – {fmtDate(done.d.attendanceTo, true)} · {fmtNum(done.d.students.length)} students ·
                  platform as of {done.d.platformAsOf ? fmtDate(done.d.platformAsOf) : "—"}.{" "}
                  <a href="#/summary" className="font-medium underline">Open the summary →</a>
                </p>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {!serverMode && (
        <Card className="mt-6">
          <CardHeader>
            <CardTitle>Publish without the server</CardTitle>
            <CardDescription>Only needed when the dashboard is hosted as plain static files.</CardDescription>
          </CardHeader>
          <CardContent className="text-[13px]">
            <ol className="list-decimal space-y-2 pl-5">
              <li>
                <Button size="sm" variant="outline" disabled={!data} onClick={() => data && download("dashboard-data.json", JSON.stringify(data), "application/json")}>
                  <Download />Download dashboard-data.json
                </Button>
              </li>
              <li>Replace <code className="rounded bg-muted px-1">public/data/dashboard-data.json</code> in the project, commit and redeploy.</li>
            </ol>
          </CardContent>
        </Card>
      )}
    </div>
  )
}
