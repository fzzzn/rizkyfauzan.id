import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import {
  isValidIp,
  isValidIpForFamily,
  isValidIpv4,
  isValidIpv6,
} from '../shared/utils/ip.ts'
import { probeIpFamily, STACK_PROBES } from '../app/utils/ip-probe.ts'
import {
  applyTextFilter,
  commonPrefix,
  formatCowsay,
  formatShortDate,
  splitPipeline,
  tokenizeArgs,
  wrapText,
} from '../app/utils/terminal.ts'
import {
  formatActivity,
  getActivityType,
  getDiscordStatusBadgeClasses,
  getDiscordStatusText,
  getPrimaryActivity,
} from '../app/utils/discord.ts'
import {
  extractRdapHost,
  formatRelativeAge,
  formatUtcTimestamp,
  getDnsStatusLabel,
  getDnssecAlgorithmLabel,
  getDnssecDigestLabel,
  getEppStatusDescription,
} from '../app/utils/network-format.ts'

describe('shared/utils/ip', () => {
  it('validates IPv4 octets strictly', () => {
    assert.equal(isValidIpv4('1.1.1.1'), true)
    assert.equal(isValidIpv4('255.255.255.255'), true)
    assert.equal(isValidIpv4('999.999.999.999'), false)
    assert.equal(isValidIpv4('1.2.3'), false)
    assert.equal(isValidIpv4('1.2.3.256'), false)
    assert.equal(isValidIpv4('::1'), false)
  })

  it('validates IPv6 groups and compression strictly', () => {
    assert.equal(isValidIpv6('::1'), true)
    assert.equal(isValidIpv6('2606:4700:4700::1111'), true)
    assert.equal(isValidIpv6('2001:0db8:0000:0000:0000:ff00:0042:8329'), true)
    assert.equal(isValidIpv6(':::'), false)
    assert.equal(isValidIpv6('2001::db8::1'), false)
    assert.equal(isValidIpv6('1:2:3:4:5:6:7:8:9'), false)
    assert.equal(isValidIpv6('2001:db8:zzzz::1'), false)
    assert.equal(isValidIpv6('1.1.1.1'), false)
  })

  it('matches family and combined validators', () => {
    assert.equal(isValidIpForFamily('8.8.8.8', 'IPv4'), true)
    assert.equal(isValidIpForFamily('8.8.8.8', 'IPv6'), false)
    assert.equal(isValidIpForFamily('2606:4700::1', 'IPv6'), true)
    assert.equal(isValidIp('::1'), true)
    assert.equal(isValidIp('not-an-ip'), false)
  })
})

