import {
    bigIntToIpv4,
    bigIntToIpv6Expanded,
    compressIpv6FromBigInt,
    expandIpv6Groups,
    ipv4ToBigInt,
    ipv6ToBigInt,
    isPublicIpv4,
    isPublicIpv6,
    isValidIpv4,
    isValidIpv6,
    type IpFamily,
} from '../../shared/utils/ip.ts'

export interface IpScopeInfo {
    label: string
    description: string
    isPublic: boolean
}

export interface SubnetCalculation {
    family: IpFamily
    input: string
    cidr: string
    prefix: number
    network: string
    networkExpanded?: string
    broadcast?: string
    netmask?: string
    wildcardMask?: string
    binaryMask?: string
    firstUsable: string
    lastUsable: string
    totalAddresses: bigint
    usableAddresses: bigint
    subnet64Count?: bigint
    scope: IpScopeInfo
    ptrZone: string
    networkInt: bigint
}

export interface SplitSubnetResult {
    targetPrefix: number
    totalSubnets: bigint
    subnets: string[]
    truncated: boolean
}

export interface Ipv6Inspection {
    input: string
    prefix: number | null
    compressed: string
    expanded: string
    groups: string[]
    binaryGroups: string[]
    scope: IpScopeInfo
    solicitedNodeMulticast: string
    ptr: string
    embeddedIpv4: string | null
}

export interface MacEui64Result {
    raw: string
    oui: string
    formats: {
        colonLower: string
        colonUpper: string
        hyphenUpper: string
        ciscoDotted: string
        bareLower: string
    }
    isMulticast: boolean
    isLocallyAdministered: boolean
    eui64: string
    linkLocal: string
    slaacAddress: string | null
    slaacPrefix: string | null
}

const ZERO = BigInt(0)
const ONE = BigInt(1)
const TWO = BigInt(2)
const SHIFT_64 = BigInt(64)
const COMPACT_THRESHOLD = BigInt('1000000000000')
const IPV4_MAX = BigInt('0xffffffff')
const IPV6_MAX = (ONE << BigInt(128)) - ONE
const LAST_24_MASK = BigInt('0xffffff')

function inPrefix(addr: bigint, base: bigint, prefix: number, bits: number): boolean {
    const shift = BigInt(bits - prefix)
    return (addr >> shift) === (base >> shift)
}

export function formatBigInt(value: bigint): string {
    return value.toString(10).replace(/\B(?=(\d{3})+(?!\d))/g, ',')
}

export function formatBigIntCompact(value: bigint): string {
    if (value < COMPACT_THRESHOLD) return formatBigInt(value)
    const str = value.toString(10)
    const exponent = str.length - 1
    const mantissa = `${str[0]}.${str.slice(1, 3)}`
    return `~${mantissa} × 10^${exponent}`
}

export function classifyIpv4(ip: string): IpScopeInfo {
    const addr = ipv4ToBigInt(ip)
    if (addr === null) return { label: 'Invalid', description: 'Not a valid IPv4 address.', isPublic: false }

    const checks: Array<[string, number, string, string]> = [
        ['0.0.0.0', 8, 'This Network', 'RFC 1122 unspecified or current-network address.'],
        ['10.0.0.0', 8, 'Private (RFC 1918)', 'Private internal network space.'],
        ['100.64.0.0', 10, 'CGNAT (RFC 6598)', 'Shared address space for carrier-grade NAT.'],
        ['127.0.0.0', 8, 'Loopback', 'Host-local loopback address (RFC 1122).'],
        ['169.254.0.0', 16, 'Link-Local', 'Auto-configured link-local / cloud metadata range (RFC 3927).'],
        ['172.16.0.0', 12, 'Private (RFC 1918)', 'Private internal network space.'],
        ['192.0.0.0', 24, 'IETF Protocol', 'Reserved for IETF protocol assignments (RFC 6890).'],
        ['192.0.2.0', 24, 'Documentation (TEST-NET-1)', 'Reserved for examples and documentation (RFC 5737).'],
        ['192.168.0.0', 16, 'Private (RFC 1918)', 'Private internal network space.'],
        ['198.18.0.0', 15, 'Benchmarking', 'Interconnect device benchmarking range (RFC 2544).'],
        ['198.51.100.0', 24, 'Documentation (TEST-NET-2)', 'Reserved for examples and documentation (RFC 5737).'],
        ['203.0.113.0', 24, 'Documentation (TEST-NET-3)', 'Reserved for examples and documentation (RFC 5737).'],
        ['224.0.0.0', 4, 'Multicast', 'IPv4 multicast group range (RFC 5771).'],
        ['240.0.0.0', 4, 'Reserved / Broadcast', 'Reserved for future use or limited broadcast (RFC 1112).'],
    ]

    for (const [base, prefix, label, description] of checks) {
        const baseInt = ipv4ToBigInt(base)!
        if (inPrefix(addr, baseInt, prefix, 32)) {
            return { label, description, isPublic: false }
        }
    }

    return {
        label: 'Global Unicast (Public)',
        description: 'Routable public IPv4 address.',
        isPublic: isPublicIpv4(ip),
    }
}

