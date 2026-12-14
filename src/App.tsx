import { useEffect, useState, type ReactNode } from "react"
import { BookOpenCheck, CalendarRange, LayoutDashboard, Loader2, MonitorSmartphone, Upload } from "lucide-react"
import { DataProvider, useStore } from "@/lib/store"
import { fmtDate, weekOf } from "@/lib/metrics"
import { Segmented } from "@/components/ui/segmented"
import { Badge } from "@/components/ui/badge"
import { cn } from "@/lib/utils"
import Summary from "@/pages/Summary"
import WeeklyAttendance from "@/pages/WeeklyAttendance"
import PlatformUsage from "@/pages/PlatformUsage"
import SyllabusProgress from "@/pages/SyllabusProgress"
import UpdateData from "@/pages/UpdateData"
import type { Yop } from "@/lib/types"
import auLogo from "@/assets/anurag-logo.png"
import bytexlLogo from "@/assets/bytexl-logo.png"

const NAV: { id: string; label: string; icon: ReactNode; page: () => ReactNode }[] = [
  { id: "summary", label: "Summary", icon: <LayoutDashboard />, page: () => <Summary /> },
  { id: "weekly", label: "Weekly Attendance", icon: <CalendarRange />, page: () => <WeeklyAttendance /> },
  { id: "platform", label: "Platform Usage", icon: <MonitorSmartphone />, page: () => <PlatformUsage /> },
  { id: "progress", label: "Syllabus Progress", icon: <BookOpenCheck />, page: () => <SyllabusProgress /> },
]
const UPDATE = { id: "update", label: "Update Data", icon: <Upload />, page: () => <UpdateData /> }

function useHashRoute() {
  const get = () => window.location.hash.replace(/^#\/?/, "") || "summary"
  const [route, setRoute] = useState(get)
  useEffect(() => {
    const on = () => setRoute(get())
    window.addEventListener("hashchange", on)
    return () => window.removeEventListener("hashchange", on)
  }, [])
  return route
}

function Shell() {
  const { data, error, yop, setYop, source } = useStore()
  const route = useHashRoute()
  const active = [...NAV, UPDATE].find((n) => n.id === route) ?? NAV[0]
  const needsData = active.id !== "update"

  useEffect(() => {
    window.scrollTo(0, 0)
  }, [route])

  return (
    <div className="min-h-screen">
      {/* Brand + navigation */}
      <header className="no-print sticky top-0 z-30 border-b border-slate-200/80 bg-white/90 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-[1400px] items-center gap-6 px-4 sm:px-8">
          <a href="#/summary" className="flex shrink-0 items-center gap-3">
            <img src={auLogo} alt="Anurag University" className="h-8 w-auto sm:h-9" />
          </a>
          <span className="hidden h-8 w-px bg-slate-200 lg:block" />
          <nav className="flex min-w-0 flex-1 items-center gap-1 overflow-x-auto [scrollbar-width:none]">
            {NAV.map((n) => (
              <a
                key={n.id}
                href={`#/${n.id}`}
                className={cn(
                  "flex shrink-0 items-center gap-2 rounded-full px-3.5 py-2 text-[13.5px] font-medium transition-all [&_svg]:size-4",
                  n.id === active.id
                    ? "bg-[var(--au-navy)] text-white shadow-md shadow-[var(--au-navy)]/20"
                    : "text-slate-600 hover:bg-slate-100 hover:text-slate-900",
                )}
              >
                {n.icon}
                <span className="hidden md:inline">{n.label}</span>
              </a>
            ))}
          </nav>
          <div className="flex shrink-0 items-center gap-4">
            <a
              href="#/update"
              title="Update data"
              className={cn(
                "grid size-9 place-items-center rounded-full border text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 [&_svg]:size-4",
                active.id === "update" && "border-[var(--au-navy)] text-[var(--au-navy)]",
              )}
            >
              <Upload />
            </a>
            <div className="hidden items-center gap-2 sm:flex">
              <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-400">Powered by</span>
              <img src={bytexlLogo} alt="ByteXL" className="h-6 w-auto" />
            </div>
          </div>
        </div>
      </header>

      {/* Context strip: data date + year filter */}
      {data && needsData && (
        <div className="no-print border-b border-slate-200/70 bg-white/60">
          <div className="mx-auto flex max-w-[1400px] flex-wrap items-center gap-3 px-4 py-2.5 sm:px-8">
            <div className="flex flex-wrap items-center gap-2 text-[13px] text-muted-foreground">
              <span className="relative flex size-2">
                <span className="absolute inline-flex size-full animate-ping rounded-full bg-emerald-400 opacity-60" />
                <span className="relative inline-flex size-2 rounded-full bg-emerald-500" />
              </span>
              <span>Data updated till <b className="text-foreground">{fmtDate(data.attendanceTo, true)}</b></span>
              <span className="text-slate-300">·</span>
              <span>Week <b className="text-foreground">{weekOf(data.attendanceTo, data.programStart)}</b> of 10</span>
              {source === "local" && <Badge variant="warn">Showing your upload (this browser only)</Badge>}
            </div>
            <div className="ml-auto">
              <Segmented<Yop>
                value={yop}
                onChange={setYop}
                options={[{ value: "all", label: "Both batches" }, { value: "2028", label: "2028 batch" }, { value: "2029", label: "2029 batch" }]}
              />
            </div>
          </div>
        </div>
      )}

      <main className="print-full mx-auto max-w-[1400px] px-4 py-7 sm:px-8">
        {needsData && !data ? (
          error ? (
            <div className="rounded-xl border bg-card p-8 text-sm">
              {error} <a className="font-medium text-primary underline" href="#/update">Go to Update Data</a>
            </div>
          ) : (
            <div className="flex items-center justify-center gap-2 py-24 text-sm text-muted-foreground">
              <Loader2 className="size-4 animate-spin" /> Loading dashboard…
            </div>
          )
        ) : (
          active.page()
        )}

        <footer className="mt-14 flex flex-wrap items-center justify-between gap-4 border-t pt-6">
          <div className="flex items-center gap-4">
            <img src={auLogo} alt="Anurag University" className="h-6 w-auto opacity-90" />
            <span className="text-xs text-muted-foreground">Office of Industry Alliances · Skilling Program</span>
          </div>
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            Designed, built &amp; deployed on <b className="text-foreground">Nimbus</b> by
            <img src={bytexlLogo} alt="ByteXL" className="h-5 w-auto" />
          </div>
        </footer>
      </main>
    </div>
  )
}

export default function App() {
  return (
    <DataProvider>
      <Shell />
    </DataProvider>
  )
}
