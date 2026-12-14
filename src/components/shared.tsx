import type { ReactNode } from "react"
import { ArrowDownRight, ArrowUpRight, Minus } from "lucide-react"
import { cn } from "@/lib/utils"
import { band, fmtPct } from "@/lib/metrics"
import { Card } from "@/components/ui/card"
import { Segmented } from "@/components/ui/segmented"
import { Select } from "@/components/ui/select"
import { TableCell, TableHead } from "@/components/ui/table"
import { LEVEL_LABEL, splitKey, type Level } from "@/lib/groups"

export function PageHeader({ title, description, actions }: { title: string; description?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="print-break relative mb-6 overflow-hidden rounded-2xl bg-[#1d2347] px-6 py-6 text-white shadow-lg shadow-[#1d2347]/15 sm:px-8">
      <div className="pointer-events-none absolute inset-0">
        <div className="absolute -left-16 -top-20 size-56 rounded-full bg-[#be1e2d] opacity-30 blur-3xl" />
        <div className="absolute -bottom-24 right-24 size-72 rounded-full bg-[#1fa2f2] opacity-25 blur-3xl" />
        <div className="absolute inset-0 opacity-[0.07]" style={{ backgroundImage: "radial-gradient(#fff 1px, transparent 1px)", backgroundSize: "22px 22px" }} />
      </div>
      <div className="relative flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-[26px] font-semibold tracking-tight">{title}</h1>
          {description && <p className="mt-1 text-sm text-white/70 [&_b]:text-white">{description}</p>}
        </div>
        {actions && <div className="no-print flex flex-wrap items-end gap-2 text-foreground">{actions}</div>}
      </div>
    </div>
  )
}

/** Delta chip. `goodWhenUp` flips the colour logic for metrics where lower is better. */
export function Delta({ value, unit = "%", goodWhenUp = true, className }: { value: number; unit?: string; goodWhenUp?: boolean; className?: string }) {
  if (!Number.isFinite(value)) return <span className={cn("text-xs text-muted-foreground", className)}>—</span>
  value = Math.round(value)
  const flat = value === 0
  const up = value > 0
  const good = flat ? null : up === goodWhenUp
  const Icon = flat ? Minus : up ? ArrowUpRight : ArrowDownRight
  return (
    <span
      className={cn(
        "inline-flex items-center gap-0.5 whitespace-nowrap rounded-md px-1.5 py-0.5 text-xs font-semibold tabular",
        good === null && "bg-muted text-muted-foreground",
        good === true && "bg-emerald-50 text-emerald-700",
        good === false && "bg-red-50 text-red-700",
        className,
      )}
    >
      <Icon className="size-3.5" aria-hidden />
      {flat ? "No change" : `${value > 0 ? "+" : "−"}${Math.abs(value)}${unit}`}
    </span>
  )
}

export function KpiTile({
  label, value, sub, delta, icon, accent, footer,
}: { label: string; value: ReactNode; sub?: ReactNode; delta?: ReactNode; icon?: ReactNode; accent?: string; footer?: ReactNode }) {
  return (
    <Card className="print-break relative overflow-hidden p-5 transition-shadow hover:shadow-md">
      <div className="absolute inset-x-0 top-0 h-[3px]" style={{ background: accent ?? "var(--primary)" }} />
      <div className="flex items-start justify-between gap-3">
        <p className="text-[13px] font-medium text-muted-foreground">{label}</p>
        {icon && <span className="grid size-9 place-items-center rounded-xl [&_svg]:size-[18px]" style={{ color: accent ?? "var(--primary)", background: `color-mix(in srgb, ${accent ?? "var(--primary)"} 12%, white)` }}>{icon}</span>}
      </div>
      <div className="mt-2 flex flex-wrap items-baseline gap-2">
        <span className="text-[28px] font-semibold leading-none tracking-tight tabular">{value}</span>
        {delta}
      </div>
      {sub && <p className="mt-2 text-xs text-muted-foreground">{sub}</p>}
      {footer && <div className="mt-3">{footer}</div>}
    </Card>
  )
}

const BAND_STYLE = {
  good: { dot: "var(--good)", text: "text-emerald-700", label: "Good" },
  watch: { dot: "var(--warning)", text: "text-amber-700", label: "Watch" },
  low: { dot: "var(--critical)", text: "text-red-700", label: "Low" },
  none: { dot: "#cbd5e1", text: "text-muted-foreground", label: "" },
}

