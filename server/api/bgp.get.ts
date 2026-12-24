import { isPublicIp, isValidIp, parseCidr } from '../../shared/utils/ip'
import type {
  BgpAsnResult,
  BgpConsistencyPrefix,
  BgpConsistencyResult,
  BgpLookingGlassResult,
  BgpLookingGlassRoute,
  BgpNeighbour,
  BgpPeeringDbInfo,
  BgpPeeringFacility,
  BgpPeeringIxp,
  BgpPrefixResult,
  BgpRelatedPrefix,
  BgpRpkiEntry,
  BgpViewResponse,
  BgpVisibility,
  BgpWhoisField,
  BgpWhoisResult,
} from '../../shared/utils/bgp'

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
  block?: {
    resource?: string
    desc?: string
    name?: string
  }
}

interface RipeAnnouncedPrefixes {
  prefixes?: Array<{ prefix?: string }>
}

interface RipeRisPrefixes {
  prefix_counts?: {
    v4?: { originating?: number }
    v6?: { originating?: number }
  }
  prefixes?: {
    v4?: { originating?: string[] }
    v6?: { originating?: string[] }
  }
}

interface RipeAsnNeighbours {
  neighbour_counts?: {
    left?: number
    right?: number
    uncertain?: number
    unique?: number
  }
  neighbours?: Array<{
    asn: number
    type?: string
    power?: number
    v4_peers?: number
    v6_peers?: number
  }>
}

interface RipeAbuseContact {
  abuse_contacts?: string[]
  authoritative_rir?: string
}

interface RipeRoutingStatus {
  visibility?: {
    v4?: { ris_peers_seeing?: number; total_ris_peers?: number }
    v6?: { ris_peers_seeing?: number; total_ris_peers?: number }
  }
}

interface RipeRelatedPrefixes {
  prefixes?: Array<{
    prefix?: string
    origin_asn?: number | string
    asn_origin?: string
    relationship?: string
  }>
}

interface RipeLookingGlassPeer {
  asn_origin?: string
  as_path?: string
  community?: string | string[]
  largeCommunity?: string | string[]
  last_updated?: string
  prefix?: string
  peer?: string
  origin?: string
  next_hop?: string
}

interface RipeLookingGlass {
  rrcs?: Array<{
    rrc?: string
    location?: string
    peers?: RipeLookingGlassPeer[]
  }>
}

interface RipeBgpStateRoute {
  source_id?: string
  target_prefix?: string
  path?: Array<number | string>
  community?: Array<string | number | Array<string | number>>
}

interface RipeBgpState {
  query_time?: string
  resource?: string
  nr_routes?: number
  bgp_state?: RipeBgpStateRoute[]
}

interface RipeWhois {
  authorities?: string[]
  records?: Array<Array<{ key?: string; value?: string }>>
  irr_records?: Array<Array<{ key?: string; value?: string }>>
}

interface RipeConsistency {
  authority?: string
  prefixes?: Array<{
    prefix?: string
    in_bgp?: boolean | string
    in_whois?: boolean | string
  }>
}

interface PeeringDbEnvelope<T> {
  data?: T[]
}

interface PeeringDbIxLan {
  id?: number
  ix_id?: number
  name?: string
  ix_name?: string
  ipaddr4?: string | null
  ipaddr6?: string | null
  speed?: number
  is_rs_peer?: boolean
  operational?: boolean
}

interface PeeringDbFac {
  id?: number
  fac_id?: number
  name?: string
  fac_name?: string
  city?: string | null
  country?: string | null
}

interface PeeringDbNet {
  id?: number
  asn?: number
  name?: string
  aka?: string
  website?: string
  looking_glass?: string
  route_server?: string
  irr_as_set?: string
  info_type?: string
  info_traffic?: string
  info_ratio?: string
  info_scope?: string
  info_prefixes4?: number
  info_prefixes6?: number
  policy_general?: string
  policy_url?: string
  policy_contracts?: string
  netixlan_set?: PeeringDbIxLan[]
  netfac_set?: PeeringDbFac[]
}

const ASN_RE = /^(?:AS)?(\d{1,10})$/i
const MAX_ASN = 4_294_967_295
const MAX_PREFIX_LIST = 250
const MAX_CONSISTENCY_LIST = 200
const MAX_LG_ROUTES = 180
const MAX_RPKI_CHECKS = 4
const MAX_IXP_LIST = 120
const MAX_FAC_LIST = 100
const MAX_RELATED_PREFIXES = 40
const MAX_MEM_CACHE_ENTRIES = 100
const USER_AGENT = 'rizkyfauzan.id/1.0 (+https://rizkyfauzan.id/bgp; contact@rizkyfauzan.id)'

interface EdgeCache {
  match: (request: Request | string) => Promise<Response | undefined>
  put: (request: Request | string, response: Response) => Promise<void>
}

const memCache = new Map<string, { expiresAt: number; payload: BgpViewResponse }>()

function getEdgeCache(): EdgeCache | null {
  const candidate = (globalThis as { caches?: { default?: EdgeCache } }).caches?.default
  return candidate && typeof candidate.match === 'function' && typeof candidate.put === 'function'
    ? candidate
    : null
}

