/// <reference types="node" />
// The production server for the Docker image (see Dockerfile). It stands
// in for everything Netlify does for the site, so the image runs
// anywhere with no Netlify account:
//
// - serves the Vite build (dist/) with the SPA fallback to index.html
// - proxies /api/chesscom-leaderboard/* to chess.com (netlify.toml)
// - runs /api/player-summary (netlify/functions/player-summary.ts), with a
//   one-day in-memory cache in place of Netlify's CDN cache
// - gives link-preview bots page-specific tags
//   (netlify/edge-functions/link-preview.ts)
// - pings Supabase once a day (netlify/functions/keep-supabase-awake.ts)
//
// The Netlify files are reused as they are: they already speak the web
// standard Request/Response, which Node 22 has built in. esbuild bundles
// this file and everything it imports into one server.mjs.
import { createReadStream } from 'node:fs'
import { readFile, stat } from 'node:fs/promises'
import { createServer } from 'node:http'
import { extname, join, normalize, resolve } from 'node:path'
import playerSummary from '../netlify/functions/player-summary'
import keepSupabaseAwake from '../netlify/functions/keep-supabase-awake'
import linkPreview, {
  config as linkPreviewConfig,
} from '../netlify/edge-functions/link-preview'
import type { IncomingMessage, ServerResponse } from 'node:http'

const PORT = Number(process.env.PORT ?? 8080)
const DIST = resolve(process.env.DIST_DIR ?? 'dist')
const DAY_MS = 24 * 60 * 60 * 1000

const MIME: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.mp3': 'audio/mpeg',
  '.ogg': 'audio/ogg',
  '.wav': 'audio/wav',
  '.txt': 'text/plain; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
  '.webmanifest': 'application/manifest+json',
}

// Paths the edge function ran on: '/profile/*' matches anything under
// /profile/, '/compare' only itself.
const previewPaths = linkPreviewConfig.path.map((pattern) =>
  pattern.endsWith('/*')
    ? (path: string) => path.startsWith(pattern.slice(0, -1))
    : (path: string) => path === pattern,
)
const wantsPreview = (path: string) => previewPaths.some((match) => match(path))

const indexHtml = await readFile(join(DIST, 'index.html'), 'utf8')

function log(message: string) {
  console.log(`[server] ${message}`)
}

async function send(res: ServerResponse, response: Response) {
  const headers: Record<string, string> = {}
  response.headers.forEach((value, key) => {
    // Node works out the body's length and encoding itself.
    if (key !== 'content-length' && key !== 'content-encoding') {
      headers[key] = value
    }
  })
  res.writeHead(response.status, headers)
  res.end(Buffer.from(await response.arrayBuffer()))
}

function toRequest(req: IncomingMessage, url: URL) {
  const headers = new Headers()
  for (const [key, value] of Object.entries(req.headers)) {
    if (typeof value === 'string') headers.set(key, value)
    else if (Array.isArray(value)) headers.set(key, value.join(', '))
  }
  return new Request(url, { method: req.method, headers })
}

// A file inside dist/, or null. normalize() plus the prefix check keeps
// "/../" paths from reaching outside it.
async function staticFile(pathname: string) {
  let path: string
  try {
    path = normalize(join(DIST, decodeURIComponent(pathname)))
  } catch {
    return null
  }
  if (!path.startsWith(DIST)) return null
  try {
    const info = await stat(path)
    return info.isFile() ? { path, size: info.size } : null
  } catch {
    return null
  }
}

// --- /api/chesscom-leaderboard/* ---------------------------------------

async function chessComLeaderboard(url: URL) {
  const rest = url.pathname.slice('/api/chesscom-leaderboard/'.length)
  const upstream = await fetch(
    `https://www.chess.com/callback/leaderboard/${rest}${url.search}`,
    {
      headers: { 'User-Agent': 'ChessStats leaderboard (Docker)' },
      signal: AbortSignal.timeout(10_000),
    },
  )
  return new Response(await upstream.arrayBuffer(), {
    status: upstream.status,
    headers: {
      'Content-Type':
        upstream.headers.get('content-type') ?? 'application/json',
      'Cache-Control': 'public, max-age=300',
    },
  })
}

