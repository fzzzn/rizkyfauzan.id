const ALLOWED_TYPES = new Set(['A', 'AAAA', 'CNAME', 'MX', 'TXT', 'NS', 'SOA', 'CAA', 'PTR'])
const DOMAIN_RE = /^(?=.{1,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/i

interface DohAnswer {
  name: string
  type: number
  TTL: number
  data: string
}

interface DohResponse {
  Status: number
  TC?: boolean
  RD?: boolean
  RA?: boolean
  AD?: boolean
  CD?: boolean
  Answer?: DohAnswer[]
  Authority?: DohAnswer[]
}

export default defineEventHandler(async (event) => {
  setResponseHeader(event, 'Cache-Control', 'no-store')

  const query = getQuery(event)
  const name = typeof query.name === 'string' ? query.name.trim().replace(/\.$/, '') : ''
  const type = typeof query.type === 'string' && ALLOWED_TYPES.has(query.type.toUpperCase())
    ? query.type.toUpperCase()
    : 'A'

  if (!name || !DOMAIN_RE.test(name)) {
    throw createError({
      statusCode: 400,
      statusMessage: 'Invalid domain name.',
    })
  }

  try {
    const url = new URL('https://cloudflare-dns.com/dns-query')
    url.searchParams.set('name', name)
    url.searchParams.set('type', type)

    const response = await fetch(url.toString(), {
      headers: {
        Accept: 'application/dns-json',
      },
      signal: AbortSignal.timeout(5000),
    })

    if (!response.ok) {
      throw new Error(`DoH upstream returned ${response.status}`)
    }

    const res = await response.json() as DohResponse

    return {
      name,
      type,
      status: res.Status,
      flags: {
        tc: Boolean(res.TC),
        rd: Boolean(res.RD),
        ra: Boolean(res.RA),
        ad: Boolean(res.AD),
        cd: Boolean(res.CD),
      },
      answers: res.Answer || [],
      authority: res.Authority || [],
    }
  } catch (err) {
    console.error('DoH lookup error:', err)
    throw createError({
      statusCode: 502,
      statusMessage: 'DNS lookup failed.',
    })
  }
})
