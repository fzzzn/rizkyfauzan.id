import { isPublicIp, isValidIp } from '../../shared/utils/ip'

interface DohAnswer {
  type: number
  data: string
}

interface DohResponse {
  Answer?: DohAnswer[]
}

export interface HttpHeaderEntry {
  name: string
  value: string
}

export interface HttpHop {
  url: string
  status: number
  statusText: string
  method: 'HEAD' | 'GET'
  latencyMs: number
  location: string | null
  headers: HttpHeaderEntry[]
}

export interface SecurityHeaderCheck {
  name: string
  label: string
  present: boolean
  value: string | null
}

export interface HeadersCheckResult {
  inputUrl: string
  finalUrl: string
  redirectCount: number
  hops: HttpHop[]
  securityHeaders: SecurityHeaderCheck[]
}

const MAX_REDIRECTS = 6
const MAX_HEADER_VALUE_LEN = 600
const BLOCKED_SUFFIXES = ['.localhost', '.local', '.internal', '.arpa', '.home']
const SECURITY_HEADER_DEFS: Array<{ name: string; label: string }> = [
  { name: 'strict-transport-security', label: 'HSTS' },
  { name: 'content-security-policy', label: 'CSP' },
  { name: 'x-content-type-options', label: 'X-Content-Type-Options' },
  { name: 'x-frame-options', label: 'X-Frame-Options' },
  { name: 'referrer-policy', label: 'Referrer-Policy' },
  { name: 'permissions-policy', label: 'Permissions-Policy' },
]