export function classifyIpv6(ip: string): IpScopeInfo {
    const addr = ipv6ToBigInt(ip)
    if (addr === null) return { label: 'Invalid', description: 'Not a valid IPv6 address.', isPublic: false }

    const checks: Array<[string, number, string, string]> = [
        ['::', 128, 'Unspecified', 'Indicates the absence of an address (RFC 4291).'],
        ['::1', 128, 'Loopback', 'Host-local loopback address (RFC 4291).'],
        ['::ffff:0:0', 96, 'IPv4-Mapped', 'Maps an IPv4 address into IPv6 socket space (RFC 4291).'],
        ['64:ff9b::', 96, 'NAT64 Well-Known Prefix', 'Translates between IPv6 and IPv4 hosts (RFC 6052).'],
        ['64:ff9b:1::', 48, 'NAT64 Local-Use', 'Local-use IPv4/IPv6 translation prefix (RFC 8215).'],
        ['100::', 64, 'Discard-Only', 'Routing discard prefix for blackholing (RFC 6666).'],
        ['2001::', 32, 'Teredo', 'Teredo tunneling prefix (RFC 4380).'],
        ['2001:db8::', 32, 'Documentation', 'Reserved for examples and documentation (RFC 3849).'],
        ['2002::', 16, '6to4', 'Legacy 6to4 tunneling prefix (RFC 3056).'],
        ['fc00::', 7, 'Unique Local (ULA)', 'Private non-global IPv6 space (RFC 4193).'],
        ['fe80::', 10, 'Link-Local', 'Scoped to a single L2 link (RFC 4291).'],
        ['ff00::', 8, 'Multicast', 'IPv6 multicast group address (RFC 4291).'],
    ]

    for (const [base, prefix, label, description] of checks) {
        const baseInt = ipv6ToBigInt(base)!
        if (inPrefix(addr, baseInt, prefix, 128)) {
            return { label, description, isPublic: false }
        }
    }

    if (inPrefix(addr, ipv6ToBigInt('2000::')!, 3, 128)) {
        return {
            label: 'Global Unicast (GUA)',
            description: 'Publicly routable IPv6 address space (2000::/3).',
            isPublic: isPublicIpv6(ip),
        }
    }

    return {
        label: 'Reserved / Unassigned',
        description: 'Outside the global unicast 2000::/3 allocation.',
        isPublic: false,
    }
}

export function ipv4ToPtr(ip: string): string | null {
    if (!isValidIpv4(ip)) return null
    return `${ip.split('.').reverse().join('.')}.in-addr.arpa`
}

export function ipv6ToPtr(ip: string): string | null {
    const groups = expandIpv6Groups(ip)
    if (!groups) return null
    return `${groups.join('').split('').reverse().join('.')}.ip6.arpa`
}

