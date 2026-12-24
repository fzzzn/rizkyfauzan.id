export type IpFamily = 'IPv4' | 'IPv6'

export interface IpProbeEndpoint {
    host: string
    url: string
    format: 'text' | 'json'
}

export const STACK_PROBES: Record<IpFamily, IpProbeEndpoint[]> = {
    IPv4: [
        { host: 'ipv4.icanhazip.com', url: 'https://ipv4.icanhazip.com', format: 'text' },
        { host: 'api4.ipify.org', url: 'https://api4.ipify.org?format=json', format: 'json' },
    ],
    IPv6: [
        { host: 'ipv6.icanhazip.com', url: 'https://ipv6.icanhazip.com', format: 'text' },
        { host: 'api6.ipify.org', url: 'https://api6.ipify.org?format=json', format: 'json' },
    ],
}

const IPV4_RE = /^(?:\d{1,3}\.){3}\d{1,3}$/
const IPV6_RE = /^[0-9a-f:]+$/i

export function isValidIpForFamily(value: string, family: IpFamily): boolean {
    if (family === 'IPv4') {
        if (!IPV4_RE.test(value)) return false
        return value.split('.').every(octet => Number(octet) <= 255)
    }
    return value.includes(':') && IPV6_RE.test(value)
}

async function fetchSingleProbe(
    probe: IpProbeEndpoint,
    family: IpFamily,
    outerSignal?: AbortSignal,
    timeoutMs = 3000,
): Promise<string> {
    const controller = new AbortController()
    const onOuterAbort = () => controller.abort()
    if (outerSignal?.aborted) {
        throw new DOMException('Aborted', 'AbortError')
    }
    outerSignal?.addEventListener('abort', onOuterAbort, { once: true })
    const timer = setTimeout(() => controller.abort(), timeoutMs)

    try {
        const res = await fetch(probe.url, { signal: controller.signal, cache: 'no-store' })
        if (!res.ok) throw new Error(`HTTP ${res.status}`)
        const raw = probe.format === 'json'
            ? ((await res.json() as { ip?: unknown })?.ip)
            : await res.text()
        const ip = typeof raw === 'string' ? raw.trim() : ''
        if (!isValidIpForFamily(ip, family)) throw new Error('Invalid IP response')
        return ip
    } finally {
        clearTimeout(timer)
        outerSignal?.removeEventListener('abort', onOuterAbort)
    }
}

export interface ProbeResult {
    ip: string | null
    host: string | null
    checkedHosts: string[]
}

export async function probeIpFamily(
    family: IpFamily,
    options: {
        signal?: AbortSignal
        onAttempt?: (host: string) => void
        timeoutMs?: number
    } = {},
): Promise<ProbeResult> {
    const checkedHosts: string[] = []
    for (const probe of STACK_PROBES[family]) {
        if (options.signal?.aborted) {
            return { ip: null, host: null, checkedHosts }
        }
        options.onAttempt?.(probe.host)
        checkedHosts.push(probe.host)
        try {
            const ip = await fetchSingleProbe(probe, family, options.signal, options.timeoutMs)
            return { ip, host: probe.host, checkedHosts }
        } catch {
            if (options.signal?.aborted) {
                return { ip: null, host: null, checkedHosts }
            }
        }
    }
    return { ip: null, host: null, checkedHosts }
}
