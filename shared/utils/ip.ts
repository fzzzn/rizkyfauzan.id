export type IpFamily = 'IPv4' | 'IPv6'

const IPV4_RE = /^(?:\d{1,3}\.){3}\d{1,3}$/
const IPV6_GROUP_RE = /^[0-9a-f]{1,4}$/i

export function isValidIpv4(value: string): boolean {
    if (!IPV4_RE.test(value)) return false
    return value.split('.').every(octet => Number(octet) <= 255)
}

export function isValidIpv6(value: string): boolean {
    if (!value.includes(':') || value.includes(':::')) return false
    const halves = value.split('::')
    if (halves.length > 2) return false
    const left = halves[0] ? halves[0].split(':') : []
    const right = halves.length === 2 && halves[1] ? halves[1].split(':') : []
    if (![...left, ...right].every(group => IPV6_GROUP_RE.test(group))) return false
    return halves.length === 2 ? left.length + right.length < 8 : left.length === 8
}

export function isValidIpForFamily(value: string, family: IpFamily): boolean {
    return family === 'IPv4' ? isValidIpv4(value) : isValidIpv6(value)
}

export function isValidIp(value: string): boolean {
    return isValidIpv4(value) || isValidIpv6(value)
}

const ZERO = BigInt(0)
const ONE = BigInt(1)
const IPV4_MAX = BigInt('0xffffffff')
const IPV6_MAX = (ONE << BigInt(128)) - ONE
const BYTE_MASK = BigInt(0xff)
const WORD_MASK = BigInt(0xffff)
const SHIFT_8 = BigInt(8)
const SHIFT_16 = BigInt(16)
const SHIFT_24 = BigInt(24)

export function ipv4ToBigInt(value: string): bigint | null {
    if (!isValidIpv4(value)) return null
    return value.split('.').reduce((acc, part) => (acc << SHIFT_8) + BigInt(Number(part)), ZERO)
}

export function bigIntToIpv4(value: bigint): string {
    const clamped = value & IPV4_MAX
    return [
        (clamped >> SHIFT_24) & BYTE_MASK,
        (clamped >> SHIFT_16) & BYTE_MASK,
        (clamped >> SHIFT_8) & BYTE_MASK,
        clamped & BYTE_MASK,
    ].map(n => n.toString(10)).join('.')
}

export function expandIpv6Groups(value: string): string[] | null {
    if (!isValidIpv6(value)) return null
    const halves = value.split('::')
    const left = halves[0] ? halves[0].split(':') : []
    const right = halves.length === 2 && halves[1] ? halves[1].split(':') : []
    const zeros = halves.length === 2 ? Array(8 - left.length - right.length).fill('0') : []
    return [...left, ...zeros, ...right].map(group => group.toLowerCase().padStart(4, '0'))
}

export function ipv6ToBigInt(value: string): bigint | null {
    const groups = expandIpv6Groups(value)
    if (!groups) return null
    return groups.reduce((acc, group) => (acc << SHIFT_16) + BigInt(parseInt(group, 16)), ZERO)
}

export function bigIntToIpv6Expanded(value: bigint): string {
    const clamped = value & IPV6_MAX
    const groups: string[] = []
    for (let i = 7; i >= 0; i--) {
        groups.push(((clamped >> BigInt(i * 16)) & WORD_MASK).toString(16).padStart(4, '0'))
    }
    return groups.join(':')
}

export function compressIpv6FromBigInt(value: bigint): string {
    const clamped = value & IPV6_MAX
    const groups: number[] = []
    for (let i = 7; i >= 0; i--) {
        groups.push(Number((clamped >> BigInt(i * 16)) & WORD_MASK))
    }

    // RFC 5952: compress the longest run of >= 2 consecutive zero hextets (first wins on tie).
    let bestStart = -1
    let bestLen = 0
    let curStart = -1
    let curLen = 0
    for (let i = 0; i < 8; i++) {
        if (groups[i] === 0) {
            if (curStart === -1) curStart = i
            curLen++
            if (curLen > bestLen) {
                bestStart = curStart
                bestLen = curLen
            }
        } else {
            curStart = -1
            curLen = 0
        }
    }

    if (bestLen < 2) {
        return groups.map(g => g.toString(16)).join(':')
    }

    const left = groups.slice(0, bestStart).map(g => g.toString(16)).join(':')
    const right = groups.slice(bestStart + bestLen).map(g => g.toString(16)).join(':')
    return `${left}::${right}`
}

function inCidr(addr: bigint, base: bigint, prefix: number, bits: number): boolean {
    const shift = BigInt(bits - prefix)
    return (addr >> shift) === (base >> shift)
}

const IPV4_NON_PUBLIC_RANGES: Array<[string, number]> = [
    ['0.0.0.0', 8],
    ['10.0.0.0', 8],
    ['100.64.0.0', 10],
    ['127.0.0.0', 8],
    ['169.254.0.0', 16],
    ['172.16.0.0', 12],
    ['192.0.0.0', 24],
    ['192.0.2.0', 24],
    ['192.168.0.0', 16],
    ['198.18.0.0', 15],
    ['198.51.100.0', 24],
    ['203.0.113.0', 24],
    ['224.0.0.0', 4],
    ['240.0.0.0', 4],
]

const IPV6_NON_PUBLIC_GUA_SUBRANGES: Array<[string, number]> = [
    ['2001::', 32],
    ['2001:db8::', 32],
    ['2002::', 16],
]

export function isPublicIpv4(value: string): boolean {
    const addr = ipv4ToBigInt(value)
    if (addr === null) return false
    return !IPV4_NON_PUBLIC_RANGES.some(([base, prefix]) => {
        const baseInt = ipv4ToBigInt(base)
        return baseInt !== null && inCidr(addr, baseInt, prefix, 32)
    })
}

export function isPublicIpv6(value: string): boolean {
    const addr = ipv6ToBigInt(value)
    if (addr === null) return false
    const guaBase = ipv6ToBigInt('2000::')!
    if (!inCidr(addr, guaBase, 3, 128)) return false
    return !IPV6_NON_PUBLIC_GUA_SUBRANGES.some(([base, prefix]) => {
        const baseInt = ipv6ToBigInt(base)
        return baseInt !== null && inCidr(addr, baseInt, prefix, 128)
    })
}

export function isPublicIp(value: string): boolean {
    if (isValidIpv4(value)) return isPublicIpv4(value)
    if (isValidIpv6(value)) return isPublicIpv6(value)
    return false
}

export function parseCidr(input: string): { ip: string; family: IpFamily; prefix: number } | null {
    const trimmed = input.trim()
    if (!trimmed) return null
    const parts = trimmed.split('/')
    if (parts.length !== 2) return null
    const ip = parts[0]!.trim()
    const rawPrefix = parts[1]!.trim()
    if (!/^\d+$/.test(rawPrefix)) return null
    const prefix = Number(rawPrefix)

    if (isValidIpv4(ip) && prefix >= 0 && prefix <= 32) {
        return { ip, family: 'IPv4', prefix }
    }
    if (isValidIpv6(ip) && prefix >= 0 && prefix <= 128) {
        return { ip, family: 'IPv6', prefix }
    }
    return null
}