/** Attendance % with a status dot. Colour never stands alone: the number is always shown. */
export function Rate({ value, showLabel = false, digits = 0 }: { value: number; showLabel?: boolean; digits?: number }) {
  if (!Number.isFinite(value)) return <span className="text-xs text-muted-foreground">—</span>
  const b = BAND_STYLE[band(value)]
  return (
    <span className="inline-flex items-center gap-1.5 tabular">
      <span className="size-2 rounded-full" style={{ background: b.dot }} aria-hidden />
      <span className="font-medium">{fmtPct(value, digits)}</span>
      {showLabel && b.label && <span className={cn("text-[11px] font-medium", b.text)}>{b.label}</span>}
    </span>
  )
}

export function BandLegend() {
  return (
    <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
      <span className="inline-flex items-center gap-1.5"><span className="size-2 rounded-full bg-[var(--good)]" />Good (80% and above)</span>
      <span className="inline-flex items-center gap-1.5"><span className="size-2 rounded-full bg-[var(--warning)]" />Average (65–79%)</span>
      <span className="inline-flex items-center gap-1.5"><span className="size-2 rounded-full bg-[var(--critical)]" />Low (below 65%)</span>
    </div>
  )
}

/** Year / Branch / Section switch, plus a branch picker when looking at sections. */
export function LevelControls({
  level, onLevel, branch, onBranch, branches,
}: { level: Level; onLevel: (l: Level) => void; branch: string; onBranch: (b: string) => void; branches: string[] }) {
  return (
    <div className="no-print flex flex-wrap items-center gap-2">
      <Segmented<Level>
        value={level}
        onChange={onLevel}
        options={(["year", "branch", "section"] as Level[]).map((l) => ({ value: l, label: LEVEL_LABEL[l] }))}
      />
      {level === "section" && (
        <Select value={branch} onChange={onBranch} options={[{ value: "all", label: "All branches" }, ...branches.map((b) => ({ value: b, label: b }))]} />
      )}
    </div>
  )
}

export function GroupCells({ k, level }: { k: string; level: Level }) {
  const c = splitKey(k, level)
  return (
    <>
      <TableCell className="font-medium whitespace-nowrap">{c.year} batch</TableCell>
      {level !== "year" && <TableCell className="font-medium">{c.branch}</TableCell>}
      {level === "section" && <TableCell className="font-medium whitespace-nowrap">{c.section}</TableCell>}
    </>
  )
}

export function GroupHeads({ level }: { level: Level }) {
  return (
    <>
      <TableHead>Year</TableHead>
      {level !== "year" && <TableHead>Branch</TableHead>}
      {level === "section" && <TableHead>Section</TableHead>}
    </>
  )
}

export function SeriesKey({ items }: { items: { label: string; color: string; dashed?: boolean }[] }) {
  return (
    <div className="flex flex-wrap items-center gap-4 text-xs text-muted-foreground">
      {items.map((i) => (
        <span key={i.label} className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-[3px]" style={{ background: i.color }} />
          {i.label}
        </span>
      ))}
    </div>
  )
}

export const YOP_COLOR: Record<string, string> = { "2028": "var(--series-2028)", "2029": "var(--series-2029)" }
export const YOP_HEX: Record<string, string> = { "2028": "#257de0", "2029": "#f47230" }

/** Shared tooltip shell for Recharts */
export function ChartTip({ active, payload, label, fmt, labelFmt }: {
  active?: boolean
  payload?: { name: string; value: number; color: string; dataKey: string; payload: Record<string, unknown> }[]
  label?: string
  fmt?: (v: number, key: string) => string
  labelFmt?: (l: string) => string
}) {
  if (!active || !payload?.length) return null
  return (
    <div className="rounded-lg border bg-card px-3 py-2 text-xs shadow-lg">
      <p className="mb-1 font-semibold">{labelFmt ? labelFmt(String(label)) : label}</p>
      {payload.map((p) => (
        <p key={p.dataKey} className="flex items-center gap-2 tabular">
          <span className="size-2 rounded-full" style={{ background: p.color }} />
          <span className="text-muted-foreground">{p.name}</span>
          <span className="ml-auto pl-3 font-semibold">{fmt ? fmt(p.value, p.dataKey) : p.value}</span>
        </p>
      ))}
    </div>
  )
}

export const axisProps = {
  tick: { fontSize: 11, fill: "#666666" },
  tickLine: false,
  axisLine: { stroke: "#e7e7e7" },
} as const
