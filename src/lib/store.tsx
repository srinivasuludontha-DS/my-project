import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react"
import type { DashboardData, Yop } from "./types"

const LOCAL_KEY = "au-skilling-dashboard:data"

type Source = "published" | "local"

interface Store {
  data: DashboardData | null
  published: DashboardData | null
  source: Source
  error: string | null
  /** true when the dashboard runs with its server, so uploads can be published for everyone */
  serverMode: boolean
  yop: Yop
  setYop: (y: Yop) => void
  useLocal: (d: DashboardData) => void
  resetToPublished: () => void
  setPublished: (d: DashboardData) => void
  reload: () => void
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

async function getJson<T>(url: string): Promise<T> {
  const r = await fetch(url, { cache: "no-store" })
  if (!r.ok || !(r.headers.get("content-type") ?? "").includes("json")) throw new Error(`HTTP ${r.status}`)
  return r.json() as Promise<T>
}

export function DataProvider({ children }: { children: ReactNode }) {
  const [published, setPublishedState] = useState<DashboardData | null>(null)
  const [local, setLocal] = useState<DashboardData | null>(() => readLocal())
  const [error, setError] = useState<string | null>(null)
  const [serverMode, setServerMode] = useState(false)
  const [yop, setYop] = useState<Yop>("all")
  const [tick, setTick] = useState(0)

  useEffect(() => {
    let cancelled = false
    ;(async () => {
      try {
        // 1. the server (shared data that anyone can publish with the admin password)
        const d = await getJson<DashboardData>("./api/data")
        if (cancelled) return
        setServerMode(true)
        setPublishedState(d)
        setError(null)
      } catch {
        // 2. static hosting fallback: the data file bundled with the site
        try {
          const d = await getJson<DashboardData>(`./data/dashboard-data.json?v=${Date.now()}`)
          if (cancelled) return
          setServerMode(false)
          setPublishedState(d)
          setError(null)
        } catch (e) {
          if (!cancelled) setError(`Could not load dashboard data (${(e as Error).message}). Upload the CSVs on the Update Data page.`)
        }
      }
    })()
    return () => {
      cancelled = true
    }
  }, [tick])

  // A browser-only upload wins only while it is newer than what is published.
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

  const setPublished = useCallback(
    (d: DashboardData) => {
      setPublishedState(d)
      resetToPublished()
    },
    [resetToPublished],
  )

  return (
    <Ctx.Provider
      value={{
        data, published, source: useLocalData ? "local" : "published", error, serverMode, yop, setYop,
        useLocal, resetToPublished, setPublished, reload: () => setTick((t) => t + 1),
      }}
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

/** Publish data through the server. Throws with a readable message on failure. */
export async function publishToServer(d: DashboardData, password: string) {
  const r = await fetch("./api/data", {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-Admin-Password": password },
    body: JSON.stringify(d),
  })
  const body = await r.json().catch(() => ({}))
  if (!r.ok) throw new Error(body.error ?? `Upload failed (HTTP ${r.status})`)
}

export async function verifyPassword(password: string) {
  const r = await fetch("./api/verify", { method: "POST", headers: { "X-Admin-Password": password } })
  const body = await r.json().catch(() => ({}))
  if (!r.ok) throw new Error(body.error ?? `HTTP ${r.status}`)
}
