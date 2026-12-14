import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react"
import type { DashboardData, Yop } from "./types"

const LOCAL_KEY = "au-skilling-dashboard:data"

type Source = "published" | "local"

interface Store {
  data: DashboardData | null
  published: DashboardData | null
  source: Source
  error: string | null
  yop: Yop
  setYop: (y: Yop) => void
  useLocal: (d: DashboardData) => void
  resetToPublished: () => void
}

const Ctx = createContext<Store | null>(null)

function readLocal(): DashboardData | null {
  try {
    const raw = localStorage.getItem(LOCAL_KEY)
    return raw ? (JSON.parse(raw) as DashboardData) : null
  } catch {
    return null
  }
}

export function DataProvider({ children }: { children: ReactNode }) {
  const [published, setPublished] = useState<DashboardData | null>(null)
  const [local, setLocal] = useState<DashboardData | null>(() => readLocal())
  const [error, setError] = useState<string | null>(null)
  const [yop, setYop] = useState<Yop>("all")

  useEffect(() => {
    fetch(`./data/dashboard-data.json?v=${Date.now()}`)
      .then((r) => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`)
        return r.json()
      })
      .then((d: DashboardData) => setPublished(d))
      .catch((e) => setError(`Could not load published data (${e.message}). Upload the CSVs on the Update Data page.`))
  }, [])

  // A local upload wins only while it is newer than what is published.
  const useLocalData = !!local && (!published || local.generatedAt > published.generatedAt)
  const data = useLocalData ? local : published

  const useLocal = useCallback((d: DashboardData) => {
    setLocal(d)
    try {
      localStorage.setItem(LOCAL_KEY, JSON.stringify(d))
    } catch {
      /* storage full or blocked: keep in memory only */
    }
  }, [])

  const resetToPublished = useCallback(() => {
    setLocal(null)
    try {
      localStorage.removeItem(LOCAL_KEY)
    } catch {
      /* ignore */
    }
  }, [])

  return (
    <Ctx.Provider
      value={{ data, published, source: useLocalData ? "local" : "published", error, yop, setYop, useLocal, resetToPublished }}
    >
      {children}
    </Ctx.Provider>
  )
}

export function useStore() {
  const s = useContext(Ctx)
  if (!s) throw new Error("useStore outside DataProvider")
  return s
}

/** Convenience: the loaded data (pages render only once it exists). */
export function useData() {
  const s = useStore()
  return s.data as DashboardData
}
