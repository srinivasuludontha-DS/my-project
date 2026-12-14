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

const NAV: { id: string; label: string; icon: ReactNode; page: () => ReactNode }[] = [
  { id: "summary", label: "Summary", icon: <LayoutDashboard />, page: () => <Summary /> },
  { id: "weekly", label: "Weekly Attendance", icon: <CalendarRange />, page: () => <WeeklyAttendance /> },
  { id: "platform", label: "Platform Usage", icon: <MonitorSmartphone />, page: () => <PlatformUsage /> },
  { id: "progress", label: "Syllabus Progress", icon: <BookOpenCheck />, page: () => <SyllabusProgress /> },
  { id: "update", label: "Update Data", icon: <Upload />, page: () => <UpdateData /> },
]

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
  const active = NAV.find((n) => n.id === route) ?? NAV[0]
  const needsData = active.id !== "update"

  useEffect(() => { window.scrollTo(0, 0) }, [route])

  return (
    <div className="min-h-screen lg:pl-64">
      {/* Sidebar */}
      <aside className="no-print fixed inset-y-0 left-0 z-30 hidden w-64 flex-col bg-[#0f1229] text-slate-300 lg:flex">
        <div className="flex items-center gap-3 px-5 pb-6 pt-6">
          <div className="grid size-9 place-items-center rounded-lg bg-gradient-to-br from-indigo-400 to-violet-600 text-sm font-bold text-white shadow-lg shadow-indigo-900/40">
            AU
          </div>
          <div className="leading-tight">
            <p className="text-sm font-semibold text-white">Anurag University</p>
            <p className="text-xs text-slate-400">Skilling Program</p>
          </div>
        </div>
        <nav className="flex-1 space-y-0.5 px-3">
          {NAV.map((n) => (
            <a
              key={n.id}
              href={`#/${n.id}`}
              className={cn(
                "flex items-center gap-3 rounded-lg px-3 py-2 text-[13.5px] font-medium transition-colors [&_svg]:size-[18px]",
                n.id === active.id ? "bg-white/10 text-white" : "hover:bg-white/5 hover:text-white",
                n.id === "update" && "mt-4",
              )}
            >
              {n.icon}
              {n.label}
            </a>
          ))}
        </nav>
        <div className="m-3 rounded-xl bg-white/5 p-4 text-xs">
          <p className="font-semibold text-white">ByteXL Nimbus</p>
          <p className="mt-1 leading-relaxed text-slate-400">Built and deployed on Nimbus — ByteXL’s project development-to-deployment platform.</p>
        </div>
      </aside>

      {/* Top bar */}
      <header className="no-print sticky top-0 z-20 border-b bg-background/85 backdrop-blur">
        <div className="flex flex-wrap items-center gap-3 px-4 py-3 sm:px-8">
          <div className="lg:hidden">
            <select
              value={active.id}
              onChange={(e) => (window.location.hash = `#/${e.target.value}`)}
              className="h-9 rounded-lg border bg-card px-2 text-sm"
            >
              {NAV.map((n) => <option key={n.id} value={n.id}>{n.label}</option>)}
            </select>
          </div>
          {data && (
            <div className="flex flex-wrap items-center gap-2 text-[13px] text-muted-foreground">
              <Badge variant="default">Week {weekOf(data.attendanceTo, data.programStart)}</Badge>
              <span>Data updated till <b className="text-foreground">{fmtDate(data.attendanceTo, true)}</b></span>
              {source === "local" && <Badge variant="warn">Showing your upload (this browser only)</Badge>}
            </div>
          )}
          <div className="ml-auto flex items-center gap-2">
            <span className="hidden text-xs font-medium text-muted-foreground sm:inline">Year</span>
            <Segmented<Yop>
              value={yop}
              onChange={setYop}
              options={[{ value: "all", label: "Both" }, { value: "2028", label: "2028 batch" }, { value: "2029", label: "2029 batch" }]}
            />
          </div>
        </div>
      </header>

      <main className="print-full mx-auto max-w-[1400px] px-4 py-7 sm:px-8">
        {needsData && !data ? (
          error ? (
            <div className="rounded-xl border bg-card p-8 text-sm">
              {error} <a className="font-medium text-primary underline" href="#/update">Go to Update Data</a>
            </div>
          ) : (
            <div className="flex items-center gap-2 py-24 text-sm text-muted-foreground justify-center">
              <Loader2 className="size-4 animate-spin" /> Loading dashboard…
            </div>
          )
        ) : (
          active.page()
        )}
        <footer className="mt-12 border-t pt-5 text-xs text-muted-foreground">
          Anurag University · Office of Industry Alliances · Skilling Program dashboard by ByteXL — built &amp; deployed on Nimbus.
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