function getCacheTtlSeconds(view: string): number {
  if (view === 'lg' || view === 'paths') return 600
  return 1800
}

function buildCacheKey(resource: string, view: string): string {
  return `https://bgp-cache.local/api/bgp?q=${encodeURIComponent(resource.toLowerCase())}&view=${encodeURIComponent(view)}`
}

async function readCachedResponse(key: string): Promise<BgpViewResponse | null> {
  const now = Date.now()
  const mem = memCache.get(key)
  if (mem && mem.expiresAt > now) {
    return mem.payload
  }
  if (mem) memCache.delete(key)

  const cache = getEdgeCache()
  if (!cache) return null
  try {
    const hit = await cache.match(key)
    if (!hit) return null
    const data = await hit.json() as BgpViewResponse
    return data
  } catch {
    return null
  }
}

function writeCachedResponse(event: Parameters<typeof setResponseHeader>[0], key: string, payload: BgpViewResponse, ttlSeconds: number): void {
  if (memCache.size >= MAX_MEM_CACHE_ENTRIES) {
    const oldestKey = memCache.keys().next().value
    if (oldestKey) memCache.delete(oldestKey)
  }
  memCache.set(key, { expiresAt: Date.now() + ttlSeconds * 1000, payload })

  const cache = getEdgeCache()
  if (!cache) return
  const response = new Response(JSON.stringify(payload), {
    status: 200,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': `public, max-age=${ttlSeconds}, s-maxage=${ttlSeconds}`,
    },
  })
  const putPromise = cache.put(key, response).catch(() => {})
  if (typeof event.waitUntil === 'function') {
    event.waitUntil(putPromise)
  }
}

function peeringDbHeaders(apiKey: string): Record<string, string> {
  const headers: Record<string, string> = {
    'Accept': 'application/json',
    'User-Agent': USER_AGENT,
  }
  if (apiKey) {
    headers.Authorization = `Api-Key ${apiKey}`
  }
  return headers
}

function isSafeHttpUrl(raw: string | undefined): string | null {
  if (!raw || !raw.trim()) return null
  try {
    const parsed = new URL(raw.trim())
    return parsed.protocol === 'https:' || parsed.protocol === 'http:' ? parsed.toString() : null
  } catch {
    return null
  }
}

function normalizeFlag(value: boolean | string | undefined): boolean {
  return value === true || String(value).toLowerCase() === 'true'
}

function splitCommunityTokens(raw: string | string[] | undefined): string[] {
  if (!raw) return []
  if (Array.isArray(raw)) {
    return raw.map(item => String(item).trim()).filter(Boolean)
  }
  return raw.split(/\s+/).map(item => item.trim()).filter(Boolean)
}

function normalizeRecords(rawRecords: Array<Array<{ key?: string; value?: string }>> | undefined, maxCount: number): BgpWhoisField[][] {
  if (!Array.isArray(rawRecords)) return []
  return rawRecords
    .slice(0, maxCount)
    .map(group =>
      (Array.isArray(group) ? group : [])
        .filter((f): f is { key: string; value: string } => Boolean(f?.key && f?.value !== undefined && String(f.value).trim()))
        .map(f => ({ key: String(f.key), value: String(f.value).trim() })),
    )
    .filter(group => group.length > 0)
}

interface RipeFetchResult<T> {
  data: T | null
  status: number | null
  rateLimited: boolean
  timedOut: boolean
  retryAfter: string | null
}

async function fetchRipeStatDetailed<T>(endpoint: string, params: Record<string, string>, timeoutMs = 12000): Promise<RipeFetchResult<T>> {
  const url = new URL(`https://stat.ripe.net/data/${endpoint}/data.json`)
  url.searchParams.set('sourceapp', 'rizkyfauzan.id')
  for (const [k, v] of Object.entries(params)) {
    url.searchParams.set(k, v)
  }

  try {
    const response = await fetch(url.toString(), {
      headers: {
        'Accept': 'application/json',
        'User-Agent': USER_AGENT,
      },
      signal: AbortSignal.timeout(timeoutMs),
    })
    if (response.status === 429) {
      return {
        data: null,
        status: 429,
        rateLimited: true,
        timedOut: false,
        retryAfter: response.headers.get('retry-after'),
      }
    }
    if (!response.ok) {
      return { data: null, status: response.status, rateLimited: false, timedOut: false, retryAfter: null }
    }

    const payload = await response.json() as RipeStatEnvelope<T>
    return { data: payload.data ?? null, status: response.status, rateLimited: false, timedOut: false, retryAfter: null }
  } catch (err) {
    const name = err && typeof err === 'object' && 'name' in err ? String((err as { name?: unknown }).name) : ''
    const timedOut = name === 'TimeoutError' || name === 'AbortError'
    return { data: null, status: null, rateLimited: false, timedOut, retryAfter: null }
  }
}

async function fetchRipeStat<T>(endpoint: string, params: Record<string, string>, timeoutMs = 12000): Promise<T | null> {
  const result = await fetchRipeStatDetailed<T>(endpoint, params, timeoutMs)
  return result.data
}

