import { ChevronDown } from "lucide-react"
import { cn } from "@/lib/utils"

export interface Option { value: string; label: string }

export function Select({
  value, onChange, options, label, className,
}: { value: string; onChange: (v: string) => void; options: Option[]; label?: string; className?: string }) {
  return (
    <label className={cn("relative inline-flex flex-col gap-1", className)}>
      {label && <span className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">{label}</span>}
      <span className="relative">
        <select
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="h-9 w-full appearance-none rounded-lg border bg-card pl-3 pr-8 text-sm shadow-sm outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer"
        >
          {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
        </select>
        <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
      </span>
    </label>
  )
}
