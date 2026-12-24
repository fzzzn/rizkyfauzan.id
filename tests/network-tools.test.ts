import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import {
  compressIpv6FromBigInt,
  ipv6ToBigInt,
  isPublicIp,
  isPublicIpv4,
  isPublicIpv6,
  parseCidr,
} from '../shared/utils/ip.ts'
import {
  calculateSubnet,
  convertMacEui64,
  formatBigIntCompact,
  inspectIpv6,
  ipv4ToPtr,
  ipv6ToPtr,
  normalizeHttpTarget,
  splitSubnet,
  toPtrDomain,
} from '../app/utils/network-tools.ts'

describe('shared/utils/ip SSRF & CIDR helpers', () => {
  it('distinguishes public and non-public IPv4 addresses strictly', () => {
    assert.equal(isPublicIpv4('1.1.1.1'), true)
    assert.equal(isPublicIpv4('8.8.4.4'), true)
    assert.equal(isPublicIpv4('0.0.0.0'), false)
    assert.equal(isPublicIpv4('10.0.0.1'), false)
    assert.equal(isPublicIpv4('100.64.0.1'), false)
    assert.equal(isPublicIpv4('127.0.0.1'), false)
    assert.equal(isPublicIpv4('169.254.169.254'), false)
    assert.equal(isPublicIpv4('172.16.0.1'), false)
    assert.equal(isPublicIpv4('172.31.255.255'), false)
    assert.equal(isPublicIpv4('172.32.0.1'), true)
    assert.equal(isPublicIpv4('192.168.1.1'), false)
    assert.equal(isPublicIpv4('198.18.0.1'), false)
    assert.equal(isPublicIpv4('203.0.113.10'), false)
    assert.equal(isPublicIpv4('224.0.0.1'), false)
    assert.equal(isPublicIpv4('255.255.255.255'), false)
  })

  it('distinguishes public and non-public IPv6 addresses strictly', () => {
    assert.equal(isPublicIpv6('2606:4700:4700::1111'), true)
    assert.equal(isPublicIpv6('2a09:bac1:34a0:18::3ab:7'), true)
    assert.equal(isPublicIpv6('::'), false)
    assert.equal(isPublicIpv6('::1'), false)
    assert.equal(isPublicIpv6('::ffff:7f00:1'), false)
    assert.equal(isPublicIpv6('64:ff9b::101:101'), false)
    assert.equal(isPublicIpv6('100::1'), false)
    assert.equal(isPublicIpv6('2001:db8::1'), false)
    assert.equal(isPublicIpv6('2001::1'), false)
    assert.equal(isPublicIpv6('2002:0a00:0001::'), false)
    assert.equal(isPublicIpv6('fc00::1'), false)
    assert.equal(isPublicIpv6('fd12:3456:789a::1'), false)
    assert.equal(isPublicIpv6('fe80::1'), false)
    assert.equal(isPublicIpv6('ff02::1'), false)
  })

  it('rejects malformed or dotted IPv4-mapped IPv6 in isPublicIp', () => {
    assert.equal(isPublicIp('::ffff:127.0.0.1'), false)
    assert.equal(isPublicIp('localhost'), false)
    assert.equal(isPublicIp('1.1.1.1'), true)
    assert.equal(isPublicIp('2606:4700:4700::1111'), true)
  })

  it('parses IPv4 and IPv6 CIDR prefixes', () => {
    assert.deepEqual(parseCidr('1.1.1.0/24'), { ip: '1.1.1.0', family: 'IPv4', prefix: 24 })
    assert.deepEqual(parseCidr('2606:4700::/32'), { ip: '2606:4700::', family: 'IPv6', prefix: 32 })
    assert.equal(parseCidr('1.1.1.0/33'), null)
    assert.equal(parseCidr('2606:4700::/129'), null)
    assert.equal(parseCidr('1.1.1.0'), null)
  })

  it('compresses IPv6 per RFC 5952 (longest run, first on tie)', () => {
    const tie = ipv6ToBigInt('2001:0db8:0000:0000:0001:0000:0000:0001')!
    assert.equal(compressIpv6FromBigInt(tie), '2001:db8::1:0:0:1')
    const singleZero = ipv6ToBigInt('2001:0db8:0000:0001:0001:0001:0001:0001')!
    assert.equal(compressIpv6FromBigInt(singleZero), '2001:db8:0:1:1:1:1:1')
  })
})

