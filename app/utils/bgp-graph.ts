import type { BgpAsnResult, BgpLookingGlassRoute } from '../../shared/utils/bgp.ts'

export type BgpGraphNodeKind = 'origin' | 'transit' | 'tier1' | 'ix'

export interface BgpGraphNode {
  id: string
  asn: string
  asnNumber: number | null
  label: string
  fullName: string
  kind: BgpGraphNodeKind
  x: number
  y: number
  width: number
  height: number
  column: number
  clickable: boolean
  pathCount: number
  isFocus?: boolean
}

export interface BgpObservedPath {
  id: string
  nodes: string[]
  edgeIds: string[]
  count: number
  collectors: string[]
  prefixes: string[]
}

export interface BgpGraphEdge {
  id: string
  from: string
  to: string
  weight: number
  d: string
  midX: number
  midY: number
  strokeWidth: number
  isTier1Edge: boolean
  isIxEdge: boolean
}

export interface BgpGraphCluster {
  id: 'origins' | 'tier1' | 'ix'
  title: string
  x: number
  y: number
  width: number
  height: number
}

export interface BgpGraphOptions {
  collapseIxRs?: boolean
  stopAtTier1?: boolean
  hideDeadEndPeers?: boolean
  minEdgeWeight?: number
  maxNodes?: number
  scaleEdgesByWeight?: boolean
  focusAsn?: string
}

export interface BgpGraphLayout {
  title: string
  nodes: BgpGraphNode[]
  edges: BgpGraphEdge[]
  clusters: BgpGraphCluster[]
  paths: BgpObservedPath[]
  width: number
  height: number
  totalUniqueAsns: number
  totalEdges: number
  truncatedNodes: number
}

export const TIER1_ASNS: Record<number, string> = {
  174: 'Cogent',
  701: 'Verizon',
  1299: 'Arelion',
  2914: 'NTT',
  3257: 'GTT',
  3320: 'DTAG',
  3356: 'Lumen',
  3491: 'PCCW',
  5511: 'Orange',
  6453: 'TATA',
  6461: 'Zayo',
  6762: 'Sparkle',
  6830: 'Liberty',
  7018: 'AT&T',
  12956: 'Telxius',
}

// Verified PeeringDB public IXP route server ASNs.
export const IX_RS_ASNS: Record<number, string> = {
  4635: 'HKIX',
  6695: 'DE-CIX',
  6777: 'AMS-IX',
  7717: 'OpenIXP',
  8714: 'LINX',
  8715: 'LINX',
  24115: 'Equinix IX',
  55518: 'SGIX',
}

const NODE_W = 118
const NODE_H = 38
const IX_NODE_W = 140
const COL_GAP = 54
const ROW_GAP = 14
const CLUSTER_PAD_X = 12
const CLUSTER_PAD_TOP = 26
const CLUSTER_PAD_BOTTOM = 12
const CANVAS_PAD_X = 28
const CANVAS_PAD_TOP = 46
const CANVAS_PAD_BOTTOM = 28

const LEGAL_SUFFIX_RE = /\b(incorporated|inc|llc|ltd|limited|corp|corporation|pty|pte|co|gmbh|ag|nv|bv|sa|plc|sarl|s\.r\.l\.?|tbk|pt|cv|communications|telecom|telecommunications|networks|network|holdings|group|international|global|parent|enterprise|technologies|solutions|services|systems)\b\.?,?/gi

export function shortenOrgLabel(rawName: string | null | undefined, asnNumber: number | null): string {
  if (asnNumber !== null) {
    if (TIER1_ASNS[asnNumber]) return TIER1_ASNS[asnNumber]!
    if (IX_RS_ASNS[asnNumber]) return IX_RS_ASNS[asnNumber]!
  }
  if (!rawName || !rawName.trim()) return ''
  const cleaned = rawName
    .replace(LEGAL_SUFFIX_RE, ' ')
    .replace(/\s+/g, ' ')
    .replace(/^[,\s.-]+|[,\s.-]+$/g, '')
    .trim()
  const base = cleaned || rawName.trim()
  return base.length > 16 ? `${base.slice(0, 15).trimEnd()}…` : base
}

function getNodeKind(asnNumber: number | null, originSet: Set<string>, id: string): BgpGraphNodeKind {
  if (id === 'IX_RS') return 'ix'
  if (originSet.has(id)) return 'origin'
  if (asnNumber !== null && TIER1_ASNS[asnNumber]) return 'tier1'
  if (asnNumber !== null && IX_RS_ASNS[asnNumber]) return 'ix'
  return 'transit'
}

