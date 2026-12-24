import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import {
  buildBgpToolsExternalUrl,
  classifyBgpQuery,
  formatIsoUtcShort,
  formatPortSpeed,
  formatVisibilityPercent,
  parseAsPath,
  summarizeAsPaths,
} from '../app/utils/bgp-format.ts'
import type { BgpAsnResult, BgpLookingGlassRoute, BgpPrefixResult } from '../shared/utils/bgp.ts'

describe('app/utils/bgp-format', () => {
  it('classifies ASN, prefix, IP, and invalid BGP queries', () => {
    assert.equal(classifyBgpQuery('AS13335'), 'asn')
    assert.equal(classifyBgpQuery('13335'), 'asn')
    assert.equal(classifyBgpQuery('0'), 'invalid')
    assert.equal(classifyBgpQuery('4294967296'), 'invalid')
    assert.equal(classifyBgpQuery('1.1.1.0/24'), 'prefix')
    assert.equal(classifyBgpQuery('2606:4700:4700::/48'), 'prefix')
    assert.equal(classifyBgpQuery('1.1.1.1'), 'ip')
    assert.equal(classifyBgpQuery('2606:4700:4700::1111'), 'ip')
    assert.equal(classifyBgpQuery('cloudflare.com'), 'invalid')
  })

  it('formats port speeds and visibility percentages cleanly', () => {
    assert.equal(formatPortSpeed(0), '-')
    assert.equal(formatPortSpeed(100), '100M')
    assert.equal(formatPortSpeed(1000), '1G')
    assert.equal(formatPortSpeed(10000), '10G')
    assert.equal(formatPortSpeed(100000), '100G')
    assert.equal(formatPortSpeed(1_200_000), '1.2T')
    assert.equal(formatVisibilityPercent(342, 348), '98.3%')
    assert.equal(formatVisibilityPercent(10, 0), '0.0%')
  })

  it('parses and summarizes AS paths including prepending and communities', () => {
    assert.deepEqual(parseAsPath('3356 174 13335'), ['3356', '174', '13335'])
    assert.deepEqual(parseAsPath(''), [])

    const routes: BgpLookingGlassRoute[] = [
      {
        rrc: 'RRC00',
        location: 'Amsterdam',
        peer: '198.51.100.1',
        asnOrigin: 'AS13335',
        asPath: ['3356', '13335', '13335'],
        communities: ['3356:1', '3356:2'],
        largeCommunities: ['13335:1:2'],
        origin: 'IGP',
        nextHop: '198.51.100.1',
        prefix: '1.1.1.0/24',
        lastUpdated: '2026-12-24T09:00:00Z',
      },
      {
        rrc: 'RRC01',
        location: 'London',
        peer: '198.51.100.2',
        asnOrigin: 'AS13335',
        asPath: ['174', '13335'],
        communities: ['174:21000'],
        largeCommunities: [],
        origin: 'IGP',
        nextHop: '198.51.100.2',
        prefix: '1.1.1.0/24',
        lastUpdated: '2026-12-24T09:05:00Z',
      },
    ]

    assert.deepEqual(summarizeAsPaths(routes), {
      uniqueUpstreams: ['AS174', 'AS3356'],
      uniqueCommunities: 4,
      hasPrepending: true,
    })
  })

  it('builds external bgp.tools URLs and formats UTC timestamps', () => {
    const asnRes = { kind: 'asn', asnNumber: 13335 } as BgpAsnResult
    const prefixRes = { kind: 'prefix', prefix: '1.1.1.0/24', query: '1.1.1.1' } as BgpPrefixResult
    assert.equal(buildBgpToolsExternalUrl(asnRes), 'https://bgp.tools/as/13335')
    assert.equal(buildBgpToolsExternalUrl(prefixRes), 'https://bgp.tools/prefix/1.1.1.0/24')
    assert.equal(formatIsoUtcShort('2026-12-24T09:05:12.345Z'), '2026-12-24 09:05:12Z')
    assert.equal(formatIsoUtcShort(null), '-')
  })
})