function throwRipeStatError(endpoint: string, result: RipeFetchResult<unknown>, timeoutMs: number): never {
  if (result.rateLimited) {
    const hint = result.retryAfter ? ` Retry after ${result.retryAfter}s.` : ' Wait a few seconds and retry.'
    throw createError({
      statusCode: 429,
      statusMessage: `RIPEstat rate limit reached (HTTP 429).${hint}`,
    })
  }
  if (result.timedOut) {
    throw createError({
      statusCode: 504,
      statusMessage: `RIPEstat ${endpoint} timed out after ${Math.round(timeoutMs / 1000)}s. Please retry.`,
    })
  }
  if (result.status !== null) {
    throw createError({
      statusCode: 502,
      statusMessage: `RIPEstat ${endpoint} returned HTTP ${result.status}.`,
    })
  }
  throw createError({
    statusCode: 502,
    statusMessage: `RIPEstat ${endpoint} query failed.`,
  })
}

async function fetchPeeringDbNetwork(asnNumber: number, apiKey: string): Promise<BgpPeeringDbInfo | null> {
  try {
    const response = await fetch(`https://www.peeringdb.com/api/net?asn=${asnNumber}&depth=2`, {
      headers: peeringDbHeaders(apiKey),
      signal: AbortSignal.timeout(5500),
    })
    if (!response.ok) return null
    const payload = await response.json() as PeeringDbEnvelope<PeeringDbNet>
    const net = payload.data?.[0]
    if (!net) return null

    const allIxps: BgpPeeringIxp[] = (Array.isArray(net.netixlan_set) ? net.netixlan_set : [])
      .filter(item => typeof item?.id === 'number' || typeof item?.ix_id === 'number')
      .map(item => ({
        id: item.id ?? item.ix_id ?? 0,
        name: (item.name || item.ix_name || `IX #${item.ix_id ?? item.id ?? 0}`).trim(),
        ip4: item.ipaddr4?.trim() || null,
        ip6: item.ipaddr6?.trim() || null,
        speedMbps: typeof item.speed === 'number' && item.speed > 0 ? item.speed : 0,
        isRsPeer: Boolean(item.is_rs_peer),
        operational: item.operational !== false,
      }))
      .sort((a, b) => b.speedMbps - a.speedMbps || a.name.localeCompare(b.name))

    const totalIxpSpeedMbps = allIxps.reduce((sum, ixp) => sum + ixp.speedMbps, 0)

    const allFacilities: BgpPeeringFacility[] = (Array.isArray(net.netfac_set) ? net.netfac_set : [])
      .filter(item => typeof item?.id === 'number' || typeof item?.fac_id === 'number')
      .map(item => ({
        id: item.id ?? item.fac_id ?? 0,
        name: (item.name || item.fac_name || `Facility #${item.fac_id ?? item.id ?? 0}`).trim(),
        city: item.city?.trim() || null,
        country: item.country?.trim() || null,
      }))
      .sort((a, b) => a.name.localeCompare(b.name))

    return {
      name: net.name?.trim() || null,
      aka: net.aka?.trim() || null,
      website: isSafeHttpUrl(net.website),
      lookingGlass: isSafeHttpUrl(net.looking_glass),
      routeServer: isSafeHttpUrl(net.route_server),
      irrAsSet: net.irr_as_set?.trim() || null,
      infoType: net.info_type?.trim() || null,
      infoTraffic: net.info_traffic?.trim() || null,
      infoRatio: net.info_ratio?.trim() || null,
      infoScope: net.info_scope?.trim() || null,
      infoPrefixes4: typeof net.info_prefixes4 === 'number' ? net.info_prefixes4 : null,
      infoPrefixes6: typeof net.info_prefixes6 === 'number' ? net.info_prefixes6 : null,
      policyGeneral: net.policy_general?.trim() || null,
      policyUrl: isSafeHttpUrl(net.policy_url),
      policyContracts: net.policy_contracts?.trim() || null,
      totalIxpCount: allIxps.length,
      totalIxpSpeedMbps,
      totalFacilityCount: allFacilities.length,
      ixps: allIxps.slice(0, MAX_IXP_LIST),
      facilities: allFacilities.slice(0, MAX_FAC_LIST),
      peeringDbUrl: `https://www.peeringdb.com/asn/${asnNumber}`,
    }
  } catch {
    return null
  }
}

async function fetchPeeringDbNames(asnNumbers: number[], apiKey: string, maxCount = 45): Promise<Map<number, string>> {
  const result = new Map<number, string>()
  const unique = Array.from(new Set(asnNumbers)).slice(0, maxCount)
  if (!unique.length) return result
  try {
    const response = await fetch(`https://www.peeringdb.com/api/net?asn__in=${unique.join(',')}&fields=asn,name`, {
      headers: peeringDbHeaders(apiKey),
      signal: AbortSignal.timeout(4000),
    })
    if (!response.ok) return result
    const payload = await response.json() as PeeringDbEnvelope<{ asn?: number; name?: string }>
    for (const item of payload.data || []) {
      if (typeof item?.asn === 'number' && item?.name?.trim()) {
        result.set(item.asn, item.name.trim())
      }
    }
  } catch {
    // Neighbour names are optional enrichment.
  }
  return result
}