interface RawGraphInput {
  title: string
  nodeIds: Set<string>
  originIds: Set<string>
  nodeCounts: Map<string, number>
  edgeCounts: Map<string, number>
  rawPaths: BgpObservedPath[]
  nameLookup: Record<string, string>
  options: Required<Omit<BgpGraphOptions, 'focusAsn'>> & { focusAsn?: string }
}

function computeLayout(input: RawGraphInput): BgpGraphLayout {
  const { title, originIds, nameLookup, options } = input

  // Filter edges by minimum weight.
  const filteredEdges: Array<{ from: string; to: string; weight: number }> = []
  const edgeParticipants = new Set<string>()
  input.edgeCounts.forEach((weight, key) => {
    if (weight < options.minEdgeWeight) return
    const [from, to] = key.split('->')
    if (!from || !to || from === to) return
    filteredEdges.push({ from, to, weight })
    edgeParticipants.add(from)
    edgeParticipants.add(to)
  })

  // Keep origins even when isolated.
  originIds.forEach(id => edgeParticipants.add(id))

  const allUniqueAsns = new Set<string>()
  edgeParticipants.forEach((id) => {
    if (id !== 'IX_RS') allUniqueAsns.add(id)
  })

  // Prune to maxNodes while prioritizing origins, Tier 1s, IX RS, and highest path counts.
  const priorityScore = (id: string): number => {
    if (originIds.has(id)) return 1_000_000
    if (id === 'IX_RS') return 900_000
    const num = id.startsWith('AS') ? Number(id.slice(2)) : null
    if (num !== null && TIER1_ASNS[num]) return 500_000 + (input.nodeCounts.get(id) ?? 0)
    if (num !== null && IX_RS_ASNS[num]) return 400_000 + (input.nodeCounts.get(id) ?? 0)
    return input.nodeCounts.get(id) ?? 0
  }

  const ranked = Array.from(edgeParticipants).sort((a, b) => priorityScore(b) - priorityScore(a) || a.localeCompare(b))
  const keptIds = new Set(ranked.slice(0, Math.max(options.maxNodes, originIds.size)))
  const truncatedNodes = Math.max(0, ranked.length - keptIds.size)

  let activeEdges = filteredEdges.filter(e => keptIds.has(e.from) && keptIds.has(e.to))

  // Build adjacency and prune non-origin nodes unreachable from origins so no
  // disconnected collector peers float orphaned in column 1 after maxNodes pruning.
  const buildAdj = (edges: typeof activeEdges) => {
    const out = new Map<string, string[]>()
    const inc = new Map<string, string[]>()
    for (const edge of edges) {
      const oList = out.get(edge.from) || []
      oList.push(edge.to)
      out.set(edge.from, oList)
      const iList = inc.get(edge.to) || []
      iList.push(edge.from)
      inc.set(edge.to, iList)
    }
    return { out, inc }
  }

  const initialAdj = buildAdj(activeEdges)
  const reachable = new Set<string>()
  const reachQueue: string[] = []
  originIds.forEach((id) => {
    if (keptIds.has(id)) {
      reachable.add(id)
      reachQueue.push(id)
    }
  })
  while (reachQueue.length) {
    const cur = reachQueue.shift()!
    for (const nxt of initialAdj.out.get(cur) || []) {
      if (!reachable.has(nxt)) {
        reachable.add(nxt)
        reachQueue.push(nxt)
      }
    }
  }
  keptIds.forEach((id) => {
    if (!reachable.has(id)) keptIds.delete(id)
  })
  activeEdges = activeEdges.filter(e => keptIds.has(e.from) && keptIds.has(e.to))

  const { out: outgoing, inc: incoming } = buildAdj(activeEdges)

  const kindOf = (id: string): BgpGraphNodeKind => {
    const num = id.startsWith('AS') ? Number(id.slice(2)) : null
    return getNodeKind(num !== null && Number.isFinite(num) ? num : null, originIds, id)
  }

  // Classify columns:
  // col 0: origins
  // middle cols (1..maxTransitCol): non-tier1, non-ix transit nodes via BFS from origins
  // next 1 or 2 cols: Tier 1 ISPs (split into inner Tier 1 feeding other Tier 1s vs terminal Tier 1s)
  // IX RS placed in the terminal right column below Tier 1s.
  const distance = new Map<string, number>()
  const queue: string[] = []
  originIds.forEach((id) => {
    if (keptIds.has(id)) {
      distance.set(id, 0)
      queue.push(id)
    }
  })

  while (queue.length) {
    const cur = queue.shift()!
    const curDist = distance.get(cur)!
    for (const nxt of outgoing.get(cur) || []) {
      if (kindOf(nxt) === 'tier1' || kindOf(nxt) === 'ix') continue
      if (!distance.has(nxt)) {
        distance.set(nxt, Math.min(3, curDist + 1))
        queue.push(nxt)
      }
    }
  }

  const columnMap = new Map<number, string[]>()
  const addToCol = (col: number, id: string) => {
    const list = columnMap.get(col) || []
    list.push(id)
    columnMap.set(col, list)
  }

  const transitIds: string[] = []
  const tier1Ids: string[] = []
  const ixIds: string[] = []
  keptIds.forEach((id) => {
    const k = kindOf(id)
    if (k === 'origin') addToCol(0, id)
    else if (k === 'tier1') tier1Ids.push(id)
    else if (k === 'ix') ixIds.push(id)
    else transitIds.push(id)
  })

  let maxTransitCol = 0
  for (const id of transitIds) {
    const col = distance.get(id) ?? 1
    if (col > maxTransitCol) maxTransitCol = col
    addToCol(col, id)
  }

  // Split Tier 1 into inner (feeds another Tier 1) and outer (terminal) sub-columns like bgp.tools.
  const tier1Set = new Set(tier1Ids)
  const tier1Inner: string[] = []
  const tier1Outer: string[] = []
  for (const id of tier1Ids) {
    const feedsTier1 = (outgoing.get(id) || []).some(t => tier1Set.has(t))
    if (feedsTier1) tier1Inner.push(id)
    else tier1Outer.push(id)
  }

  const tier1StartCol = maxTransitCol + 1
  if (tier1Inner.length && tier1Outer.length) {
    tier1Inner.forEach(id => addToCol(tier1StartCol, id))
    tier1Outer.forEach(id => addToCol(tier1StartCol + 1, id))
  } else {
    tier1Ids.forEach(id => addToCol(tier1StartCol, id))
  }

  const tier1Cols = tier1Inner.length && tier1Outer.length ? [tier1StartCol, tier1StartCol + 1] : (tier1Ids.length ? [tier1StartCol] : [])
  const rightMostCol = tier1Cols.length ? tier1Cols[tier1Cols.length - 1]! : tier1StartCol

  // Barycenter sort for non-IX columns to reduce edge crossings.
  const nodeOrderIndex = new Map<string, number>()
  const sortedColKeys = Array.from(columnMap.keys()).sort((a, b) => a - b)

  const refreshOrder = () => {
    for (const col of sortedColKeys) {
      const list = columnMap.get(col) || []
      list.forEach((id, idx) => nodeOrderIndex.set(id, idx))
    }
  }

  // Initial deterministic sort by descending path count then ASN.
  for (const col of sortedColKeys) {
    const list = columnMap.get(col) || []
    list.sort((a, b) => (input.nodeCounts.get(b) ?? 0) - (input.nodeCounts.get(a) ?? 0) || a.localeCompare(b))
    columnMap.set(col, list)
  }
  refreshOrder()

  for (let pass = 0; pass < 3; pass++) {
    for (const col of sortedColKeys) {
      if (col === 0) continue
      const list = columnMap.get(col) || []
      list.sort((a, b) => {
        const avgPred = (id: string) => {
          const preds = (incoming.get(id) || []).filter(p => nodeOrderIndex.has(p))
          if (!preds.length) return nodeOrderIndex.get(id) ?? 0
          return preds.reduce((sum, p) => sum + (nodeOrderIndex.get(p) ?? 0), 0) / preds.length
        }
        return avgPred(a) - avgPred(b) || a.localeCompare(b)
      })
      columnMap.set(col, list)
    }
    refreshOrder()
  }

  // Compute node positions.
  const colWidths = new Map<number, number>()
  for (const col of sortedColKeys) {
    colWidths.set(col, NODE_W)
  }
  if (ixIds.length) {
    const ixWidth = ixIds.includes('IX_RS') ? IX_NODE_W : NODE_W
    colWidths.set(rightMostCol, Math.max(colWidths.get(rightMostCol) ?? NODE_W, ixWidth))
  }

  const colX = new Map<number, number>()
  let cursorX = CANVAS_PAD_X + CLUSTER_PAD_X
  const allCols = Array.from(new Set([...sortedColKeys, ...(ixIds.length ? [rightMostCol] : [])])).sort((a, b) => a - b)
  for (const col of allCols) {
    colX.set(col, cursorX)
    cursorX += (colWidths.get(col) ?? NODE_W) + COL_GAP
  }

  // Calculate maximum height across non-IX columns to center shorter columns vertically.
  const colHeight = (count: number) => count > 0 ? count * NODE_H + (count - 1) * ROW_GAP : 0
  let maxMainHeight = 0
  for (const col of sortedColKeys) {
    maxMainHeight = Math.max(maxMainHeight, colHeight((columnMap.get(col) || []).length))
  }

  const nodesMap = new Map<string, BgpGraphNode>()
  const makeNode = (id: string, x: number, y: number, col: number, width: number): BgpGraphNode => {
    const isCollapsedIx = id === 'IX_RS'
    const num = !isCollapsedIx && id.startsWith('AS') ? Number(id.slice(2)) : null
    const asnNumber = num !== null && Number.isFinite(num) ? num : null
    const kind = kindOf(id)
    const fullName = isCollapsedIx
      ? 'Internet Exchange Route Servers'
      : (nameLookup[id] || (asnNumber !== null ? (TIER1_ASNS[asnNumber] || IX_RS_ASNS[asnNumber] || '') : ''))
    const label = isCollapsedIx ? 'IX Route Servers' : shortenOrgLabel(fullName, asnNumber)
    return {
      id,
      asn: isCollapsedIx ? 'IX RS' : id,
      asnNumber,
      label,
      fullName: fullName || id,
      kind,
      x,
      y,
      width,
      height: NODE_H,
      column: col,
      clickable: !isCollapsedIx && asnNumber !== null,
      pathCount: input.nodeCounts.get(id) ?? 0,
      isFocus: Boolean(options.focusAsn && id === options.focusAsn),
    }
  }

  const contentTop = CANVAS_PAD_TOP + CLUSTER_PAD_TOP
  for (const col of sortedColKeys) {
    const list = columnMap.get(col) || []
    const h = colHeight(list.length)
    const startY = contentTop + Math.max(0, (maxMainHeight - h) / 2)
    const x = colX.get(col) ?? CANVAS_PAD_X
    const w = colWidths.get(col) ?? NODE_W
    list.forEach((id, idx) => {
      const y = startY + idx * (NODE_H + ROW_GAP)
      nodesMap.set(id, makeNode(id, x, y, col, w))
    })
  }

  // Build Tier 1 and Origins clusters before positioning IX below Tier 1.
  const clusters: BgpGraphCluster[] = []
  const buildClusterBox = (id: BgpGraphCluster['id'], title: string, ids: string[]): BgpGraphCluster | null => {
    const boxes = ids.map(nId => nodesMap.get(nId)).filter((b): b is BgpGraphNode => Boolean(b))
    if (!boxes.length) return null
    const minX = Math.min(...boxes.map(b => b.x))
    const minY = Math.min(...boxes.map(b => b.y))
    const maxX = Math.max(...boxes.map(b => b.x + b.width))
    const maxY = Math.max(...boxes.map(b => b.y + b.height))
    return {
      id,
      title,
      x: minX - CLUSTER_PAD_X,
      y: minY - CLUSTER_PAD_TOP,
      width: maxX - minX + CLUSTER_PAD_X * 2,
      height: maxY - minY + CLUSTER_PAD_TOP + CLUSTER_PAD_BOTTOM,
    }
  }

  const originsCluster = buildClusterBox('origins', 'Origins', Array.from(originIds))
  if (originsCluster) clusters.push(originsCluster)

  const tier1Cluster = buildClusterBox('tier1', 'Tier 1 ISPs', tier1Ids)
  if (tier1Cluster) clusters.push(tier1Cluster)

  // Place IX Route Servers cluster cleanly below Tier 1 (matching bgp.tools layout!).
  let ixBottomY = contentTop + maxMainHeight
  if (ixIds.length) {
    const ixBaseY = tier1Cluster
      ? tier1Cluster.y + tier1Cluster.height + CLUSTER_PAD_TOP + 18
      : contentTop + maxMainHeight + CLUSTER_PAD_TOP + 14
    const ixX = colX.get(rightMostCol) ?? CANVAS_PAD_X
    const ixW = ixIds.includes('IX_RS') ? IX_NODE_W : (colWidths.get(rightMostCol) ?? NODE_W)
    ixIds.sort()
    ixIds.forEach((id, idx) => {
      const y = ixBaseY + idx * (NODE_H + ROW_GAP)
      nodesMap.set(id, makeNode(id, ixX, y, rightMostCol, ixW))
      ixBottomY = Math.max(ixBottomY, y + NODE_H)
    })
    const ixCluster = buildClusterBox('ix', 'Internet Exchanges', ixIds)
    if (ixCluster) {
      clusters.push(ixCluster)
      ixBottomY = Math.max(ixBottomY, ixCluster.y + ixCluster.height)
    }
  }

  // Compute SVG dimensions including all cluster padding.
  const allNodes = Array.from(nodesMap.values())
  const maxRight = Math.max(
    ...allNodes.map(n => n.x + n.width),
    ...clusters.map(c => c.x + c.width),
    360,
  )
  const maxBottom = Math.max(
    ...allNodes.map(n => n.y + n.height),
    ...clusters.map(c => c.y + c.height),
    ixBottomY,
    180,
  )

  const maxWeight = Math.max(1, ...activeEdges.map(e => e.weight))
  const edges: BgpGraphEdge[] = activeEdges
    .map((e) => {
      const src = nodesMap.get(e.from)
      const dst = nodesMap.get(e.to)
      if (!src || !dst) return null

      // Connect right edge -> left edge for forward flow; same-column or backward gets gentle curve.
      const x1 = src.x + src.width
      const y1 = src.y + src.height / 2
      const x2 = dst.x
      const y2 = dst.y + dst.height / 2
      const dx = Math.max(28, Math.abs(x2 - x1) * 0.5)
      const d = x2 >= x1
        ? `M ${x1} ${y1} C ${x1 + dx} ${y1}, ${x2 - dx} ${y2}, ${x2} ${y2}`
        : `M ${src.x + src.width / 2} ${src.y + src.height} C ${src.x + src.width / 2} ${src.y + src.height + 28}, ${dst.x + dst.width / 2} ${dst.y + dst.height + 28}, ${dst.x + dst.width / 2} ${dst.y + dst.height}`

      const strokeWidth = options.scaleEdgesByWeight
        ? Number((0.9 + (e.weight / maxWeight) * 1.6).toFixed(2))
        : 1.15

      return {
        id: `${e.from}->${e.to}`,
        from: e.from,
        to: e.to,
        weight: e.weight,
        d,
        midX: (x1 + x2) / 2,
        midY: (y1 + y2) / 2,
        strokeWidth,
        isTier1Edge: dst.kind === 'tier1' || src.kind === 'tier1',
        isIxEdge: dst.kind === 'ix' || src.kind === 'ix',
      }
    })
    .filter((e): e is BgpGraphEdge => Boolean(e))

  const activeEdgeIds = new Set(edges.map(e => e.id))
  const paths = input.rawPaths
    .filter(p => p.nodes.every(n => nodesMap.has(n)) && p.edgeIds.every(eid => activeEdgeIds.has(eid)))
    .sort((a, b) => b.count - a.count)

  return {
    title,
    nodes: allNodes,
    edges,
    clusters,
    paths,
    width: Math.ceil(maxRight + CANVAS_PAD_X),
    height: Math.ceil(maxBottom + CANVAS_PAD_BOTTOM),
    totalUniqueAsns: allUniqueAsns.size,
    totalEdges: filteredEdges.length,
    truncatedNodes,
  }
}