export function toPtrDomain(input: string): string | null {
    const trimmed = input.trim()
    if (isValidIpv4(trimmed)) return ipv4ToPtr(trimmed)
    if (isValidIpv6(trimmed)) return ipv6ToPtr(trimmed)
    return null
}

function netmaskToPrefix(mask: string): number | null {
    const maskInt = ipv4ToBigInt(mask)
    if (maskInt === null) return null
    const binary = maskInt.toString(2).padStart(32, '0')
    if (!/^1*0*$/.test(binary)) return null
    return binary.indexOf('0') === -1 ? 32 : binary.indexOf('0')
}

export function calculateSubnet(rawInput: string): SubnetCalculation | null {
    const trimmed = rawInput.trim()
    if (!trimmed) return null

    // Support "IP NETMASK" notation for IPv4 (e.g. "192.168.1.10 255.255.255.0").
    const spaceParts = trimmed.split(/\s+/)
    let ipPart = trimmed
    let prefixPart: number | null = null

    if (spaceParts.length === 2 && isValidIpv4(spaceParts[0]!) && isValidIpv4(spaceParts[1]!)) {
        const derivedPrefix = netmaskToPrefix(spaceParts[1]!)
        if (derivedPrefix === null) return null
        ipPart = spaceParts[0]!
        prefixPart = derivedPrefix
    } else if (trimmed.includes('/')) {
        const slashParts = trimmed.split('/')
        if (slashParts.length !== 2) return null
        ipPart = slashParts[0]!.trim()
        const rawPrefix = slashParts[1]!.trim()
        if (!/^\d+$/.test(rawPrefix)) return null
        prefixPart = Number(rawPrefix)
    }

    if (isValidIpv4(ipPart)) {
        const prefix = prefixPart ?? 32
        if (prefix < 0 || prefix > 32) return null
        const ipInt = ipv4ToBigInt(ipPart)!
        const hostBits = 32 - prefix
        const maskInt = prefix === 0 ? ZERO : (IPV4_MAX << BigInt(hostBits)) & IPV4_MAX
        const wildcardInt = IPV4_MAX ^ maskInt
        const networkInt = ipInt & maskInt
        const broadcastInt = networkInt | wildcardInt
        const totalAddresses = ONE << BigInt(hostBits)

        let firstUsable = bigIntToIpv4(networkInt)
        let lastUsable = bigIntToIpv4(broadcastInt)
        let usableAddresses = totalAddresses

        if (prefix <= 30) {
            firstUsable = bigIntToIpv4(networkInt + ONE)
            lastUsable = bigIntToIpv4(broadcastInt - ONE)
            usableAddresses = totalAddresses - TWO
        }
        // RFC 3021 (/31) keeps 2 usable addresses; /32 keeps 1 host address.

        const network = bigIntToIpv4(networkInt)
        const netOctets = network.split('.')
        const ptrOctetCount = Math.max(0, Math.floor(prefix / 8))
        const ptrZone = ptrOctetCount > 0
            ? `${netOctets.slice(0, ptrOctetCount).reverse().join('.')}.in-addr.arpa`
            : 'in-addr.arpa'

        const binaryMask = maskInt
            .toString(2)
            .padStart(32, '0')
            .match(/.{8}/g)!
            .join('.')

        return {
            family: 'IPv4',
            input: trimmed,
            cidr: `${network}/${prefix}`,
            prefix,
            network,
            broadcast: bigIntToIpv4(broadcastInt),
            netmask: bigIntToIpv4(maskInt),
            wildcardMask: bigIntToIpv4(wildcardInt),
            binaryMask,
            firstUsable,
            lastUsable,
            totalAddresses,
            usableAddresses,
            scope: classifyIpv4(network),
            ptrZone,
            networkInt,
        }
    }

    if (isValidIpv6(ipPart)) {
        const prefix = prefixPart ?? 128
        if (prefix < 0 || prefix > 128) return null
        const ipInt = ipv6ToBigInt(ipPart)!
        const hostBits = 128 - prefix
        const maskInt = prefix === 0 ? ZERO : (IPV6_MAX << BigInt(hostBits)) & IPV6_MAX
        const networkInt = ipInt & maskInt
        const lastInt = networkInt | (IPV6_MAX ^ maskInt)
        const totalAddresses = ONE << BigInt(hostBits)
        const network = compressIpv6FromBigInt(networkInt)
        const networkExpanded = bigIntToIpv6Expanded(networkInt)
        const nibbles = Math.floor(prefix / 4)
        const fullHex = networkExpanded.replace(/:/g, '')
        const ptrZone = nibbles > 0
            ? `${fullHex.slice(0, nibbles).split('').reverse().join('.')}.ip6.arpa`
            : 'ip6.arpa'

        return {
            family: 'IPv6',
            input: trimmed,
            cidr: `${network}/${prefix}`,
            prefix,
            network,
            networkExpanded,
            firstUsable: network,
            lastUsable: compressIpv6FromBigInt(lastInt),
            totalAddresses,
            usableAddresses: totalAddresses,
            subnet64Count: prefix <= 64 ? ONE << BigInt(64 - prefix) : undefined,
            scope: classifyIpv6(network),
            ptrZone,
            networkInt,
        }
    }

    return null
}

