export interface BgpRpkiRoa {
  origin: string
  prefix: string
  maxLength: number | null
  validity: string
}

export interface BgpRpkiEntry {
  asn: string
  prefix: string
  status: string
  roas: BgpRpkiRoa[]
}

export interface BgpNeighbour {
  asn: string
  holder: string | null
  type: 'left' | 'right' | 'uncertain'
  power: number
  v4Peers: number
  v6Peers: number
}

export interface BgpPeeringIxp {
  id: number
  name: string
  ip4: string | null
  ip6: string | null
  speedMbps: number
  isRsPeer: boolean
  operational: boolean
}

export interface BgpPeeringFacility {
  id: number
  name: string
  city: string | null
  country: string | null
}

export interface BgpPeeringDbInfo {
  name: string | null
  aka: string | null
  website: string | null
  lookingGlass: string | null
  routeServer: string | null
  irrAsSet: string | null
  infoType: string | null
  infoTraffic: string | null
  infoRatio: string | null
  infoScope: string | null
  infoPrefixes4: number | null
  infoPrefixes6: number | null
  policyGeneral: string | null
  policyUrl: string | null
  policyContracts: string | null
  totalIxpCount: number
  totalIxpSpeedMbps: number
  totalFacilityCount: number
  ixps: BgpPeeringIxp[]
  facilities: BgpPeeringFacility[]
  peeringDbUrl: string
}

export interface BgpVisibility {
  v4Seeing: number
  v4Total: number
  v6Seeing: number
  v6Total: number
}

export interface BgpRelatedPrefix {
  prefix: string
  originAsn: string | null
  originHolder: string | null
  relationship: string
}

export interface BgpPrefixResult {
  kind: 'ip' | 'prefix'
  query: string
  prefix: string | null
  announced: boolean
  isLessSpecific: boolean
  isMoas: boolean
  origins: Array<{ asn: string; holder: string | null }>
  rpki: BgpRpkiEntry[]
  visibility: BgpVisibility | null
  relatedPrefixes: BgpRelatedPrefix[]
  abuseContacts: string[]
  authoritativeRir: string | null
}

export interface BgpAsnResult {
  kind: 'asn'
  query: string
  asn: string
  asnNumber: number
  holder: string | null
  announced: boolean
  rirBlock: {
    resource: string
    name: string | null
    desc: string | null
  } | null
  totalPrefixes: number
  ipv4Count: number
  ipv6Count: number
  prefixesLoaded: boolean
  prefixesSource: 'announced-prefixes' | 'ris-prefixes' | null
  prefixes: Array<{ prefix: string; family: 'IPv4' | 'IPv6' }>
  truncated: boolean
  neighboursLoaded: boolean
  neighbourCounts: {
    left: number
    right: number
    uncertain: number
    unique: number
  } | null
  neighbours: {
    left: BgpNeighbour[]
    right: BgpNeighbour[]
    uncertain: BgpNeighbour[]
  }
  abuseContacts: string[]
  authoritativeRir: string | null
  warnings: string[]
  peeringDb: BgpPeeringDbInfo | null
}

export type BgpLookupResult = BgpPrefixResult | BgpAsnResult

export interface BgpLookingGlassRoute {
  rrc: string
  location: string
  peer: string
  asnOrigin: string | null
  asPath: string[]
  communities: string[]
  largeCommunities: string[]
  origin: string | null
  nextHop: string | null
  prefix: string
  lastUpdated: string | null
  weight?: number
}

export interface BgpLookingGlassResult {
  kind: 'lg'
  source?: 'looking-glass' | 'bgp-state'
  resource: string
  rrcCount: number
  peerCount: number
  uniquePathCount?: number
  routes: BgpLookingGlassRoute[]
  asnNames: Record<string, string>
  truncated: boolean
}

export interface BgpWhoisField {
  key: string
  value: string
}

export interface BgpWhoisResult {
  kind: 'whois'
  resource: string
  authorities: string[]
  records: BgpWhoisField[][]
  irrRecords: BgpWhoisField[][]
}

export interface BgpConsistencyPrefix {
  prefix: string
  inBgp: boolean
  inWhois: boolean
}

export interface BgpConsistencyResult {
  kind: 'consistency'
  resource: string
  authority: string | null
  inBothCount: number
  inBgpOnlyCount: number
  inWhoisOnlyCount: number
  prefixes: BgpConsistencyPrefix[]
  truncated: boolean
}

export type BgpViewResponse =
  | BgpLookupResult
  | BgpLookingGlassResult
  | BgpWhoisResult
  | BgpConsistencyResult
