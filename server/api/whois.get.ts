const DOMAIN_RE = /^(?=.{1,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/i

type VCardEntry = [string, Record<string, unknown>, string, unknown]

interface RdapEntity {
  roles?: string[]
  handle?: string
  publicIds?: Array<{ type?: string; identifier?: string }>
  vcardArray?: [string, VCardEntry[]]
  entities?: RdapEntity[]
}

interface RdapEvent {
  eventAction?: string
  eventDate?: string
}

interface RdapNameserver {
  ldhName?: string
}

interface RdapDsData {
  keyTag?: number
  algorithm?: number
  digestType?: number
  digest?: string
}

interface RdapLink {
  rel?: string
  href?: string
  type?: string
}

interface RdapResponse {
  ldhName?: string
  unicodeName?: string
  handle?: string
  status?: string[]
  nameservers?: RdapNameserver[]
  events?: RdapEvent[]
  entities?: RdapEntity[]
  links?: RdapLink[]
  secureDNS?: {
    delegationSigned?: boolean
    dsData?: RdapDsData[]
  }
}

export interface WhoisDsRecord {
  keyTag: number
  algorithm: number
  digestType: number
  digest: string
}

export interface WhoisPublicId {
  type: string
  identifier: string
}

export interface WhoisEventEntry {
  action: string
  date: string
}

export interface WhoisLinkEntry {
  rel: string
  href: string
}

export interface WhoisResult {
  domain: string
  unicodeDomain: string | null
  handle: string | null
  registrar: string | null
  registrarHandle: string | null
  registrarIds: WhoisPublicId[]
  registrarEmail: string | null
  registrarPhone: string | null
  abuseEmail: string | null
  abusePhone: string | null
  status: string[]
  created: string | null
  updated: string | null
  expires: string | null
  rdapUpdated: string | null
  events: WhoisEventEntry[]
  nameservers: string[]
  dnssec: boolean | null
  dnssecDs: WhoisDsRecord[]
  links: WhoisLinkEntry[]
}

function getVcardValue(entity: RdapEntity | undefined, field: string): string | null {
  const entries = entity?.vcardArray?.[1]
  if (!Array.isArray(entries)) return null
  const match = entries.find(item => item[0] === field)
  const val = match?.[3]
  if (typeof val === 'string' && val.trim()) {
    return val.trim()
  }
  return null
}

function normalizeTel(raw: string | null): string | null {
  if (!raw) return null
  return raw.replace(/^tel:/i, '').replace(/^\++/, '+').trim() || null
}

function extractEventDate(events: RdapEvent[] | undefined, action: string): string | null {
  const match = events?.find(e => e.eventAction?.toLowerCase() === action)
  return match?.eventDate || null
}

function isSafeHttpsUrl(href: string | undefined): href is string {
  if (!href) return false
  try {
    return new URL(href).protocol === 'https:'
  } catch {
    return false
  }
}

export default defineEventHandler(async (event): Promise<WhoisResult> => {
  setResponseHeader(event, 'Cache-Control', 'public, max-age=300')

  const query = getQuery(event)
  const domain = typeof query.domain === 'string'
    ? query.domain.trim().toLowerCase().replace(/^https?:\/\//, '').split('/')[0]!.replace(/\.$/, '')
    : ''

  if (!domain || !DOMAIN_RE.test(domain)) {
    throw createError({
      statusCode: 400,
      statusMessage: 'Invalid domain name.',
    })
  }

  try {
    const response = await fetch(`https://rdap.org/domain/${encodeURIComponent(domain)}`, {
      headers: {
        'Accept': 'application/rdap+json',
        'User-Agent': 'rizkyfauzan.id/1.0',
      },
      redirect: 'follow',
      signal: AbortSignal.timeout(5000),
    })

    if (response.status === 404) {
      throw createError({
        statusCode: 404,
        statusMessage: `No RDAP record found for ${domain}.`,
      })
    }

    if (!response.ok) {
      throw createError({
        statusCode: 502,
        statusMessage: `RDAP upstream returned HTTP ${response.status}.`,
      })
    }

    const data = await response.json() as RdapResponse
    const registrar = data.entities?.find(e => e.roles?.includes('registrar'))
    const abuse = registrar?.entities?.find(e => e.roles?.includes('abuse'))
      || data.entities?.find(e => e.roles?.includes('abuse'))

    const registrarIds = (registrar?.publicIds || [])
      .filter((id): id is WhoisPublicId => Boolean(id?.type && id?.identifier))
      .map(id => ({ type: id.type, identifier: id.identifier }))

    const events = (data.events || [])
      .filter((ev): ev is { eventAction: string; eventDate: string } => Boolean(ev?.eventAction && ev?.eventDate))
      .map(ev => ({ action: ev.eventAction, date: ev.eventDate }))

    const dnssecDs = (data.secureDNS?.dsData || [])
      .filter((ds): ds is WhoisDsRecord => (
        typeof ds?.keyTag === 'number'
        && typeof ds?.algorithm === 'number'
        && typeof ds?.digestType === 'number'
        && typeof ds?.digest === 'string'
        && Boolean(ds.digest.trim())
      ))
      .map(ds => ({
        keyTag: ds.keyTag,
        algorithm: ds.algorithm,
        digestType: ds.digestType,
        digest: ds.digest.trim(),
      }))

    const links = (data.links || [])
      .filter((link): link is { rel: string; href: string } => (
        (link?.rel === 'self' || link?.rel === 'related') && isSafeHttpsUrl(link?.href)
      ))
      .map(link => ({ rel: link.rel, href: link.href }))

    return {
      domain: (data.ldhName || domain).toLowerCase(),
      unicodeDomain: data.unicodeName ? data.unicodeName.toLowerCase() : null,
      handle: typeof data.handle === 'string' && data.handle.trim() ? data.handle.trim() : null,
      registrar: getVcardValue(registrar, 'fn'),
      registrarHandle: typeof registrar?.handle === 'string' && registrar.handle.trim() ? registrar.handle.trim() : null,
      registrarIds,
      registrarEmail: getVcardValue(registrar, 'email'),
      registrarPhone: normalizeTel(getVcardValue(registrar, 'tel')),
      abuseEmail: getVcardValue(abuse, 'email'),
      abusePhone: normalizeTel(getVcardValue(abuse, 'tel')),
      status: Array.isArray(data.status) ? data.status : [],
      created: extractEventDate(data.events, 'registration'),
      updated: extractEventDate(data.events, 'last changed'),
      expires: extractEventDate(data.events, 'expiration'),
      rdapUpdated: extractEventDate(data.events, 'last update of rdap database'),
      events,
      nameservers: (data.nameservers || [])
        .map(ns => ns.ldhName?.toLowerCase())
        .filter((ns): ns is string => Boolean(ns)),
      dnssec: typeof data.secureDNS?.delegationSigned === 'boolean'
        ? data.secureDNS.delegationSigned
        : null,
      dnssecDs,
      links,
    }
  } catch (err) {
    if (err && typeof err === 'object' && 'statusCode' in err) {
      throw err
    }
    console.error('RDAP lookup error:', err)
    throw createError({
      statusCode: 502,
      statusMessage: 'RDAP lookup failed.',
    })
  }
})
