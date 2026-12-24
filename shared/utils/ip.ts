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