function normalizeUrl(raw: string): URL {
  const trimmed = raw.trim()
  if (!trimmed) {
    throw createError({ statusCode: 400, statusMessage: 'Enter a URL to inspect.' })
  }
  const candidate = /^[a-z][a-z0-9+.-]*:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`
  let parsed: URL
  try {
    parsed = new URL(candidate)
  } catch {
    throw createError({ statusCode: 400, statusMessage: 'Invalid URL format.' })
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw createError({ statusCode: 400, statusMessage: 'Only http:// and https:// URLs are allowed.' })
  }
  if (parsed.username || parsed.password) {
    throw createError({ statusCode: 400, statusMessage: 'URLs with embedded credentials are not allowed.' })
  }
  if (parsed.port && parsed.port !== '80' && parsed.port !== '443') {
    throw createError({ statusCode: 400, statusMessage: 'Only default HTTP/HTTPS ports (80, 443) are allowed.' })
  }
  return parsed
}

function extractBareHost(url: URL): string {
  return url.hostname.toLowerCase().replace(/^\[|\]$/g, '').replace(/\.$/, '')
}

async function resolvePublicIps(hostname: string, recordType: 'A' | 'AAAA'): Promise<string[]> {
  const dohUrl = new URL('https://cloudflare-dns.com/dns-query')
  dohUrl.searchParams.set('name', hostname)
  dohUrl.searchParams.set('type', recordType)

  const response = await fetch(dohUrl.toString(), {
    headers: { Accept: 'application/dns-json' },
    signal: AbortSignal.timeout(4000),
  })
  if (!response.ok) return []

  const data = await response.json() as DohResponse
  const expectedType = recordType === 'A' ? 1 : 28
  return (data.Answer || [])
    .filter(ans => ans.type === expectedType && typeof ans.data === 'string')
    .map(ans => ans.data.trim())
}

async function assertSafePublicTarget(url: URL): Promise<void> {
  const host = extractBareHost(url)
  if (!host) {
    throw createError({ statusCode: 400, statusMessage: 'Invalid hostname.' })
  }
  if (host === 'localhost' || BLOCKED_SUFFIXES.some(suffix => host.endsWith(suffix))) {
    throw createError({ statusCode: 403, statusMessage: 'Private or local hostnames are blocked.' })
  }

  if (isValidIp(host)) {
    if (!isPublicIp(host)) {
      throw createError({ statusCode: 403, statusMessage: 'Private or reserved IP addresses are blocked.' })
    }
    return
  }

  if (!host.includes('.')) {
    throw createError({ statusCode: 403, statusMessage: 'Single-label hostnames are blocked.' })
  }

  const [ipv4s, ipv6s] = await Promise.all([
    resolvePublicIps(host, 'A'),
    resolvePublicIps(host, 'AAAA'),
  ])
  const allIps = [...ipv4s, ...ipv6s]

  if (allIps.length === 0) {
    throw createError({ statusCode: 502, statusMessage: `Could not resolve DNS records for ${host}.` })
  }

  const unsafe = allIps.find(ip => !isPublicIp(ip))
  if (unsafe) {
    throw createError({ statusCode: 403, statusMessage: `Target ${host} resolves to a non-public address.` })
  }
}

function sanitizeHeaderValue(name: string, value: string): string {
  if (name === 'set-cookie') {
    const firstPart = value.split(';')[0] || ''
    const eqIndex = firstPart.indexOf('=')
    if (eqIndex > 0) {
      return `${firstPart.slice(0, eqIndex).trim()}=<redacted>`
    }
    return '<redacted>'
  }
  if (value.length > MAX_HEADER_VALUE_LEN) {
    return `${value.slice(0, MAX_HEADER_VALUE_LEN)}…`
  }
  return value
}

function serializeHeaders(headers: Headers): HttpHeaderEntry[] {
  const entries: HttpHeaderEntry[] = []
  headers.forEach((value, rawName) => {
    const name = rawName.toLowerCase()
    entries.push({ name, value: sanitizeHeaderValue(name, value) })
  })
  return entries.sort((a, b) => a.name.localeCompare(b.name))
}

async function fetchHop(url: URL): Promise<{ response: Response; method: 'HEAD' | 'GET'; latencyMs: number }> {
  const reqHeaders = {
    'Accept': '*/*',
    'User-Agent': 'rizkyfauzan.id-inspector/1.0',
  }

  const headStart = Date.now()
  let response = await fetch(url.toString(), {
    method: 'HEAD',
    headers: reqHeaders,
    redirect: 'manual',
    signal: AbortSignal.timeout(5000),
  })
  let method: 'HEAD' | 'GET' = 'HEAD'
  let latencyMs = Math.max(1, Date.now() - headStart)
  await response.body?.cancel().catch(() => {})

  if (response.status === 405 || response.status === 501) {
    const getStart = Date.now()
    response = await fetch(url.toString(), {
      method: 'GET',
      headers: reqHeaders,
      redirect: 'manual',
      signal: AbortSignal.timeout(5000),
    })
    method = 'GET'
    latencyMs = Math.max(1, Date.now() - getStart)
    await response.body?.cancel().catch(() => {})
  }

  return { response, method, latencyMs }
}

export default defineEventHandler(async (event): Promise<HeadersCheckResult> => {
  setResponseHeader(event, 'Cache-Control', 'no-store')

  const query = getQuery(event)
  const rawUrl = typeof query.url === 'string' ? query.url : ''
  const initialUrl = normalizeUrl(rawUrl)

  const hops: HttpHop[] = []
  const visited = new Set<string>()
  let currentUrl = initialUrl

  try {
    for (let hopIndex = 0; hopIndex <= MAX_REDIRECTS; hopIndex++) {
      await assertSafePublicTarget(currentUrl)
      visited.add(currentUrl.toString())

      const { response, method, latencyMs } = await fetchHop(currentUrl)
      const locationHeader = response.headers.get('location')
      const isRedirect = response.status >= 300 && response.status < 400 && Boolean(locationHeader)

      hops.push({
        url: currentUrl.toString(),
        status: response.status,
        statusText: response.statusText || '',
        method,
        latencyMs,
        location: isRedirect ? locationHeader : null,
        headers: serializeHeaders(response.headers),
      })

      if (!isRedirect || !locationHeader) break
      if (hopIndex === MAX_REDIRECTS) break

      const nextUrl = normalizeUrl(new URL(locationHeader, currentUrl).toString())
      if (visited.has(nextUrl.toString())) break
      currentUrl = nextUrl
    }
  } catch (err) {
    if (err && typeof err === 'object' && 'statusCode' in err) {
      throw err
    }
    console.error('HTTP headers check error:', err)
    throw createError({
      statusCode: 502,
      statusMessage: 'Failed to connect to the target URL.',
    })
  }

  const finalHop = hops[hops.length - 1]
  const finalHeaderMap = new Map<string, string>()
  for (const h of finalHop?.headers || []) {
    if (!finalHeaderMap.has(h.name)) finalHeaderMap.set(h.name, h.value)
  }

  const securityHeaders: SecurityHeaderCheck[] = SECURITY_HEADER_DEFS.map(({ name, label }) => {
    const val = finalHeaderMap.get(name) ?? null
    return { name, label, present: val !== null, value: val }
  })

  return {
    inputUrl: initialUrl.toString(),
    finalUrl: finalHop?.url || initialUrl.toString(),
    redirectCount: Math.max(0, hops.length - 1),
    hops,
    securityHeaders,
  }
})