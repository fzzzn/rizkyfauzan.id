import { isPublicIp, isValidIp, parseCidr } from '../../shared/utils/ip'

interface RipeStatEnvelope<T> {
  status?: string
  data?: T
}

interface RipeNetworkInfo {
  asns?: string[]
  prefix?: string
}

interface RipePrefixOverview {
  is_less_specific?: boolean
  announced?: boolean
  asns?: Array<{ asn: number; holder?: string }>
  resource?: string
  actual_num_related?: number
}

interface RipeRpkiValidation {
  validating_roas?: Array<{
    origin?: string
    prefix?: string
    max_length?: number
    validity?: string
  }>
  status?: string
}

interface RipeAsOverview {
  resource?: string
  holder?: string
  announced?: boolean
}

interface RipeAnnouncedPrefixes {
  prefixes?: Array<{ prefix?: string }>
}

export interface BgpRpkiEntry {
  asn: string
  prefix: string
  status: string
  roas: Array<{
    origin: string
    prefix: string
    maxLength: number | null
    validity: string
  }>
}

export interface BgpPrefixResult {
  kind: 'ip' | 'prefix'
  query: string
  prefix: string | null
  announced: boolean
  isLessSpecific: boolean
  origins: Array<{ asn: string; holder: string | null }>
  rpki: BgpRpkiEntry[]
}

export interface BgpAsnResult {
  kind: 'asn'
  query: string
  asn: string
  holder: string | null
  announced: boolean
  totalPrefixes: number
  ipv4Count: number
  ipv6Count: number
  prefixes: Array<{ prefix: string; family: 'IPv4' | 'IPv6' }>
  truncated: boolean
}

export type BgpLookupResult = BgpPrefixResult | BgpAsnResult

const ASN_RE = /^(?:AS)?(\d{1,10})$/i
const MAX_ASN = 4_294_967_295
const MAX_PREFIX_LIST = 50
const MAX_RPKI_CHECKS = 4

async function fetchRipeStat<T>(endpoint: string, params: Record<string, string>): Promise<T | null> {
  const url = new URL(`https://stat.ripe.net/data/${endpoint}/data.json`)
  for (const [k, v] of Object.entries(params)) {
    url.searchParams.set(k, v)
  }

  const response = await fetch(url.toString(), {
    headers: {
      'Accept': 'application/json',
      'User-Agent': 'rizkyfauzan.id/1.0',
    },
    signal: AbortSignal.timeout(6000),
  })
  if (!response.ok) return null

  const payload = await response.json() as RipeStatEnvelope<T>
  return payload.data ?? null
}

async function lookupAsn(asnNumber: number, rawQuery: string): Promise<BgpAsnResult> {
  const asnResource = `AS${asnNumber}`
  const [overview, announced] = await Promise.all([
    fetchRipeStat<RipeAsOverview>('as-overview', { resource: asnResource }),
    fetchRipeStat<RipeAnnouncedPrefixes>('announced-prefixes', { resource: asnResource }),
  ])

  if (!overview && !announced) {
    throw createError({ statusCode: 502, statusMessage: 'RIPEstat BGP lookup failed.' })
  }

  const allPrefixes = (announced?.prefixes || [])
    .map(entry => entry.prefix?.trim())
    .filter((p): p is string => Boolean(p))
    .map(prefix => ({
      prefix,
      family: (prefix.includes(':') ? 'IPv6' : 'IPv4') as 'IPv4' | 'IPv6',
    }))

  const ipv4Count = allPrefixes.filter(p => p.family === 'IPv4').length
  const ipv6Count = allPrefixes.length - ipv4Count

  return {
    kind: 'asn',
    query: rawQuery,
    asn: asnResource,
    holder: overview?.holder?.trim() || null,
    announced: Boolean(overview?.announced || allPrefixes.length > 0),
    totalPrefixes: allPrefixes.length,
    ipv4Count,
    ipv6Count,
    prefixes: allPrefixes.slice(0, MAX_PREFIX_LIST),
    truncated: allPrefixes.length > MAX_PREFIX_LIST,
  }
}