// --- /api/player-summary, cached a day ----------------------------------

const summaryCache = new Map<
  string,
  { expires: number; body: ArrayBuffer; headers: Headers }
>()
const SUMMARY_CACHE_MAX = 500

async function cachedPlayerSummary(request: Request, url: URL) {
  const key = url.search
  const hit = summaryCache.get(key)
  if (hit && hit.expires > Date.now()) {
    return new Response(hit.body.slice(0), { headers: hit.headers })
  }
  const response = await playerSummary(request)
  if (response.status !== 200) return response
  const body = await response.arrayBuffer()
  if (summaryCache.size >= SUMMARY_CACHE_MAX) {
    // Maps keep insertion order: drop the oldest.
    const oldest = summaryCache.keys().next().value
    if (oldest !== undefined) summaryCache.delete(oldest)
  }
  summaryCache.set(key, {
    expires: Date.now() + DAY_MS,
    body,
    headers: response.headers,
  })
  return new Response(body.slice(0), { headers: response.headers })
}

// --- everything else: static files and the SPA ---------------------------

function spaPage() {
  return new Response(indexHtml, {
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 'no-cache',
    },
  })
}

async function handle(req: IncomingMessage, res: ServerResponse) {
  const url = new URL(req.url ?? '/', `http://${req.headers.host ?? 'localhost'}`)
  const path = url.pathname

  if (path === '/healthz') {
    res.writeHead(200, { 'Content-Type': 'text/plain' }).end('ok')
    return
  }
  if (path.startsWith('/api/chesscom-leaderboard/')) {
    return send(res, await chessComLeaderboard(url))
  }
  if (path === '/api/player-summary') {
    return send(res, await cachedPlayerSummary(toRequest(req, url), url))
  }
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.writeHead(405, { Allow: 'GET, HEAD' }).end()
    return
  }

  const file = path === '/' ? null : await staticFile(path)
  if (file) {
    const type = MIME[extname(file.path).toLowerCase()]
    res.writeHead(200, {
      'Content-Type': type ?? 'application/octet-stream',
      'Content-Length': file.size,
      // Vite puts a content hash in every name under assets/.
      'Cache-Control': path.startsWith('/assets/')
        ? 'public, max-age=31536000, immutable'
        : 'public, max-age=3600',
    })
    if (req.method === 'HEAD') res.end()
    else createReadStream(file.path).pipe(res)
    return
  }

  // A path with an extension that isn't in dist/ is a missing file, not
  // an app route: 404 rather than index.html.
  if (extname(path)) {
    res.writeHead(404, { 'Content-Type': 'text/plain' }).end('Not found')
    return
  }

  if (wantsPreview(path)) {
    const request = toRequest(req, url)
    return send(res, await linkPreview(request, { next: async () => spaPage() }))
  }
  return send(res, spaPage())
}

const server = createServer((req, res) => {
  handle(req, res).catch((error: unknown) => {
    console.error(`[server] ${req.method} ${req.url} failed:`, error)
    if (!res.headersSent) res.writeHead(500, { 'Content-Type': 'text/plain' })
    res.end('Internal error')
  })
})

server.listen(PORT, () => log(`listening on :${PORT}, serving ${DIST}`))

// Netlify ran this on a daily schedule; here it's a timer. Without the
// Supabase settings there's nothing to keep awake.
if (process.env.VITE_SUPABASE_URL && process.env.VITE_SUPABASE_ANON_KEY) {
  const ping = () =>
    keepSupabaseAwake().catch((error: unknown) =>
      console.error('[server] keep-supabase-awake failed:', error),
    )
  void ping()
  setInterval(ping, DAY_MS).unref()
} else {
  log('Supabase settings not set at runtime: skipping the daily keep-awake')
}

for (const signal of ['SIGTERM', 'SIGINT'] as const) {
  process.on(signal, () => {
    log(`${signal}: shutting down`)
    server.close(() => process.exit(0))
    setTimeout(() => process.exit(0), 5000).unref()
  })
}
