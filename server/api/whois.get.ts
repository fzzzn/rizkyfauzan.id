const DOMAIN_RE = /^(?=.{1,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/i

interface RdapEntity {
  roles?: string[]
  vcardArray?: [string, Array<[string, Record<string, unknown>, string, unknown]>]
}

interface RdapEvent {
  eventAction?: string
  eventDate?: string
}

interface RdapNameserver {
  ldhName?: string
}

interface RdapResponse {
  ldhName?: string
  handle?: string
  status?: string[]
  nameservers?: RdapNameserver[]
  events?: RdapEvent[]
  entities?: RdapEntity[]
  secureDNS?: {
    delegationSigned?: boolean
  }
}

export interface WhoisResult {
  domain: string
  registrar: string | null
  status: string[]
  created: string | null
  updated: string | null
  expires: string | null
  nameservers: string[]
  dnssec: boolean | null
}

function extractRegistrar(entities?: RdapEntity[]): string | null {
  const registrar = entities?.find(e => e.roles?.includes('registrar'))
  const entries = registrar?.vcardArray?.[1]
  if (!Array.isArray(entries)) return null
  const fn = entries.find(item => item[0] === 'fn')
  return typeof fn?.[3] === 'string' && fn[3].trim() ? fn[3].trim() : null
}

function extractEventDate(events: RdapEvent[] | undefined, action: string): string | null {
  const match = events?.find(e => e.eventAction?.toLowerCase() === action)
  return match?.eventDate || null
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

    return {
      domain: (data.ldhName || domain).toLowerCase(),
      registrar: extractRegistrar(data.entities),
      status: Array.isArray(data.status) ? data.status : [],
      created: extractEventDate(data.events, 'registration'),
      updated: extractEventDate(data.events, 'last changed'),
      expires: extractEventDate(data.events, 'expiration'),
      nameservers: (data.nameservers || [])
        .map(ns => ns.ldhName?.toLowerCase())
        .filter((ns): ns is string => Boolean(ns)),
      dnssec: typeof data.secureDNS?.delegationSigned === 'boolean'
        ? data.secureDNS.delegationSigned
        : null,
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
