/**
 * Anurag University Skilling Dashboard – server
 *
 * - Serves the built dashboard (dist/)
 * - GET  /api/data    -> current dashboard data (everyone)
 * - GET  /api/status  -> when data was last published
 * - POST /api/verify  -> check the admin password
 * - POST /api/data    -> publish new data (admin password required)
 *
 * Settings (environment variables, all optional):
 *   PORT            port to listen on              (default 5173)
 *   ADMIN_PASSWORD  password for uploading data    (default: generated once, saved in storage/admin-password.txt)
 *   DATA_DIR        where uploaded data is stored  (default ./storage) – keep this on persistent storage
 *
 * No npm packages needed: only Node.js built-ins.
 */
import { createServer } from "node:http"
import { existsSync, mkdirSync, readFileSync, readdirSync, renameSync, statSync, unlinkSync, writeFileSync, createReadStream } from "node:fs"
import { dirname, extname, join, normalize, resolve } from "node:path"
import { randomBytes, timingSafeEqual } from "node:crypto"
import { fileURLToPath } from "node:url"

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..")
const DIST = join(ROOT, "dist")
const DATA_DIR = resolve(process.env.DATA_DIR ?? join(ROOT, "storage"))
const DATA_FILE = join(DATA_DIR, "dashboard-data.json")
const HISTORY_DIR = join(DATA_DIR, "history")
const BUNDLED_FILE = join(DIST, "data", "dashboard-data.json")
const PORT = Number(process.env.PORT ?? 5173)
const MAX_BODY = 40 * 1024 * 1024
const KEEP_HISTORY = 15

mkdirSync(HISTORY_DIR, { recursive: true })

// ---------- admin password ----------
function loadPassword() {
  if (process.env.ADMIN_PASSWORD) return { pw: process.env.ADMIN_PASSWORD, from: "ADMIN_PASSWORD environment variable" }
  const f = join(DATA_DIR, "admin-password.txt")
  if (existsSync(f)) return { pw: readFileSync(f, "utf8").trim(), from: f }
  const pw = randomBytes(6).toString("base64url")
  writeFileSync(f, pw + "\n", { mode: 0o600 })
  return { pw, from: f + " (newly generated)" }
}
const { pw: ADMIN_PASSWORD, from: PASSWORD_SOURCE } = loadPassword()

function passwordOk(given) {
  if (typeof given !== "string") return false
  const a = Buffer.from(given)
  const b = Buffer.from(ADMIN_PASSWORD)
  return a.length === b.length && timingSafeEqual(a, b)
}

// simple brute-force brake: 10 wrong attempts per IP per 10 minutes
const failures = new Map()
function tooManyFailures(ip) {
  const f = failures.get(ip)
  if (!f) return false
  if (Date.now() - f.since > 10 * 60 * 1000) {
    failures.delete(ip)
    return false
  }
  return f.count >= 10
}
function noteFailure(ip) {
  const f = failures.get(ip) ?? { count: 0, since: Date.now() }
  f.count++
  failures.set(ip, f)
}

// ---------- data ----------
function currentDataPath() {
  return existsSync(DATA_FILE) ? DATA_FILE : existsSync(BUNDLED_FILE) ? BUNDLED_FILE : null
}

function validate(d) {
  if (!d || typeof d !== "object") return "Data is not an object"
  if (d.version !== 1) return "Unknown data version"
  for (const k of ["sessions", "students", "platform", "never", "plan"]) if (!Array.isArray(d[k])) return `Missing ${k}`
  if (!d.sessions.length) return "No attendance sessions in the data"
  if (typeof d.attendanceTo !== "string") return "Missing attendance date"
  return null
}

function save(json) {
  if (existsSync(DATA_FILE)) {
    const stamp = new Date().toISOString().replace(/[:.]/g, "-")
    renameSync(DATA_FILE, join(HISTORY_DIR, `dashboard-data-${stamp}.json`))
    const old = readdirSync(HISTORY_DIR).filter((f) => f.endsWith(".json")).sort()
    for (const f of old.slice(0, Math.max(0, old.length - KEEP_HISTORY))) unlinkSync(join(HISTORY_DIR, f))
  }
  const tmp = DATA_FILE + ".tmp"
  writeFileSync(tmp, json)
  renameSync(tmp, DATA_FILE)
}

// ---------- http helpers ----------
const MIME = {
  ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8", ".png": "image/png", ".svg": "image/svg+xml", ".ico": "image/x-icon",
  ".woff2": "font/woff2", ".woff": "font/woff", ".csv": "text/csv; charset=utf-8", ".txt": "text/plain; charset=utf-8",
}

