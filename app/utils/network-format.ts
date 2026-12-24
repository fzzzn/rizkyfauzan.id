export const DNS_RCODE_NAMES: Record<number, string> = {
    0: 'NOERROR',
    1: 'FORMERR',
    2: 'SERVFAIL',
    3: 'NXDOMAIN',
    4: 'NOTIMP',
    5: 'REFUSED',
}

export const DNSSEC_ALGORITHMS: Record<number, string> = {
    5: 'RSASHA1',
    7: 'RSASHA1-NSEC3-SHA1',
    8: 'RSASHA256',
    10: 'RSASHA512',
    13: 'ECDSAP256SHA256',
    14: 'ECDSAP384SHA384',
    15: 'ED25519',
    16: 'ED448',
}

export const DNSSEC_DIGEST_TYPES: Record<number, string> = {
    1: 'SHA-1',
    2: 'SHA-256',
    4: 'SHA-384',
}

export const EPP_STATUS_DESCRIPTIONS: Record<string, string> = {
    'active': 'Normal active domain status.',
    'ok': 'Normal active domain with no pending restrictions.',
    'client delete prohibited': 'Registrar blocks deletion requests.',
    'client hold': 'Domain is suspended by the registrar.',
    'client renew prohibited': 'Registrar blocks manual renewal requests.',
    'client transfer prohibited': 'Registrar blocks transfers to another registrar.',
    'client update prohibited': 'Registrar blocks unauthorized record updates.',
    'server delete prohibited': 'Registry blocks deletion requests.',
    'server hold': 'Domain is suspended by the registry.',
    'server renew prohibited': 'Registry blocks renewal requests.',
    'server transfer prohibited': 'Registry blocks transfers to another registrar.',
    'server update prohibited': 'Registry blocks record updates.',
    'pending delete': 'Scheduled for deletion after redemption period.',
    'pending transfer': 'Transfer to another registrar is in progress.',
    'redemption period': 'Expired and recoverable for a fee before deletion.',
}

export function getDnsStatusLabel(status: number): string {
    return DNS_RCODE_NAMES[status] || `RCODE_${status}`
}

export function getDnssecAlgorithmLabel(algorithm: number): string {
    const name = DNSSEC_ALGORITHMS[algorithm]
    return name ? `${algorithm} (${name})` : String(algorithm)
}

export function getDnssecDigestLabel(digestType: number): string {
    const name = DNSSEC_DIGEST_TYPES[digestType]
    return name ? `${digestType} (${name})` : String(digestType)
}

export function getEppStatusDescription(status: string): string | null {
    return EPP_STATUS_DESCRIPTIONS[status.toLowerCase()] || null
}

export function formatUtcTimestamp(iso: string | null): string {
    if (!iso) return 'Unavailable'
    const parsed = new Date(iso)
    if (Number.isNaN(parsed.getTime())) return iso
    return `${parsed.toISOString().slice(0, 19).replace('T', ' ')} UTC`
}

export function formatRelativeAge(iso: string | null, mode: 'past' | 'future', nowMs = Date.now()): string | null {
    if (!iso) return null
    const targetMs = new Date(iso).getTime()
    if (Number.isNaN(targetMs)) return null

    const diffMs = mode === 'past' ? nowMs - targetMs : targetMs - nowMs
    const days = Math.floor(Math.abs(diffMs) / 86_400_000)

    const formatSpan = (totalDays: number): string => {
        if (totalDays >= 365) {
            const years = Math.floor(totalDays / 365)
            const months = Math.floor((totalDays % 365) / 30)
            if (months > 0) return `${years}y ${months}mo`
            return `${years}y`
        }
        if (totalDays >= 30) {
            const months = Math.floor(totalDays / 30)
            return `${months}mo`
        }
        return `${totalDays}d`
    }

    if (mode === 'past') {
        return diffMs < 0 ? `in ${formatSpan(days)}` : `${formatSpan(days)} old`
    }
    if (diffMs < 0) return `expired ${formatSpan(days)} ago`
    if (days === 0) return 'expires today'
    return `expires in ${formatSpan(days)}`
}

export function extractRdapHost(href: string): string {
    try {
        return new URL(href).host
    } catch {
        return href
    }
}