export function buildPrefixGraph(
  resource: string,
  routes: BgpLookingGlassRoute[],
  asnNames: Record<string, string> = {},
  userOptions: BgpGraphOptions = {},
): BgpGraphLayout {
  const options: RawGraphInput['options'] = {
    collapseIxRs: userOptions.collapseIxRs ?? true,
    stopAtTier1: userOptions.stopAtTier1 ?? true,
    hideDeadEndPeers: userOptions.hideDeadEndPeers ?? true,
    minEdgeWeight: userOptions.minEdgeWeight ?? 1,
    maxNodes: userOptions.maxNodes ?? 35,
    scaleEdgesByWeight: userOptions.scaleEdgesByWeight ?? true,
    focusAsn: userOptions.focusAsn,
  }

  const nodeIds = new Set<string>()
  const originIds = new Set<string>()
  const nodeCounts = new Map<string, number>()
  const edgeCounts = new Map<string, number>()
  const pathAgg = new Map<string, { nodes: string[]; edgeIds: string[]; count: number; collectors: Set<string>; prefixes: Set<string> }>()

  const isTier1Id = (id: string) => {
    if (!id.startsWith('AS')) return false
    return Boolean(TIER1_ASNS[Number(id.slice(2))])
  }
  const isIxId = (id: string) => {
    if (id === 'IX_RS') return true
    if (!id.startsWith('AS')) return false
    return Boolean(IX_RS_ASNS[Number(id.slice(2))])
  }

  // First normalize & reverse all paths: Origin -> ... -> Upstream -> Tier 1 / IX.
  const normalizedPaths: Array<{ path: string[]; reachesCore: boolean; weight: number; rrc: string; prefix: string }> = []
  let anyReachesCore = false

  for (const route of routes) {
    const deduped: string[] = []
    for (const token of route.asPath) {
      if (!/^\d+$/.test(token)) continue
      const num = Number(token)
      const id = options.collapseIxRs && IX_RS_ASNS[num] ? 'IX_RS' : `AS${num}`
      if (deduped[deduped.length - 1] !== id) {
        deduped.push(id)
      }
    }
    if (!deduped.length) continue

    const reversed = deduped.reverse()
    let trimmed = reversed
    let reachesCore = reversed.some(id => isTier1Id(id) || isIxId(id))

    if (options.stopAtTier1) {
      // Stop right after entering Tier 1 (allowing at most 1 Tier-1 -> Tier-1 hop) or IX RS,
      // matching bgp.tools so distant eyeballs behind Tier 1s do not clutter the graph.
      const cut: string[] = []
      let tier1Hops = 0
      for (const id of reversed) {
        cut.push(id)
        if (isIxId(id)) break
        if (isTier1Id(id)) {
          tier1Hops++
          if (tier1Hops >= 2) break
        } else if (tier1Hops >= 1) {
          // Left a Tier 1 into a non-Tier-1 collector peer; drop that trailing peer.
          cut.pop()
          break
        }
      }
      trimmed = cut
      reachesCore = trimmed.some(id => isTier1Id(id) || isIxId(id))
    }

    if (reachesCore) anyReachesCore = true
    if (trimmed.length) {
      normalizedPaths.push({
        path: trimmed,
        reachesCore,
        weight: route.weight ?? 1,
        rrc: route.rrc,
        prefix: route.prefix,
      })
    }
  }

  for (const entry of normalizedPaths) {
    // Only filter out non-core leaf peers when at least one path reaches Tier 1 / IX RS.
    if (options.hideDeadEndPeers && anyReachesCore && !entry.reachesCore) continue
    const path = entry.path
    const w = entry.weight
    originIds.add(path[0]!)
    const edgeIds: string[] = []
    for (const id of path) {
      nodeIds.add(id)
      nodeCounts.set(id, (nodeCounts.get(id) ?? 0) + w)
    }
    for (let i = 0; i < path.length - 1; i++) {
      const from = path[i]!
      const to = path[i + 1]!
      if (from === to) continue
      const key = `${from}->${to}`
      edgeIds.push(key)
      edgeCounts.set(key, (edgeCounts.get(key) ?? 0) + w)
    }

    const pathKey = path.join('->')
    const existing = pathAgg.get(pathKey)
    if (existing) {
      existing.count += w
      if (entry.rrc) existing.collectors.add(entry.rrc)
      if (entry.prefix) existing.prefixes.add(entry.prefix)
    } else {
      pathAgg.set(pathKey, {
        nodes: path,
        edgeIds,
        count: w,
        collectors: new Set(entry.rrc ? [entry.rrc] : []),
        prefixes: new Set(entry.prefix ? [entry.prefix] : []),
      })
    }
  }

  const rawPaths: BgpObservedPath[] = Array.from(pathAgg.entries()).map(([id, agg]) => ({
    id,
    nodes: agg.nodes,
    edgeIds: agg.edgeIds,
    count: agg.count,
    collectors: Array.from(agg.collectors).sort(),
    prefixes: Array.from(agg.prefixes).slice(0, 4),
  }))

  return computeLayout({
    title: `Realtime Data (${resource})`,
    nodeIds,
    originIds,
    nodeCounts,
    edgeCounts,
    rawPaths,
    nameLookup: asnNames,
    options,
  })
}