async function lookupIpOrPrefix(rawQuery: string, resource: string, kind: 'ip' | 'prefix', ipForFallback: string): Promise<BgpPrefixResult> {
  const [netInfo, prefixOverview] = await Promise.all([
    fetchRipeStat<RipeNetworkInfo>('network-info', { resource: kind === 'ip' ? resource : ipForFallback }),
    fetchRipeStat<RipePrefixOverview>('prefix-overview', { resource }),
  ])

  if (!netInfo && !prefixOverview) {
    throw createError({ statusCode: 502, statusMessage: 'RIPEstat BGP lookup failed.' })
  }

  const coveringPrefix = netInfo?.prefix || prefixOverview?.resource || (kind === 'prefix' ? resource : null)
  const overviewOrigins = (prefixOverview?.asns || []).map(item => ({
    asn: `AS${item.asn}`,
    holder: item.holder?.trim() || null,
  }))

  let origins = overviewOrigins
  if (!origins.length && netInfo?.asns?.length) {
    origins = netInfo.asns.map(a => ({
      asn: a.toUpperCase().startsWith('AS') ? a.toUpperCase() : `AS${a}`,
      holder: null,
    }))
  }

  const rpkiTargets = coveringPrefix ? origins.slice(0, MAX_RPKI_CHECKS) : []
  const rpki = await Promise.all(
    rpkiTargets.map(async (origin): Promise<BgpRpkiEntry> => {
      const asnDigits = origin.asn.replace(/^AS/i, '')
      const res = await fetchRipeStat<RipeRpkiValidation>('rpki-validation', {
        resource: asnDigits,
        prefix: coveringPrefix!,
      }).catch(() => null)

      return {
        asn: origin.asn,
        prefix: coveringPrefix!,
        status: res?.status || 'unknown',
        roas: (res?.validating_roas || []).slice(0, 8).map(roa => ({
          origin: roa.origin ? (roa.origin.toUpperCase().startsWith('AS') ? roa.origin.toUpperCase() : `AS${roa.origin}`) : 'Unknown',
          prefix: roa.prefix || '',
          maxLength: typeof roa.max_length === 'number' ? roa.max_length : null,
          validity: roa.validity || 'unknown',
        })),
      }
    }),
  )

  return {
    kind,
    query: rawQuery,
    prefix: coveringPrefix,
    announced: Boolean(prefixOverview?.announced || origins.length > 0),
    isLessSpecific: Boolean(prefixOverview?.is_less_specific),
    origins,
    rpki,
  }
}

export default defineEventHandler(async (event): Promise<BgpLookupResult> => {
  setResponseHeader(event, 'Cache-Control', 'public, max-age=300')

  const query = getQuery(event)
  const raw = typeof query.query === 'string' ? query.query.trim() : ''

  if (!raw) {
    throw createError({ statusCode: 400, statusMessage: 'Enter an IP address, CIDR prefix, or ASN.' })
  }

  const asnMatch = raw.match(ASN_RE)
  if (asnMatch) {
    const asnNumber = Number(asnMatch[1])
    if (!Number.isSafeInteger(asnNumber) || asnNumber < 1 || asnNumber > MAX_ASN) {
      throw createError({ statusCode: 400, statusMessage: 'ASN must be between 1 and 4294967295.' })
    }
    return lookupAsn(asnNumber, raw)
  }

  const cidr = parseCidr(raw)
  if (cidr) {
    if (!isPublicIp(cidr.ip)) {
      throw createError({ statusCode: 400, statusMessage: 'Only public IP prefixes can be queried in BGP.' })
    }
    return lookupIpOrPrefix(raw, `${cidr.ip}/${cidr.prefix}`, 'prefix', cidr.ip)
  }

  if (isValidIp(raw)) {
    if (!isPublicIp(raw)) {
      throw createError({ statusCode: 400, statusMessage: 'Only public IP addresses can be queried in BGP.' })
    }
    return lookupIpOrPrefix(raw, raw, 'ip', raw)
  }

  throw createError({
    statusCode: 400,
    statusMessage: 'Invalid query. Enter a public IP, CIDR prefix (e.g. 1.1.1.0/24), or ASN (e.g. AS13335).',
  })
})