async function lookupAsn(asnNumber: number, rawQuery: string, peeringDbApiKey: string): Promise<BgpAsnResult> {
  const asnResource = `AS${asnNumber}`
  const asnDigits = String(asnNumber)
  const warnings: string[] = []

  // Batch RIPEstat calls (max 2 concurrent) to stay well under per-IP limits.
  const [overviewRes, announcedRes, peeringDb] = await Promise.all([
    fetchRipeStatDetailed<RipeAsOverview>('as-overview', { resource: asnDigits }, 10000),
    fetchRipeStatDetailed<RipeAnnouncedPrefixes>('announced-prefixes', { resource: asnDigits }, 12000),
    fetchPeeringDbNetwork(asnNumber, peeringDbApiKey),
  ])

  const rateLimitedFirst = overviewRes.rateLimited ? overviewRes : (announcedRes.rateLimited ? announcedRes : null)
  if (rateLimitedFirst && !overviewRes.data && !announcedRes.data && !peeringDb) {
    throwRipeStatError('as-overview', rateLimitedFirst, 10000)
  }

  let neighboursRes: RipeFetchResult<RipeAsnNeighbours> = { data: null, status: null, rateLimited: false, timedOut: false, retryAfter: null }
  let abuseRes: RipeFetchResult<RipeAbuseContact> = { data: null, status: null, rateLimited: false, timedOut: false, retryAfter: null }
  if (!rateLimitedFirst) {
    [neighboursRes, abuseRes] = await Promise.all([
      fetchRipeStatDetailed<RipeAsnNeighbours>('asn-neighbours', { resource: asnDigits }, 12000),
      fetchRipeStatDetailed<RipeAbuseContact>('abuse-contact-finder', { resource: asnDigits }, 10000),
    ])
  } else {
    warnings.push('RIPEstat rate limit reached; skipped secondary neighbour and abuse lookups.')
  }

  const overview = overviewRes.data
  const announced = announcedRes.data
  const neighboursData = neighboursRes.data
  const abuseData = abuseRes.data

  if (!overview && !announced && !neighboursData && !peeringDb) {
    throwRipeStatError('as-overview', overviewRes, 10000)
  }

  let allPrefixes = (announced?.prefixes || [])
    .map(entry => entry.prefix?.trim())
    .filter((p): p is string => Boolean(p))
    .map(prefix => ({
      prefix,
      family: (prefix.includes(':') ? 'IPv6' : 'IPv4') as 'IPv4' | 'IPv6',
    }))

  let ipv4Count = allPrefixes.filter(p => p.family === 'IPv4').length
  let ipv6Count = allPrefixes.length - ipv4Count
  let totalPrefixes = allPrefixes.length
  let prefixesLoaded = announced !== null
  let prefixesSource: 'announced-prefixes' | 'ris-prefixes' | null = announced !== null ? 'announced-prefixes' : null

  // If announced-prefixes timed out OR returned empty for an announced ASN, fall back to ris-prefixes (skip on 429).
  const shouldFallbackPrefixes = !rateLimitedFirst && (!announced || allPrefixes.length === 0) && (overview?.announced !== false)
  if (shouldFallbackPrefixes) {
    const risData = await fetchRipeStat<RipeRisPrefixes>('ris-prefixes', {
      resource: asnDigits,
      list_prefixes: 'true',
      types: 'o',
      af: 'v4,v6',
    }, 12000)

    if (risData) {
      const v4List = (risData.prefixes?.v4?.originating || []).map(p => ({ prefix: p.trim(), family: 'IPv4' as const })).filter(p => Boolean(p.prefix))
      const v6List = (risData.prefixes?.v6?.originating || []).map(p => ({ prefix: p.trim(), family: 'IPv6' as const })).filter(p => Boolean(p.prefix))
      if (v4List.length > 0 || v6List.length > 0 || !announced) {
        allPrefixes = [...v4List, ...v6List]
        ipv4Count = risData.prefix_counts?.v4?.originating ?? v4List.length
        ipv6Count = risData.prefix_counts?.v6?.originating ?? v6List.length
        totalPrefixes = ipv4Count + ipv6Count
        prefixesLoaded = true
        prefixesSource = 'ris-prefixes'
      }
    }
  }

  if (!prefixesLoaded) {
    warnings.push('Announced prefix list could not be loaded from RIPEstat right now.')
  }

  const neighboursLoaded = neighboursData !== null
  if (!neighboursLoaded) {
    warnings.push('AS neighbour data could not be loaded from RIPEstat right now.')
  }

  const rawNeighbours = Array.isArray(neighboursData?.neighbours) ? neighboursData.neighbours : []
  const byType = (type: 'left' | 'right' | 'uncertain', cap: number) =>
    rawNeighbours
      .filter(n => n.type === type && typeof n.asn === 'number')
      .sort((a, b) => (b.power ?? 0) - (a.power ?? 0))
      .slice(0, cap)

  const leftRaw = byType('left', 30)
  const rightRaw = byType('right', 30)
  const uncertainRaw = byType('uncertain', 20)

  const topAsnsForNames = [
    ...leftRaw.slice(0, 18),
    ...rightRaw.slice(0, 18),
    ...uncertainRaw.slice(0, 9),
  ].map(n => n.asn)
  const nameMap = await fetchPeeringDbNames(topAsnsForNames, peeringDbApiKey)

  const toNeighbour = (n: NonNullable<RipeAsnNeighbours['neighbours']>[number], type: 'left' | 'right' | 'uncertain'): BgpNeighbour => ({
    asn: `AS${n.asn}`,
    holder: nameMap.get(n.asn) ?? null,
    type,
    power: typeof n.power === 'number' ? n.power : 0,
    v4Peers: typeof n.v4_peers === 'number' ? n.v4_peers : 0,
    v6Peers: typeof n.v6_peers === 'number' ? n.v6_peers : 0,
  })

  return {
    kind: 'asn',
    query: rawQuery,
    asn: asnResource,
    asnNumber,
    holder: overview?.holder?.trim() || peeringDb?.name || null,
    announced: Boolean(overview?.announced || totalPrefixes > 0),
    rirBlock: overview?.block?.resource
      ? {
          resource: overview.block.resource,
          name: overview.block.name?.trim() || null,
          desc: overview.block.desc?.trim() || null,
        }
      : null,
    totalPrefixes,
    ipv4Count,
    ipv6Count,
    prefixesLoaded,
    prefixesSource,
    prefixes: allPrefixes.slice(0, MAX_PREFIX_LIST),
    truncated: totalPrefixes > Math.min(allPrefixes.length, MAX_PREFIX_LIST),
    neighboursLoaded,
    neighbourCounts: neighboursData?.neighbour_counts
      ? {
          left: neighboursData.neighbour_counts.left ?? leftRaw.length,
          right: neighboursData.neighbour_counts.right ?? rightRaw.length,
          uncertain: neighboursData.neighbour_counts.uncertain ?? uncertainRaw.length,
          unique: neighboursData.neighbour_counts.unique ?? rawNeighbours.length,
        }
      : null,
    neighbours: {
      left: leftRaw.map(n => toNeighbour(n, 'left')),
      right: rightRaw.map(n => toNeighbour(n, 'right')),
      uncertain: uncertainRaw.map(n => toNeighbour(n, 'uncertain')),
    },
    abuseContacts: Array.isArray(abuseData?.abuse_contacts) ? abuseData.abuse_contacts.filter(Boolean) : [],
    authoritativeRir: abuseData?.authoritative_rir?.trim().toUpperCase() || null,
    warnings,
    peeringDb,
  }
}