export function buildAsnGraph(
  data: BgpAsnResult,
  userOptions: BgpGraphOptions = {},
): BgpGraphLayout {
  const options: RawGraphInput['options'] = {
    collapseIxRs: userOptions.collapseIxRs ?? true,
    stopAtTier1: userOptions.stopAtTier1 ?? false,
    hideDeadEndPeers: userOptions.hideDeadEndPeers ?? false,
    minEdgeWeight: userOptions.minEdgeWeight ?? 1,
    maxNodes: userOptions.maxNodes ?? 35,
    scaleEdgesByWeight: userOptions.scaleEdgesByWeight ?? true,
    focusAsn: data.asn,
  }

  const nodeIds = new Set<string>([data.asn])
  const originIds = new Set<string>([data.asn])
  const nodeCounts = new Map<string, number>([[data.asn, 1_000]])
  const edgeCounts = new Map<string, number>()
  const rawPaths: BgpObservedPath[] = []
  const nameLookup: Record<string, string> = {}
  if (data.holder) nameLookup[data.asn] = data.holder

  const registerNeighbour = (n: { asn: string; holder: string | null; power: number }, direction: 'left' | 'right') => {
    const num = Number(n.asn.replace(/^AS/i, ''))
    const id = options.collapseIxRs && IX_RS_ASNS[num] ? 'IX_RS' : n.asn
    const w = Math.max(1, n.power)
    nodeIds.add(id)
    nodeCounts.set(id, (nodeCounts.get(id) ?? 0) + w)
    if (n.holder && id !== 'IX_RS') nameLookup[id] = n.holder
    const from = direction === 'left' ? data.asn : id
    const to = direction === 'left' ? id : data.asn
    const key = `${from}->${to}`
    edgeCounts.set(key, (edgeCounts.get(key) ?? 0) + w)
    rawPaths.push({
      id: key,
      nodes: [from, to],
      edgeIds: [key],
      count: w,
      collectors: [],
      prefixes: [],
    })
  }

  // Deduplicate ASNs appearing in both left/uncertain and right by higher power
  // so no backward edge curves through the Origins column.
  const bestDirection = new Map<string, { direction: 'left' | 'right'; power: number }>()
  const consider = (asn: string, direction: 'left' | 'right', power: number) => {
    const cur = bestDirection.get(asn)
    if (!cur || power > cur.power) {
      bestDirection.set(asn, { direction, power })
    }
  }
  const leftList = data.neighbours.left.slice(0, 18)
  const uncertainList = data.neighbours.uncertain.slice(0, 6)
  const rightList = data.neighbours.right.slice(0, 10)
  for (const n of leftList) consider(n.asn, 'left', n.power)
  for (const n of uncertainList) consider(n.asn, 'left', n.power)
  for (const n of rightList) consider(n.asn, 'right', n.power)

  // Upstreams (left in RIPEstat) and uncertain peers flow right from the queried ASN toward Tier 1.
  for (const n of leftList) {
    if (bestDirection.get(n.asn)?.direction === 'left') registerNeighbour(n, 'left')
  }
  for (const n of uncertainList) {
    if (bestDirection.get(n.asn)?.direction === 'left') registerNeighbour(n, 'left')
  }
  // Downstreams (right in RIPEstat) originate toward the queried ASN.
  for (const n of rightList) {
    if (bestDirection.get(n.asn)?.direction !== 'right') continue
    const num = Number(n.asn.replace(/^AS/i, ''))
    if (!options.collapseIxRs || !IX_RS_ASNS[num]) {
      originIds.add(n.asn)
    }
    registerNeighbour(n, 'right')
  }
  // If non-IX downstream nodes exist, keep them as green Origins and let the queried ASN sit in transit.
  if (originIds.size > 1) {
    originIds.delete(data.asn)
  }

  return computeLayout({
    title: `Realtime Connectivity (${data.asn})`,
    nodeIds,
    originIds,
    nodeCounts,
    edgeCounts,
    rawPaths,
    nameLookup,
    options,
  })
}