export function splitSubnet(
    calc: SubnetCalculation,
    targetPrefix: number,
    limit = 16,
): SplitSubnetResult | null {
    const maxPrefix = calc.family === 'IPv4' ? 32 : 128
    if (!Number.isInteger(targetPrefix) || targetPrefix <= calc.prefix || targetPrefix > maxPrefix) {
        return null
    }

    const totalSubnets = ONE << BigInt(targetPrefix - calc.prefix)
    const blockSize = ONE << BigInt(maxPrefix - targetPrefix)
    const count = totalSubnets > BigInt(limit) ? limit : Number(totalSubnets)
    const subnets: string[] = []

    for (let i = 0; i < count; i++) {
        const start = calc.networkInt + BigInt(i) * blockSize
        const label = calc.family === 'IPv4'
            ? bigIntToIpv4(start)
            : compressIpv6FromBigInt(start)
        subnets.push(`${label}/${targetPrefix}`)
    }

    return {
        targetPrefix,
        totalSubnets,
        subnets,
        truncated: totalSubnets > BigInt(limit),
    }
}

export function inspectIpv6(rawInput: string): Ipv6Inspection | null {
    const trimmed = rawInput.trim()
    if (!trimmed) return null

    let ipPart = trimmed
    let prefix: number | null = null
    if (trimmed.includes('/')) {
        const parts = trimmed.split('/')
        if (parts.length !== 2) return null
        ipPart = parts[0]!.trim()
        const rawPrefix = parts[1]!.trim()
        if (!/^\d+$/.test(rawPrefix)) return null
        prefix = Number(rawPrefix)
        if (prefix < 0 || prefix > 128) return null
    }

    const addrInt = ipv6ToBigInt(ipPart)
    if (addrInt === null) return null

    const expanded = bigIntToIpv6Expanded(addrInt)
    const groups = expanded.split(':')
    const compressed = compressIpv6FromBigInt(addrInt)
    const binaryGroups = groups.map(g => parseInt(g, 16).toString(2).padStart(16, '0'))

    const last24 = addrInt & LAST_24_MASK
    const solicitedBase = ipv6ToBigInt('ff02::1:ff00:0')!
    const solicitedNodeMulticast = compressIpv6FromBigInt(solicitedBase | last24)

    let embeddedIpv4: string | null = null
    if (
        inPrefix(addrInt, ipv6ToBigInt('::ffff:0:0')!, 96, 128)
        || inPrefix(addrInt, ipv6ToBigInt('64:ff9b::')!, 96, 128)
    ) {
        embeddedIpv4 = bigIntToIpv4(addrInt & IPV4_MAX)
    }

    return {
        input: trimmed,
        prefix,
        compressed,
        expanded,
        groups,
        binaryGroups,
        scope: classifyIpv6(compressed),
        solicitedNodeMulticast,
        ptr: `${groups.join('').split('').reverse().join('.')}.ip6.arpa`,
        embeddedIpv4,
    }
}