describe('app/utils/network-tools', () => {
  it('calculates IPv4 CIDR, netmask input, /31, and /32 subnets', () => {
    const c24 = calculateSubnet('192.168.10.42/24')
    assert.ok(c24)
    assert.equal(c24.cidr, '192.168.10.0/24')
    assert.equal(c24.broadcast, '192.168.10.255')
    assert.equal(c24.netmask, '255.255.255.0')
    assert.equal(c24.wildcardMask, '0.0.0.255')
    assert.equal(c24.firstUsable, '192.168.10.1')
    assert.equal(c24.lastUsable, '192.168.10.254')
    assert.equal(c24.totalAddresses, 256n)
    assert.equal(c24.usableAddresses, 254n)
    assert.equal(c24.ptrZone, '10.168.192.in-addr.arpa')

    const maskForm = calculateSubnet('10.20.30.40 255.255.252.0')
    assert.ok(maskForm)
    assert.equal(maskForm.cidr, '10.20.28.0/22')

    const c31 = calculateSubnet('198.51.100.0/31')
    assert.ok(c31)
    assert.equal(c31.usableAddresses, 2n)
    assert.equal(c31.firstUsable, '198.51.100.0')
    assert.equal(c31.lastUsable, '198.51.100.1')

    const c32 = calculateSubnet('1.1.1.1/32')
    assert.ok(c32)
    assert.equal(c32.usableAddresses, 1n)
    assert.equal(c32.scope.isPublic, true)

    assert.equal(calculateSubnet('192.168.1.1 255.0.255.0'), null)
  })

  it('calculates and splits IPv4 and IPv6 subnets', () => {
    const c24 = calculateSubnet('192.168.10.0/24')!
    const split26 = splitSubnet(c24, 26, 16)
    assert.ok(split26)
    assert.equal(split26.totalSubnets, 4n)
    assert.deepEqual(split26.subnets, [
      '192.168.10.0/26',
      '192.168.10.64/26',
      '192.168.10.128/26',
      '192.168.10.192/26',
    ])

    const v6 = calculateSubnet('2001:db8::/48')!
    assert.equal(v6.subnet64Count, 65536n)
    assert.equal(v6.ptrZone, '0.0.0.0.8.b.d.0.1.0.0.2.ip6.arpa')
    const split64 = splitSubnet(v6, 64, 4)
    assert.ok(split64)
    assert.equal(split64.truncated, true)
    assert.equal(split64.subnets[0], '2001:db8::/64')
    assert.equal(split64.subnets[1], '2001:db8:0:1::/64')
  })

  it('inspects IPv6 addresses, PTR records, and embedded IPv4', () => {
    const doc = inspectIpv6('2001:0db8:0000:0000:0000:ff00:0042:8329')
    assert.ok(doc)
    assert.equal(doc.compressed, '2001:db8::ff00:42:8329')
    assert.equal(doc.expanded, '2001:0db8:0000:0000:0000:ff00:0042:8329')
    assert.equal(doc.scope.label, 'Documentation')
    assert.equal(doc.solicitedNodeMulticast, 'ff02::1:ff42:8329')
    assert.equal(doc.embeddedIpv4, null)
    assert.equal(
      doc.ptr,
      '9.2.3.8.2.4.0.0.0.0.f.f.0.0.0.0.0.0.0.0.0.0.0.0.8.b.d.0.1.0.0.2.ip6.arpa',
    )

    const nat64 = inspectIpv6('64:ff9b::101:101')
    assert.ok(nat64)
    assert.equal(nat64.embeddedIpv4, '1.1.1.1')

    assert.equal(ipv4ToPtr('1.2.3.4'), '4.3.2.1.in-addr.arpa')
    assert.equal(toPtrDomain('1.1.1.1'), '1.1.1.1.in-addr.arpa')
    assert.equal(
      ipv6ToPtr('2606:4700:4700::1111'),
      '1.1.1.1.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.7.4.0.0.7.4.6.0.6.2.ip6.arpa',
    )
  })

  it('converts MAC addresses to EUI-64, link-local, and SLAAC /64', () => {
    const mac = convertMacEui64('52:54:00:12:34:56', '2001:db8:1:2::/64')
    assert.ok(mac)
    assert.equal(mac.isMulticast, false)
    assert.equal(mac.isLocallyAdministered, true)
    assert.equal(mac.formats.ciscoDotted, '5254.0012.3456')
    assert.equal(mac.formats.hyphenUpper, '52-54-00-12-34-56')
    assert.equal(mac.eui64, '5054:00ff:fe12:3456')
    assert.equal(mac.linkLocal, 'fe80::5054:ff:fe12:3456')
    assert.equal(mac.slaacAddress, '2001:db8:1:2:5054:ff:fe12:3456/64')

    assert.ok(convertMacEui64('aabb.ccdd.eeff'))
    assert.ok(convertMacEui64('AA-BB-CC-DD-EE-FF'))
    assert.ok(convertMacEui64('aabbccddeeff'))
    assert.equal(convertMacEui64('zz:54:00:12:34:56'), null)
  })

  it('validates HTTP header checker targets and formats big numbers', () => {
    assert.equal(normalizeHttpTarget('rizkyfauzan.id'), 'https://rizkyfauzan.id/')
    assert.equal(normalizeHttpTarget('http://example.com:80/test'), 'http://example.com/test')
    assert.equal(normalizeHttpTarget('ftp://example.com'), null)
    assert.equal(normalizeHttpTarget('https://user:pass@example.com'), null)
    assert.equal(normalizeHttpTarget('https://example.com:8443'), null)
    assert.equal(formatBigIntCompact(65536n), '65,536')
    assert.match(formatBigIntCompact(1n << 64n), /^~1\.84 × 10\^19$/)
  })
})