function send(res, status, body, headers = {}) {
  res.writeHead(status, { "Cache-Control": "no-store", ...headers })
  res.end(body)
}
const sendJson = (res, status, obj) => send(res, status, JSON.stringify(obj), { "Content-Type": MIME[".json"] })

function readBody(req) {
  return new Promise((ok, fail) => {
    const chunks = []
    let size = 0
    req.on("data", (c) => {
      size += c.length
      if (size > MAX_BODY) {
        fail(new Error("Upload is too large"))
        req.destroy()
      } else chunks.push(c)
    })
    req.on("end", () => ok(Buffer.concat(chunks).toString("utf8")))
    req.on("error", fail)
  })
}

function serveFile(res, file) {
  const ext = extname(file)
  const immutable = file.includes(`${join(DIST, "assets")}`)
  res.writeHead(200, {
    "Content-Type": MIME[ext] ?? "application/octet-stream",
    "Cache-Control": immutable ? "public, max-age=31536000, immutable" : "no-cache",
  })
  createReadStream(file).pipe(res)
}

// ---------- server ----------
const server = createServer(async (req, res) => {
  const ip = req.headers["x-forwarded-for"]?.toString().split(",")[0].trim() || req.socket.remoteAddress || "?"
  // Work out the path relative to wherever the app is mounted (e.g. behind /proxy/5173/)
  const url = new URL(req.url ?? "/", "http://x")
  const path = decodeURIComponent(url.pathname)
  const apiAt = path.indexOf("/api/")
  const api = apiAt >= 0 ? path.slice(apiAt + 4) : null

  try {
    if (api === "/data" && req.method === "GET") {
      const p = currentDataPath()
      if (!p) return sendJson(res, 404, { error: "No data published yet" })
      return send(res, 200, readFileSync(p), { "Content-Type": MIME[".json"] })
    }

    if (api === "/status" && req.method === "GET") {
      const p = currentDataPath()
      return sendJson(res, 200, {
        uploads: true,
        source: p === DATA_FILE ? "uploaded" : p ? "bundled" : "none",
        updatedAt: p ? statSync(p).mtime.toISOString() : null,
      })
    }

    if ((api === "/verify" || api === "/data") && req.method === "POST") {
      if (tooManyFailures(ip)) return sendJson(res, 429, { error: "Too many wrong passwords. Try again in 10 minutes." })
      if (!passwordOk(req.headers["x-admin-password"])) {
        noteFailure(ip)
        return sendJson(res, 401, { error: "Wrong admin password" })
      }
      failures.delete(ip)
      if (api === "/verify") return sendJson(res, 200, { ok: true })

      const body = await readBody(req)
      let data
      try {
        data = JSON.parse(body)
      } catch {
        return sendJson(res, 400, { error: "Upload is not valid JSON" })
      }
      const problem = validate(data)
      if (problem) return sendJson(res, 400, { error: problem })
      save(JSON.stringify(data))
      console.log(`[${new Date().toISOString()}] Data published from ${ip}: attendance ${data.attendanceFrom} → ${data.attendanceTo}`)
      return sendJson(res, 200, { ok: true, attendanceTo: data.attendanceTo })
    }

    if (api !== null) return sendJson(res, 404, { error: "Unknown API" })
    if (req.method !== "GET" && req.method !== "HEAD") return send(res, 405, "Method not allowed")

    // static files (any mount prefix: take the part after the last known folder)
    let rel = path
    for (const marker of ["/assets/", "/data/"]) {
      const i = path.lastIndexOf(marker)
      if (i >= 0) {
        rel = path.slice(i)
        break
      }
    }
    if (!rel.startsWith("/assets/") && !rel.startsWith("/data/")) {
      const last = path.slice(path.lastIndexOf("/"))
      rel = last === "/" || !extname(last) ? "/index.html" : last
    }
    const file = normalize(join(DIST, rel))
    if (!file.startsWith(DIST)) return send(res, 403, "Forbidden")
    if (existsSync(file) && statSync(file).isFile()) return serveFile(res, file)
    return serveFile(res, join(DIST, "index.html"))
  } catch (e) {
    console.error(e)
    return sendJson(res, 500, { error: e.message ?? "Server error" })
  }
})

if (!existsSync(join(DIST, "index.html"))) {
  console.error("dist/ not found. Run `npm run build` first.")
  process.exit(1)
}

server.listen(PORT, "0.0.0.0", () => {
  console.log(`\nAU Skilling Dashboard running on http://localhost:${PORT}`)
  console.log(`Data folder: ${DATA_DIR}`)
  console.log(`Admin password: ${ADMIN_PASSWORD}   (from ${PASSWORD_SOURCE})\n`)
})