export function convertMacEui64(macInput: string, prefixInput = ''): MacEui64Result | null {
    const cleaned = macInput.trim().toLowerCase()
    if (!cleaned) return null

    const validFormat = (
        /^[0-9a-f]{2}(:[0-9a-f]{2}){5}$/.test(cleaned)
        || /^[0-9a-f]{2}(-[0-9a-f]{2}){5}$/.test(cleaned)
        || /^[0-9a-f]{4}(\.[0-9a-f]{4}){2}$/.test(cleaned)
        || /^[0-9a-f]{12}$/.test(cleaned)
    )
    if (!validFormat) return null

    const hex = cleaned.replace(/[:.-]/g, '')
    const bytes = hex.match(/.{2}/g)!.map(pair => parseInt(pair, 16))
    const lowerPairs = bytes.map(b => b.toString(16).padStart(2, '0'))
    const upperPairs = lowerPairs.map(p => p.toUpperCase())

    const firstByte = bytes[0]!
    const isMulticast = (firstByte & 0x01) === 1
    const isLocallyAdministered = (firstByte & 0x02) === 2

    const euiBytes = [
        firstByte ^ 0x02,
        bytes[1]!,
        bytes[2]!,
        0xff,
        0xfe,
        bytes[3]!,
        bytes[4]!,
        bytes[5]!,
    ]
    const euiHex = euiBytes.map(b => b.toString(16).padStart(2, '0'))
    const iidGroups = [
        `${euiHex[0]}${euiHex[1]}`,
        `${euiHex[2]}${euiHex[3]}`,
        `${euiHex[4]}${euiHex[5]}`,
        `${euiHex[6]}${euiHex[7]}`,
    ]
    const eui64 = iidGroups.join(':')
    const iidInt = BigInt(`0x${euiHex.join('')}`)
    const linkLocalInt = ipv6ToBigInt('fe80::')! | iidInt
    const linkLocal = compressIpv6FromBigInt(linkLocalInt)

    let slaacAddress: string | null = null
    let slaacPrefix: string | null = null
    const rawPrefix = prefixInput.trim()
    if (rawPrefix) {
        const calc = calculateSubnet(rawPrefix.includes('/') ? rawPrefix : `${rawPrefix}/64`)
        if (calc && calc.family === 'IPv6' && calc.prefix <= 64) {
            const netMasked = (calc.networkInt >> SHIFT_64) << SHIFT_64
            slaacAddress = `${compressIpv6FromBigInt(netMasked | iidInt)}/64`
            slaacPrefix = `${compressIpv6FromBigInt(netMasked)}/64`
        }
    }

    return {
        raw: macInput.trim(),
        oui: upperPairs.slice(0, 3).join(':'),
        formats: {
            colonLower: lowerPairs.join(':'),
            colonUpper: upperPairs.join(':'),
            hyphenUpper: upperPairs.join('-'),
            ciscoDotted: `${lowerPairs[0]}${lowerPairs[1]}.${lowerPairs[2]}${lowerPairs[3]}.${lowerPairs[4]}${lowerPairs[5]}`,
            bareLower: lowerPairs.join(''),
        },
        isMulticast,
        isLocallyAdministered,
        eui64,
        linkLocal,
        slaacAddress,
        slaacPrefix,
    }
}

export function normalizeHttpTarget(raw: string): string | null {
    const trimmed = raw.trim()
    if (!trimmed) return null
    const withScheme = /^[a-z][a-z0-9+.-]*:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`
    try {
        const parsed = new URL(withScheme)
        if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null
        if (!parsed.hostname) return null
        if (parsed.username || parsed.password) return null
        if (parsed.port && parsed.port !== '80' && parsed.port !== '443') return null
        return parsed.toString()
    } catch {
        return null
    }
}