describe('app/utils/ip-probe', () => {
  it('prefers icanhazip.com before ipify.org', () => {
    assert.equal(STACK_PROBES.IPv4[0]?.host, 'ipv4.icanhazip.com')
    assert.equal(STACK_PROBES.IPv4[1]?.host, 'api4.ipify.org')
    assert.equal(STACK_PROBES.IPv6[0]?.host, 'ipv6.icanhazip.com')
    assert.equal(STACK_PROBES.IPv6[1]?.host, 'api6.ipify.org')
  })

  it('falls back to ipify.org when icanhazip.com fails or returns invalid data', async () => {
    const originalFetch = globalThis.fetch
    const attempted: string[] = []
    globalThis.fetch = (async (input: string | URL | Request) => {
      const url = String(input)
      if (url.includes('icanhazip')) {
        return new Response('not-an-ip', { status: 200 })
      }
      return new Response(JSON.stringify({ ip: '203.0.113.10' }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    }) as typeof fetch

    try {
      const res = await probeIpFamily('IPv4', {
        onAttempt: host => attempted.push(host),
      })
      assert.equal(res.ip, '203.0.113.10')
      assert.equal(res.host, 'api4.ipify.org')
      assert.deepEqual(attempted, ['ipv4.icanhazip.com', 'api4.ipify.org'])
    } finally {
      globalThis.fetch = originalFetch
    }
  })

  it('returns null promptly when aborted before fetching', async () => {
    const controller = new AbortController()
    controller.abort()
    const res = await probeIpFamily('IPv6', { signal: controller.signal })
    assert.equal(res.ip, null)
    assert.equal(res.host, null)
    assert.deepEqual(res.checkedHosts, [])
  })
})

describe('app/utils/terminal', () => {
  it('computes common prefixes', () => {
    assert.equal(commonPrefix(['projects', 'profile', 'proto']), 'pro')
    assert.equal(commonPrefix(['alpha', 'beta']), '')
    assert.equal(commonPrefix([]), '')
  })

  it('wraps text and formats cowsay within maxWidth', () => {
    const lines = wrapText('one two three four superlongword', 10)
    assert.ok(lines.every(line => line.length <= 10))
    const cow = formatCowsay('hello world', 20)
    assert.ok(cow.includes('< hello world >'))
    assert.ok(cow.includes('||----w |'))
  })

  it('tokenizes quotes and splits pipelines while respecting quotes', () => {
    assert.deepEqual(tokenizeArgs('grep -i "hello world" \'foo bar\''), ['grep', '-i', 'hello world', 'foo bar'])
    assert.deepEqual(
      splitPipeline('cat a.txt | grep "x|y" | wc -l'),
      ['cat a.txt', 'grep "x|y"', 'wc -l'],
    )
  })

  it('applies grep, wc, head, and tail filters cleanly', () => {
    const sample = 'MikroTik RouterOS\nVyOS 10G\nDebian 13\nmikrotik ipv6'
    assert.deepEqual(applyTextFilter(sample, 'grep -i -c mikrotik'), { ok: true, output: '2' })
    assert.deepEqual(applyTextFilter(sample, 'grep -v MikroTik'), { ok: true, output: 'VyOS 10G\nDebian 13\nmikrotik ipv6' })
    assert.deepEqual(applyTextFilter(sample, 'wc -l'), { ok: true, output: '4' })
    assert.deepEqual(applyTextFilter(sample, 'head -n 2'), { ok: true, output: 'MikroTik RouterOS\nVyOS 10G' })
    assert.deepEqual(applyTextFilter(sample, 'tail -n 0'), { ok: true, output: '' })
    assert.equal(applyTextFilter(sample, 'grep').ok, false)
    assert.equal(applyTextFilter(sample, 'sed s/a/b/').ok, false)
  })

  it('formats ISO timestamps as YYYY-MM-DD', () => {
    assert.equal(formatShortDate('2026-12-24T10:00:00Z'), '2026-12-24')
    assert.equal(formatShortDate(null), 'Unknown')
  })
})

describe('app/utils/discord', () => {
  it('maps status labels, badge classes, and activity types', () => {
    assert.equal(getDiscordStatusText('online'), 'Online')
    assert.equal(getDiscordStatusText('dnd'), 'DND')
    assert.equal(getDiscordStatusText('unknown'), 'Offline')
    assert.equal(getActivityType(0), 'Playing')
    assert.equal(getActivityType(4), '')
    assert.ok(getDiscordStatusBadgeClasses('idle').includes('amber'))
  })

  it('formats activities and prioritizes non-custom status', () => {
    const custom = { id: '1', name: 'Status note', type: 4 }
    const coding = { id: '2', name: 'VS Code', type: 0, details: 'Editing', state: 'rizkyfauzan.id' }
    assert.equal(getPrimaryActivity([custom, coding]), coding)
    assert.equal(getPrimaryActivity([custom]), custom)
    assert.equal(getPrimaryActivity([]), null)
    assert.equal(formatActivity(coding), 'Playing VS Code - Editing (rizkyfauzan.id)')
  })
})

describe('app/utils/network-format', () => {
  it('maps DNS RCODE, DNSSEC algorithm, digest, and EPP descriptions', () => {
    assert.equal(getDnsStatusLabel(0), 'NOERROR')
    assert.equal(getDnsStatusLabel(3), 'NXDOMAIN')
    assert.equal(getDnsStatusLabel(99), 'RCODE_99')
    assert.equal(getDnssecAlgorithmLabel(13), '13 (ECDSAP256SHA256)')
    assert.equal(getDnssecAlgorithmLabel(250), '250')
    assert.equal(getDnssecDigestLabel(2), '2 (SHA-256)')
    assert.ok(getEppStatusDescription('client transfer prohibited')?.includes('Registrar'))
    assert.equal(getEppStatusDescription('unknown-status'), null)
  })

  it('formats UTC timestamps, relative ages, and RDAP hosts', () => {
    assert.equal(formatUtcTimestamp('2026-12-24T08:56:54Z'), '2026-12-24 08:56:54 UTC')
    assert.equal(formatUtcTimestamp(null), 'Unavailable')
    const now = Date.parse('2026-12-24T00:00:00Z')
    assert.equal(formatRelativeAge('2024-12-01T00:00:00Z', 'past', now), '2y old')
    assert.equal(formatRelativeAge('2027-12-01T00:00:00Z', 'future', now), 'expires in 11mo')
    assert.equal(formatRelativeAge('2026-12-10T00:00:00Z', 'future', now), 'expired 14d ago')
    assert.equal(extractRdapHost('https://rdap.pandi.id/rdap/domain/rizkyfauzan.id'), 'rdap.pandi.id')
  })
})
