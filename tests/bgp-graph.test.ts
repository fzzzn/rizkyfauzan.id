import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import {
  buildAsnGraph,
  buildPrefixGraph,
  shortenOrgLabel,
} from '../app/utils/bgp-graph.ts'
import type { BgpAsnResult, BgpLookingGlassRoute } from '../shared/utils/bgp.ts'

describe('app/utils/bgp-graph', () => {
  it('shortens verbose corporate names and uses canonical Tier 1 / IX labels', () => {
    assert.equal(shortenOrgLabel('Level 3 Parent, LLC', 3356), 'Lumen')
    assert.equal(shortenOrgLabel('NTT America, Inc.', 2914), 'NTT')
    assert.equal(shortenOrgLabel('DE-CIX Management GmbH', 6695), 'DE-CIX')
    assert.equal(shortenOrgLabel('PT Mora Telematika Indonesia Tbk', 23947), 'Mora Telematika…')
    assert.equal(shortenOrgLabel('Internet Initiative Japan', 2497), 'Internet Initia…')
    assert.equal(shortenOrgLabel('MyRepublic', 63859), 'MyRepublic')
    assert.equal(shortenOrgLabel('', 63859), '')
  })

  it('builds a bgp.tools-style layered graph with Origins, Tier 1 split, and collapsed IX RS', () => {
    const routes: BgpLookingGlassRoute[] = [
      {
        rrc: 'RRC00',
        location: 'Amsterdam',
        peer: '198.51.100.1',
        asnOrigin: 'AS63859',
        asPath: ['7018', '174', '23947', '63859', '63859'],
        communities: [],
        largeCommunities: [],
        origin: 'IGP',
        nextHop: '198.51.100.1',
        prefix: '210.87.88.0/24',
        lastUpdated: '2026-12-24T09:00:00Z',
      },
      {
        rrc: 'RRC01',
        location: 'London',
        peer: '198.51.100.2',
        asnOrigin: 'AS63859',
        asPath: ['3356', '2914', '23947', '63859'],
        communities: [],
        largeCommunities: [],
        origin: 'IGP',
        nextHop: '198.51.100.2',
        prefix: '210.87.88.0/24',
        lastUpdated: '2026-12-24T09:00:00Z',
      },
      {
        rrc: 'RRC03',
        location: 'Amsterdam',
        peer: '198.51.100.3',
        asnOrigin: 'AS63859',
        asPath: ['6777', '6939', '23947', '63859'],
        communities: [],
        largeCommunities: [],
        origin: 'IGP',
        nextHop: '198.51.100.3',
        prefix: '210.87.88.0/24',
        lastUpdated: '2026-12-24T09:00:00Z',
      },
    ]

    const graph = buildPrefixGraph(
      '210.87.88.0/24',
      routes,
      { AS63859: 'MyRepublic', AS23947: 'Moratel', AS6939: 'Hurricane Electric' },
      { collapseIxRs: true, minEdgeWeight: 1, maxNodes: 35, scaleEdgesByWeight: true },
    )

    assert.equal(graph.title, 'Realtime Data (210.87.88.0/24)')
    assert.deepEqual(graph.clusters.map(c => c.id), ['origins', 'tier1', 'ix'])

    const byId = new Map(graph.nodes.map(n => [n.id, n]))
    assert.equal(byId.get('AS63859')?.kind, 'origin')
    assert.equal(byId.get('AS23947')?.kind, 'transit')
    assert.equal(byId.get('AS6939')?.kind, 'transit')
    assert.equal(byId.get('AS174')?.kind, 'tier1')
    assert.equal(byId.get('AS7018')?.kind, 'tier1')
    assert.equal(byId.get('IX_RS')?.label, 'IX Route Servers')
    assert.equal(byId.get('IX_RS')?.clickable, false)

    // AS174 feeds AS7018 (inner Tier 1), so AS7018 must sit strictly to the right of AS174.
    assert.ok(byId.get('AS174')!.column < byId.get('AS7018')!.column)
    // Prepending on AS63859 must be stripped so no self-loop exists.
    assert.equal(graph.edges.some(e => e.from === e.to), false)
    assert.ok(graph.edges.some(e => e.from === 'AS63859' && e.to === 'AS23947' && e.weight === 3))
    assert.ok(graph.edges.some(e => e.from === 'AS6939' && e.to === 'IX_RS'))
  })

  it('expands individual IX route servers when collapseIxRs is false and filters by minEdgeWeight', () => {
    const routes: BgpLookingGlassRoute[] = [
      {
        rrc: 'RRC00',
        location: 'AMS',
        peer: '198.51.100.1',
        asnOrigin: 'AS13335',
        asPath: ['6777', '13335'],
        communities: [],
        largeCommunities: [],
        origin: 'IGP',
        nextHop: '198.51.100.1',
        prefix: '1.1.1.0/24',
        lastUpdated: null,
      },
      {
        rrc: 'RRC01',
        location: 'LON',
        peer: '198.51.100.2',
        asnOrigin: 'AS13335',
        asPath: ['8714', '13335'],
        communities: [],
        largeCommunities: [],
        origin: 'IGP',
        nextHop: '198.51.100.2',
        prefix: '1.1.1.0/24',
        lastUpdated: null,
      },
    ]

    const expanded = buildPrefixGraph('1.1.1.0/24', routes, {}, { collapseIxRs: false })
    assert.ok(expanded.nodes.some(n => n.id === 'AS6777' && n.label === 'AMS-IX' && n.clickable))
    assert.ok(expanded.nodes.some(n => n.id === 'AS8714' && n.label === 'LINX' && n.clickable))

    const filtered = buildPrefixGraph('1.1.1.0/24', routes, {}, { collapseIxRs: true, minEdgeWeight: 2 })
    assert.equal(filtered.edges.length, 1)
    assert.equal(filtered.edges[0]?.id, 'AS13335->IX_RS')
  })

  it('builds an ASN connectivity graph with downstreams as origins and upstreams on the right', () => {
    const asnData = {
      kind: 'asn',
      query: 'AS23947',
      asn: 'AS23947',
      asnNumber: 23947,
      holder: 'Moratel',
      announced: true,
      rirBlock: null,
      totalPrefixes: 10,
      ipv4Count: 8,
      ipv6Count: 2,
      prefixesLoaded: true,
      prefixesSource: 'announced-prefixes',
      prefixes: [],
      truncated: false,
      neighboursLoaded: true,
      neighbourCounts: { left: 2, right: 1, uncertain: 0, unique: 3 },
      neighbours: {
        left: [
          { asn: 'AS174', holder: 'Cogent', type: 'left', power: 50, v4Peers: 40, v6Peers: 10 },
          { asn: 'AS2914', holder: 'NTT', type: 'left', power: 40, v4Peers: 30, v6Peers: 10 },
        ],
        right: [
          { asn: 'AS63859', holder: 'MyRepublic', type: 'right', power: 20, v4Peers: 15, v6Peers: 5 },
        ],
        uncertain: [],
      },
      abuseContacts: [],
      authoritativeRir: 'IDNIC',
      warnings: [],
      peeringDb: null,
    } as BgpAsnResult

    const graph = buildAsnGraph(asnData)
    const byId = new Map(graph.nodes.map(n => [n.id, n]))
    assert.equal(byId.get('AS63859')?.kind, 'origin')
    assert.equal(byId.get('AS23947')?.kind, 'transit')
    assert.equal(byId.get('AS174')?.kind, 'tier1')
    assert.ok(byId.get('AS63859')!.column < byId.get('AS23947')!.column)
    assert.ok(byId.get('AS23947')!.column < byId.get('AS174')!.column)

    // Duplicate neighbour present in both left and right must resolve to one direction only.
    const dupGraph = buildAsnGraph({
      ...asnData,
      neighbours: {
        left: [{ asn: 'AS55701', holder: 'PeerA', type: 'left', power: 5, v4Peers: 3, v6Peers: 2 }],
        right: [{ asn: 'AS55701', holder: 'PeerA', type: 'right', power: 20, v4Peers: 10, v6Peers: 10 }],
        uncertain: [],
      },
    })
    assert.equal(dupGraph.edges.filter(e => e.from === 'AS23947' && e.to === 'AS55701').length, 0)
    assert.equal(dupGraph.edges.filter(e => e.from === 'AS55701' && e.to === 'AS23947').length, 1)
  })

  it('trims paths beyond Tier 1, hides dead-end collector peers, and drops orphans', () => {
    const routes: BgpLookingGlassRoute[] = [
      {
        rrc: 'RRC00',
        location: 'AMS',
        peer: '198.51.100.1',
        asnOrigin: 'AS141968',
        asPath: ['271253', '174', '199524', '141968'],
        communities: [],
        largeCommunities: [],
        origin: 'IGP',
        nextHop: '198.51.100.1',
        prefix: '103.0.0.0/24',
        lastUpdated: null,
      },
      {
        rrc: 'RRC01',
        location: 'TYO',
        peer: '198.51.100.2',
        asnOrigin: 'AS141968',
        asPath: ['2497', '199524', '141968'],
        communities: [],
        largeCommunities: [],
        origin: 'IGP',
        nextHop: '198.51.100.2',
        prefix: '103.0.0.0/24',
        lastUpdated: null,
      },
    ]

    const clean = buildPrefixGraph('103.0.0.0/24', routes, {}, { stopAtTier1: true, hideDeadEndPeers: true })
    assert.equal(clean.nodes.some(n => n.id === 'AS271253'), false)
    assert.equal(clean.nodes.some(n => n.id === 'AS2497'), false)
    assert.equal(clean.nodes.some(n => n.id === 'AS174'), true)

    const raw = buildPrefixGraph('103.0.0.0/24', routes, {}, { stopAtTier1: false, hideDeadEndPeers: false })
    assert.equal(raw.nodes.some(n => n.id === 'AS271253'), true)
    assert.equal(raw.nodes.some(n => n.id === 'AS2497'), true)

    // When maxNodes prunes AS199524, AS2497 becomes unreachable and must NOT float orphaned in col 1.
    const pruned = buildPrefixGraph(
      '103.0.0.0/24',
      [
        {
          rrc: 'RRC00',
          location: 'TYO',
          peer: '198.51.100.3',
          asnOrigin: 'AS141968',
          asPath: ['174', '2497', '199524', '141968'],
          communities: [],
          largeCommunities: [],
          origin: 'IGP',
          nextHop: '198.51.100.3',
          prefix: '103.0.0.0/24',
          lastUpdated: null,
        },
      ],
      {},
      { stopAtTier1: false, hideDeadEndPeers: false, maxNodes: 2 },
    )
    assert.equal(pruned.nodes.some(n => n.id === 'AS174'), false)
    assert.deepEqual(pruned.nodes.map(n => n.id), ['AS141968'])
    assert.equal(pruned.paths.length, 0)
  })

  it('aggregates observed end-to-end paths with weights, collectors, prefixes, and focusAsn', () => {
    const routes: BgpLookingGlassRoute[] = [
      {
        rrc: 'RRC00',
        location: 'AMS',
        peer: '198.51.100.1',
        asnOrigin: 'AS153871',
        asPath: ['7018', '174', '141968', '153871'],
        communities: [],
        largeCommunities: [],
        origin: 'IGP',
        nextHop: null,
        prefix: '103.10.1.0/24',
        lastUpdated: null,
        weight: 5,
      },
      {
        rrc: 'RRC01',
        location: 'LON',
        peer: '198.51.100.2',
        asnOrigin: 'AS153871',
        asPath: ['7018', '174', '141968', '153871'],
        communities: [],
        largeCommunities: [],
        origin: 'IGP',
        nextHop: null,
        prefix: '103.10.2.0/24',
        lastUpdated: null,
        weight: 3,
      },
      {
        rrc: 'RRC03',
        location: 'AMS',
        peer: '198.51.100.3',
        asnOrigin: 'AS141968',
        asPath: ['3356', '199524', '141968'],
        communities: [],
        largeCommunities: [],
        origin: 'IGP',
        nextHop: null,
        prefix: '103.10.0.0/24',
        lastUpdated: null,
        weight: 12,
      },
    ]

    const graph = buildPrefixGraph('AS141968', routes, {}, { focusAsn: 'AS141968' })
    const focusNode = graph.nodes.find(n => n.id === 'AS141968')
    assert.equal(focusNode?.isFocus, true)
    assert.equal(graph.paths.length, 2)
    assert.deepEqual(graph.paths[0]?.nodes, ['AS141968', 'AS199524', 'AS3356'])
    assert.equal(graph.paths[0]?.count, 12)
    assert.deepEqual(graph.paths[1]?.nodes, ['AS153871', 'AS141968', 'AS174', 'AS7018'])
    assert.equal(graph.paths[1]?.count, 8)
    assert.deepEqual(graph.paths[1]?.collectors, ['RRC00', 'RRC01'])
    assert.deepEqual(graph.paths[1]?.prefixes, ['103.10.1.0/24', '103.10.2.0/24'])
  })
})