async function lookupIpOrPrefix(rawQuery: string, resource: string, kind: 'ip' | 'prefix', ipForFallback: string): Promise<BgpPrefixResult> {
  // Batch RIPEstat calls (max 3 concurrent) and short-circuit secondary calls on 429.
  const [netInfoRes, prefixOverviewRes, routingStatusRes] = await Promise.all([
    fetchRipeStatDetailed<RipeNetworkInfo>('network-info', { resource: kind === 'ip' ? resource : ipForFallback }, 10000),
    fetchRipeStatDetailed<RipePrefixOverview>('prefix-overview', { resource }, 10000),
    fetchRipeStatDetailed<RipeRoutingStatus>('routing-status', { resource }, 12000),
  ])

  const rateLimitedFirst = [netInfoRes, prefixOverviewRes, routingStatusRes].find(r => r.rateLimited)
  if (rateLimitedFirst && !netInfoRes.data && !prefixOverviewRes.data && !routingStatusRes.data) {
    throwRipeStatError('prefix-overview', rateLimitedFirst, 10000)
  }

  const netInfo = netInfoRes.data
  const prefixOverview = prefixOverviewRes.data
  const routingStatus = routingStatusRes.data

  if (!netInfo && !prefixOverview && !routingStatus) {
    throwRipeStatError('prefix-overview', prefixOverviewRes, 10000)
  }

  let abuseData: RipeAbuseContact | null = null
  let relatedData: RipeRelatedPrefixes | null = null
  if (!rateLimitedFirst) {
    const [abuseRes, relatedRes] = await Promise.all([
      fetchRipeStatDetailed<RipeAbuseContact>('abuse-contact-finder', { resource }, 10000),
      fetchRipeStatDetailed<RipeRelatedPrefixes>('related-prefixes', { resource }, 10000),
    ])
    abuseData = abuseRes.data
    relatedData = relatedRes.data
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

  const rpkiTargets = coveringPrefix && !rateLimitedFirst ? origins.slice(0, MAX_RPKI_CHECKS) : []
  const rpki: BgpRpkiEntry[] = []
  for (let i = 0; i < rpkiTargets.length; i += 2) {
    const batch = rpkiTargets.slice(i, i + 2)
    const entries = await Promise.all(
      batch.map(async (origin): Promise<BgpRpkiEntry> => {
        const asnDigits = origin.asn.replace(/^AS/i, '')
        const res = await fetchRipeStat<RipeRpkiValidation>('rpki-validation', {
          resource: asnDigits,
          prefix: coveringPrefix!,
        }, 10000)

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
    rpki.push(...entries)
  }

  const visibility: BgpVisibility | null = routingStatus?.visibility
    ? {
        v4Seeing: routingStatus.visibility.v4?.ris_peers_seeing ?? 0,
        v4Total: routingStatus.visibility.v4?.total_ris_peers ?? 0,
        v6Seeing: routingStatus.visibility.v6?.ris_peers_seeing ?? 0,
        v6Total: routingStatus.visibility.v6?.total_ris_peers ?? 0,
      }
    : null

  const relatedPrefixes: BgpRelatedPrefix[] = (Array.isArray(relatedData?.prefixes) ? relatedData.prefixes : [])
    .filter(item => Boolean(item?.prefix))
    .slice(0, MAX_RELATED_PREFIXES)
    .map(item => ({
      prefix: item.prefix!.trim(),
      originAsn: item.origin_asn !== undefined && item.origin_asn !== null
        ? (String(item.origin_asn).toUpperCase().startsWith('AS') ? String(item.origin_asn).toUpperCase() : `AS${item.origin_asn}`)
        : null,
      originHolder: item.asn_origin?.trim() || null,
      relationship: item.relationship?.trim() || 'Related',
    }))

  return {
    kind,
    query: rawQuery,
    prefix: coveringPrefix,
    announced: Boolean(prefixOverview?.announced || origins.length > 0),
    isLessSpecific: Boolean(prefixOverview?.is_less_specific),
    isMoas: origins.length > 1,
    origins,
    rpki,
    visibility,
    relatedPrefixes,
    abuseContacts: Array.isArray(abuseData?.abuse_contacts) ? abuseData.abuse_contacts.filter(Boolean) : [],
    authoritativeRir: abuseData?.authoritative_rir?.trim().toUpperCase() || null,
  }
}

async function buildAsnNameMap(routes: BgpLookingGlassRoute[], peeringDbApiKey: string): Promise<Record<string, string>> {
  // Collect unique numeric ASNs observed across paths (prioritize right-to-left: origins & immediate upstreams).
  const asnFreq = new Map<number, number>()
  for (const route of routes) {
    const w = route.weight ?? 1
    for (let i = route.asPath.length - 1; i >= 0; i--) {
      const token = route.asPath[i]!
      if (!/^\d+$/.test(token)) continue
      const num = Number(token)
      if (Number.isSafeInteger(num) && num >= 1 && num <= MAX_ASN) {
        asnFreq.set(num, (asnFreq.get(num) ?? 0) + w)
      }
    }
  }
  const topGraphAsns = Array.from(asnFreq.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 60)
    .map(([asn]) => asn)
  const nameMap = await fetchPeeringDbNames(topGraphAsns, peeringDbApiKey, 60)
  const asnNames: Record<string, string> = {}
  nameMap.forEach((name, num) => {
    asnNames[`AS${num}`] = name
  })
  return asnNames
}

function formatBgpStateCommunities(raw: RipeBgpStateRoute['community']): string[] {
  if (!Array.isArray(raw)) return []
  return raw
    .map(item => Array.isArray(item) ? item.join(':') : String(item))
    .map(s => s.trim())
    .filter(Boolean)
}

async function buildBgpStateResult(resource: string, resourceParam: string, peeringDbApiKey: string, fallbackPrefix?: string): Promise<BgpLookingGlassResult> {
  const timeoutMs = 12000
  const result = await fetchRipeStatDetailed<RipeBgpState>('bgp-state', { resource: resourceParam }, timeoutMs)
  if (!result.data) {
    throwRipeStatError('bgp-state', result, timeoutMs)
  }
  const data = result.data

  const rawRoutes = Array.isArray(data.bgp_state) ? data.bgp_state : []
  const rrcSet = new Set<string>()
  const uniquePaths = new Map<string, { route: BgpLookingGlassRoute; count: number }>()

  for (const entry of rawRoutes) {
    const pathTokens = Array.isArray(entry.path)
      ? entry.path.map(v => String(v).trim()).filter(Boolean)
      : []
    if (!pathTokens.length) continue

    const sourceId = entry.source_id?.trim() || 'RIS'
    const dashIdx = sourceId.indexOf('-')
    const rrcCode = dashIdx > 0 ? `RRC${sourceId.slice(0, dashIdx).padStart(2, '0')}` : 'RIS'
    const peerIp = dashIdx > 0 ? sourceId.slice(dashIdx + 1) : sourceId
    rrcSet.add(rrcCode)

    const dedupKey = pathTokens.join(' ')
    const existing = uniquePaths.get(dedupKey)
    if (existing) {
      existing.count++
      continue
    }

    const originToken = pathTokens[pathTokens.length - 1]
    uniquePaths.set(dedupKey, {
      count: 1,
      route: {
        rrc: rrcCode,
        location: rrcCode,
        peer: peerIp,
        asnOrigin: originToken && /^\d+$/.test(originToken) ? `AS${originToken}` : null,
        asPath: pathTokens,
        communities: formatBgpStateCommunities(entry.community),
        largeCommunities: [],
        origin: null,
        nextHop: null,
        prefix: entry.target_prefix?.trim() || fallbackPrefix || resource,
        lastUpdated: data.query_time?.trim() || null,
        weight: 1,
      },
    })
  }

  // Keep the most widely observed distinct AS paths with accurate sighting weights.
  const ranked = Array.from(uniquePaths.values())
    .sort((a, b) => b.count - a.count)
    .slice(0, MAX_LG_ROUTES)
    .map(item => ({ ...item.route, weight: item.count }))

  const asnNames = await buildAsnNameMap(ranked, peeringDbApiKey)

  return {
    kind: 'lg',
    source: 'bgp-state',
    resource,
    rrcCount: rrcSet.size,
    peerCount: rawRoutes.length,
    uniquePathCount: uniquePaths.size,
    routes: ranked,
    asnNames,
    truncated: uniquePaths.size > ranked.length,
  }
}

async function lookupAsnPaths(asnResource: string, asnDigits: string, peeringDbApiKey: string): Promise<BgpLookingGlassResult> {
  return buildBgpStateResult(asnResource, asnDigits, peeringDbApiKey)
}

async function lookupLookingGlass(resource: string, peeringDbApiKey: string): Promise<BgpLookingGlassResult> {
  const timeoutMs = 12000
  const result = await fetchRipeStatDetailed<RipeLookingGlass>('looking-glass', { resource }, timeoutMs)
  if (!result.data) {
    // Do not issue a second request when RIPEstat explicitly rate-limited us.
    if (result.rateLimited) {
      throwRipeStatError('looking-glass', result, timeoutMs)
    }
    // Fall back to the lighter bgp-state endpoint on timeout / 5xx.
    try {
      return await buildBgpStateResult(resource, resource, peeringDbApiKey, resource)
    } catch (fallbackErr) {
      if (fallbackErr && typeof fallbackErr === 'object' && 'statusCode' in fallbackErr) {
        throw fallbackErr
      }
      throwRipeStatError('looking-glass', result, timeoutMs)
    }
  }
  const data = result.data

  const rrcs = Array.isArray(data.rrcs) ? data.rrcs : []
  const buckets = rrcs
    .map(collector => ({
      rrc: collector.rrc?.trim() || 'RRC',
      location: collector.location?.trim() || 'Unknown',
      peers: Array.isArray(collector.peers) ? collector.peers : [],
    }))
    .filter(bucket => bucket.peers.length > 0)

  const totalPeers = buckets.reduce((sum, b) => sum + b.peers.length, 0)
  const routes: BgpLookingGlassRoute[] = []

  // Round-robin across RRC collectors so the capped list stays geographically diverse.
  let round = 0
  while (routes.length < MAX_LG_ROUTES) {
    let added = false
    for (const bucket of buckets) {
      const peer = bucket.peers[round]
      if (!peer) continue
      added = true
      routes.push({
        rrc: bucket.rrc,
        location: bucket.location,
        peer: peer.peer?.trim() || 'Unknown',
        asnOrigin: peer.asn_origin
          ? (String(peer.asn_origin).toUpperCase().startsWith('AS') ? String(peer.asn_origin).toUpperCase() : `AS${peer.asn_origin}`)
          : null,
        asPath: (peer.as_path || '').trim().split(/\s+/).filter(Boolean),
        communities: splitCommunityTokens(peer.community),
        largeCommunities: splitCommunityTokens(peer.largeCommunity),
        origin: peer.origin?.trim() || null,
        nextHop: peer.next_hop?.trim() || null,
        prefix: peer.prefix?.trim() || resource,
        lastUpdated: peer.last_updated?.trim() || null,
      })
      if (routes.length >= MAX_LG_ROUTES) break
    }
    if (!added) break
    round++
  }

  const asnNames = await buildAsnNameMap(routes, peeringDbApiKey)

  return {
    kind: 'lg',
    source: 'looking-glass',
    resource,
    rrcCount: buckets.length,
    peerCount: totalPeers,
    routes,
    asnNames,
    truncated: totalPeers > routes.length,
  }
}

async function lookupWhois(resource: string): Promise<BgpWhoisResult> {
  const timeoutMs = 10000
  const result = await fetchRipeStatDetailed<RipeWhois>('whois', { resource }, timeoutMs)
  if (!result.data) {
    throwRipeStatError('whois', result, timeoutMs)
  }
  const data = result.data

  return {
    kind: 'whois',
    resource,
    authorities: Array.isArray(data.authorities) ? data.authorities.map(a => a.toUpperCase()) : [],
    records: normalizeRecords(data.records, 12),
    irrRecords: normalizeRecords(data.irr_records, 15),
  }
}

async function lookupConsistency(asnResource: string): Promise<BgpConsistencyResult> {
  const timeoutMs = 12000
  const result = await fetchRipeStatDetailed<RipeConsistency>('as-routing-consistency', { resource: asnResource }, timeoutMs)
  if (!result.data) {
    throwRipeStatError('as-routing-consistency', result, timeoutMs)
  }
  const data = result.data

  const all: BgpConsistencyPrefix[] = (Array.isArray(data.prefixes) ? data.prefixes : [])
    .filter(item => Boolean(item?.prefix))
    .map(item => ({
      prefix: item.prefix!.trim(),
      inBgp: normalizeFlag(item.in_bgp),
      inWhois: normalizeFlag(item.in_whois),
    }))

  const inBothCount = all.filter(p => p.inBgp && p.inWhois).length
  const inBgpOnlyCount = all.filter(p => p.inBgp && !p.inWhois).length
  const inWhoisOnlyCount = all.filter(p => !p.inBgp && p.inWhois).length

  // Show mismatches first so issues stand out immediately like bgp.tools.
  const sorted = [...all].sort((a, b) => {
    const aMismatch = a.inBgp !== a.inWhois ? 0 : 1
    const bMismatch = b.inBgp !== b.inWhois ? 0 : 1
    return aMismatch - bMismatch || a.prefix.localeCompare(b.prefix)
  })

  return {
    kind: 'consistency',
    resource: asnResource,
    authority: data.authority?.trim().toUpperCase() || null,
    inBothCount,
    inBgpOnlyCount,
    inWhoisOnlyCount,
    prefixes: sorted.slice(0, MAX_CONSISTENCY_LIST),
    truncated: sorted.length > MAX_CONSISTENCY_LIST,
  }
}

export default defineEventHandler(async (event): Promise<BgpViewResponse> => {
  const config = useRuntimeConfig(event)
  const peeringDbApiKey = typeof config.peeringDbApiKey === 'string' ? config.peeringDbApiKey.trim() : ''

  const query = getQuery(event)
  const raw = typeof query.query === 'string' ? query.query.trim() : ''
  const view = typeof query.view === 'string' ? query.view.toLowerCase() : 'overview'

  if (!raw) {
    throw createError({ statusCode: 400, statusMessage: 'Enter an IP address, CIDR prefix, or ASN.' })
  }

  const allowedViews = new Set(['overview', 'lg', 'whois', 'consistency', 'paths'])
  const normalizedView = allowedViews.has(view) ? view : 'overview'
  const ttlSeconds = getCacheTtlSeconds(normalizedView)
  setResponseHeader(event, 'Cache-Control', `public, max-age=300, s-maxage=${ttlSeconds}`)

  const asnMatch = raw.match(ASN_RE)
  if (asnMatch) {
    const asnNumber = Number(asnMatch[1])
    if (!Number.isSafeInteger(asnNumber) || asnNumber < 1 || asnNumber > MAX_ASN) {
      throw createError({ statusCode: 400, statusMessage: 'ASN must be between 1 and 4294967295.' })
    }
    const asnResource = `AS${asnNumber}`
    if (normalizedView === 'lg') {
      throw createError({ statusCode: 400, statusMessage: 'Looking Glass AS paths require an IP address or CIDR prefix.' })
    }

    const cacheKey = buildCacheKey(asnResource, normalizedView)
    const cached = await readCachedResponse(cacheKey)
    if (cached) {
      setResponseHeader(event, 'X-BGP-Cache', 'HIT')
      return cached
    }

    let payload: BgpViewResponse
    if (normalizedView === 'whois') payload = await lookupWhois(asnResource)
    else if (normalizedView === 'consistency') payload = await lookupConsistency(asnResource)
    else if (normalizedView === 'paths') payload = await lookupAsnPaths(asnResource, String(asnNumber), peeringDbApiKey)
    else payload = await lookupAsn(asnNumber, raw, peeringDbApiKey)

    writeCachedResponse(event, cacheKey, payload, ttlSeconds)
    setResponseHeader(event, 'X-BGP-Cache', 'MISS')
    return payload
  }

  const cidr = parseCidr(raw)
  if (cidr) {
    if (!isPublicIp(cidr.ip)) {
      throw createError({ statusCode: 400, statusMessage: 'Only public IP prefixes can be queried in BGP.' })
    }
    const resource = `${cidr.ip}/${cidr.prefix}`
    if (normalizedView === 'consistency') {
      throw createError({ statusCode: 400, statusMessage: 'IRR routing consistency requires an ASN.' })
    }

    const cacheKey = buildCacheKey(resource, normalizedView)
    const cached = await readCachedResponse(cacheKey)
    if (cached) {
      setResponseHeader(event, 'X-BGP-Cache', 'HIT')
      return cached
    }

    let payload: BgpViewResponse
    if (normalizedView === 'lg') payload = await lookupLookingGlass(resource, peeringDbApiKey)
    else if (normalizedView === 'whois') payload = await lookupWhois(resource)
    else payload = await lookupIpOrPrefix(raw, resource, 'prefix', cidr.ip)

    writeCachedResponse(event, cacheKey, payload, ttlSeconds)
    setResponseHeader(event, 'X-BGP-Cache', 'MISS')
    return payload
  }

  if (isValidIp(raw)) {
    if (!isPublicIp(raw)) {
      throw createError({ statusCode: 400, statusMessage: 'Only public IP addresses can be queried in BGP.' })
    }
    if (normalizedView === 'consistency') {
      throw createError({ statusCode: 400, statusMessage: 'IRR routing consistency requires an ASN.' })
    }

    const cacheKey = buildCacheKey(raw, normalizedView)
    const cached = await readCachedResponse(cacheKey)
    if (cached) {
      setResponseHeader(event, 'X-BGP-Cache', 'HIT')
      return cached
    }

    let payload: BgpViewResponse
    if (normalizedView === 'lg') payload = await lookupLookingGlass(raw, peeringDbApiKey)
    else if (normalizedView === 'whois') payload = await lookupWhois(raw)
    else payload = await lookupIpOrPrefix(raw, raw, 'ip', raw)

    writeCachedResponse(event, cacheKey, payload, ttlSeconds)
    setResponseHeader(event, 'X-BGP-Cache', 'MISS')
    return payload
  }

  throw createError({
    statusCode: 400,
    statusMessage: 'Invalid query. Enter a public IP, CIDR prefix (e.g. 1.1.1.0/24), or ASN (e.g. AS13335).',
  })
})
