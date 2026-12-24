import { isValidIp, parseCidr } from '../../shared/utils/ip.ts'
import type { BgpLookupResult, BgpLookingGlassRoute } from '../../shared/utils/bgp.ts'

const ASN_RE = /^(?:AS)?(\d{1,10})$/i

export function classifyBgpQuery(raw: string): 'asn' | 'prefix' | 'ip' | 'invalid' {
    const trimmed = raw.trim()
    if (!trimmed) return 'invalid'
    const asnMatch = trimmed.match(ASN_RE)
    if (asnMatch) {
        const n = Number(asnMatch[1])
        return Number.isSafeInteger(n) && n >= 1 && n <= 4_294_967_295 ? 'asn' : 'invalid'
    }
    if (parseCidr(trimmed)) return 'prefix'
    if (isValidIp(trimmed)) return 'ip'
    return 'invalid'
}

export function formatPortSpeed(speedMbps: number | null | undefined): string {
    if (!speedMbps || speedMbps <= 0) return '-'
    if (speedMbps >= 1_000_000) {
        const val = speedMbps / 1_000_000
        return `${Number.isInteger(val) ? val : val.toFixed(1)}T`
    }
    if (speedMbps >= 1000) {
        const val = speedMbps / 1000
        return `${Number.isInteger(val) ? val : val.toFixed(1)}G`
    }
    return `${speedMbps}M`
}

export function parseAsPath(asPath: string | null | undefined): string[] {
    if (!asPath) return []
    return asPath
        .trim()
        .split(/\s+/)
        .map(token => token.trim())
        .filter(Boolean)
}

export function formatVisibilityPercent(seeing: number, total: number): string {
    if (total <= 0) return '0.0%'
    return `${Math.min(100, (seeing / total) * 100).toFixed(1)}%`
}

export function buildBgpToolsExternalUrl(result: BgpLookupResult): string {
    if (result.kind === 'asn') {
        return `https://bgp.tools/as/${result.asnNumber}`
    }
    const target = result.prefix || result.query
    return `https://bgp.tools/prefix/${target}`
}

export function summarizeAsPaths(routes: BgpLookingGlassRoute[]): {
    uniqueUpstreams: string[]
    uniqueCommunities: number
    hasPrepending: boolean
} {
    const upstreamSet = new Set<string>()
    const communitySet = new Set<string>()
    let hasPrepending = false

    for (const route of routes) {
        if (route.asPath.length >= 2) {
            // Immediate left neighbor of the origin ASN (skipping any prepended repeats of the origin).
            const originToken = route.asPath[route.asPath.length - 1]
            let idx = route.asPath.length - 2
            while (idx >= 0 && route.asPath[idx] === originToken) {
                hasPrepending = true
                idx--
            }
            if (idx >= 0 && /^\d+$/.test(route.asPath[idx]!)) {
                upstreamSet.add(`AS${route.asPath[idx]}`)
            }
        }
        for (let i = 1; i < route.asPath.length; i++) {
            if (route.asPath[i] === route.asPath[i - 1]) {
                hasPrepending = true
            }
        }
        for (const c of route.communities) communitySet.add(c)
        for (const lc of route.largeCommunities) communitySet.add(lc)
    }

    return {
        uniqueUpstreams: Array.from(upstreamSet).sort(),
        uniqueCommunities: communitySet.size,
        hasPrepending,
    }
}

export function formatIsoUtcShort(iso: string | null): string {
    if (!iso) return '-'
    const parsed = new Date(iso)
    if (Number.isNaN(parsed.getTime())) return iso
    return `${parsed.toISOString().slice(0, 19).replace('T', ' ')}Z`
}
