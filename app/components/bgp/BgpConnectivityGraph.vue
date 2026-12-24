<template>
    <div class="space-y-3">
        <!-- Diagram Frame -->
        <div class="overflow-x-auto bg-surface border border-border rounded-lg p-3 sm:p-4">
            <div v-if="layout.nodes.length === 0" class="py-10 text-center text-sm text-muted">
                No graph edges match the current display options. Try lowering Minimum Paths.
            </div>
            <svg
                v-else
                ref="svgEl"
                :viewBox="`0 0 ${layout.width} ${layout.height}`"
                :style="{ maxWidth: `${Math.max(540, layout.width)}px` }"
                class="bgp-graph-svg mx-auto block w-full h-auto border-2 border-fg/85 rounded-xs select-none"
                role="img"
                :aria-label="layout.title">
                <defs>
                    <marker
                        :id="arrowId"
                        viewBox="0 0 10 10"
                        refX="8.5"
                        refY="5"
                        markerWidth="6.5"
                        markerHeight="6.5"
                        orient="auto-start-reverse">
                        <path d="M 0 1 L 10 5 L 0 9 z" class="bgp-arrow-head" />
                    </marker>
                    <marker
                        :id="arrowActiveId"
                        viewBox="0 0 10 10"
                        refX="8.5"
                        refY="5"
                        markerWidth="7"
                        markerHeight="7"
                        orient="auto-start-reverse">
                        <path d="M 0 1 L 10 5 L 0 9 z" class="bgp-arrow-head-active" />
                    </marker>
                </defs>

                <!-- Canvas background -->
                <rect x="0" y="0" :width="layout.width" :height="layout.height" class="bgp-canvas-bg" />

                <!-- Diagram Title -->
                <text
                    :x="layout.width / 2"
                    y="24"
                    text-anchor="middle"
                    class="bgp-title">
                    {{ layout.title }}
                </text>

                <!-- Cluster Shading (Origins / Tier 1 ISPs / Internet Exchanges) -->
                <g v-for="cluster in visibleClusters" :key="cluster.id">
                    <rect
                        :x="cluster.x"
                        :y="cluster.y"
                        :width="cluster.width"
                        :height="cluster.height"
                        :class="`bgp-cluster-${cluster.id}`" />
                    <text
                        :x="cluster.x + cluster.width / 2"
                        :y="cluster.y + 16"
                        text-anchor="middle"
                        class="bgp-cluster-label">
                        {{ cluster.title }}
                    </text>
                </g>

                <!-- Directed Edges -->
                <g>
                    <g v-for="edge in layout.edges" :key="edge.id">
                        <path
                            :d="edge.d"
                            fill="none"
                            :stroke-width="isEdgeHighlighted(edge) ? edge.strokeWidth + 0.8 : edge.strokeWidth"
                            :marker-end="`url(#${isEdgeHighlighted(edge) ? arrowActiveId : arrowId})`"
                            :class="[
                                'bgp-edge transition-opacity duration-150',
                                hasActiveHighlight && !isEdgeHighlighted(edge) ? 'opacity-12' : '',
                                isEdgeHighlighted(edge) ? 'bgp-edge-active' : '',
                            ]">
                            <title>{{ edge.from }} → {{ edge.to }} ({{ edge.weight }} path{{ edge.weight === 1 ? '' : 's' }})</title>
                        </path>
                        <text
                            v-if="showEdgeCounts"
                            :x="edge.midX"
                            :y="edge.midY - 3"
                            text-anchor="middle"
                            class="bgp-edge-label">
                            {{ edge.weight }}
                        </text>
                    </g>
                </g>

                <!-- ASN Nodes -->
                <g>
                    <g
                        v-for="node in layout.nodes"
                        :key="node.id"
                        :role="node.clickable ? 'button' : undefined"
                        :tabindex="node.clickable ? 0 : undefined"
                        :aria-label="node.clickable ? `${node.asn} ${node.fullName}` : node.label"
                        :class="[
                            'bgp-node transition-opacity duration-150',
                            node.clickable ? 'cursor-pointer focus:outline-none' : '',
                            hasActiveHighlight && !isNodeHighlighted(node.id) ? 'opacity-25' : '',
                        ]"
                        @mouseenter="hoveredId = node.id"
                        @mouseleave="hoveredId = null"
                        @focus="hoveredId = node.id"
                        @blur="hoveredId = null"
                        @click="node.clickable && $emit('select', node.asn)"
                        @keydown.enter.prevent="node.clickable && $emit('select', node.asn)"
                        @keydown.space.prevent="node.clickable && $emit('select', node.asn)">
                        <title>{{ node.asn }} · {{ node.fullName }} ({{ node.pathCount }} path{{ node.pathCount === 1 ? '' : 's' }})</title>
                        <rect
                            :x="node.x"
                            :y="node.y"
                            :width="node.width"
                            :height="node.height"
                            :class="[`bgp-node-box bgp-node-${node.kind}`, node.isFocus ? 'bgp-node-focus' : '']" />
                        <text
                            v-if="node.id === 'IX_RS'"
                            :x="node.x + node.width / 2"
                            :y="node.y + node.height / 2 + 4"
                            text-anchor="middle"
                            class="bgp-node-name">
                            {{ node.label }}
                        </text>
                        <template v-else>
                            <text
                                :x="node.x + 8"
                                :y="node.y + 15"
                                class="bgp-node-asn">
                                {{ node.asn }}
                            </text>
                            <text
                                :x="node.x + 8"
                                :y="node.y + 30"
                                class="bgp-node-name">
                                {{ node.label || 'Unknown' }}
                            </text>
                        </template>
                    </g>
                </g>
            </svg>
        </div>

        <!-- Graph Meta + Actions -->
        <div class="flex flex-wrap items-center justify-between gap-2 text-xs font-mono text-muted">
            <span>
                {{ layout.nodes.length }} nodes · {{ layout.edges.length }} edges
                <span v-if="layout.truncatedNodes > 0"> ({{ layout.truncatedNodes }} hidden by Max Nodes)</span>
                · Hover to trace paths, click any AS box to inspect.
            </span>
            <div v-if="layout.nodes.length" class="flex flex-wrap items-center gap-2">
                <button
                    type="button"
                    class="px-2.5 py-1 min-h-[44px] sm:min-h-0 rounded border border-border bg-bg/60 hover:bg-fg/5 text-fg cursor-pointer transition-colors"
                    @click="downloadSvg">
                    Download SVG
                </button>
                <button
                    type="button"
                    :disabled="exportingPng"
                    class="px-2.5 py-1 min-h-[44px] sm:min-h-0 rounded border border-border bg-inverse-bg text-inverse-fg hover:opacity-80 cursor-pointer transition-opacity disabled:opacity-50"
                    @click="downloadPng">
                    {{ exportingPng ? 'Exporting...' : 'Download PNG' }}
                </button>
            </div>
        </div>
        <p v-if="exportError" role="alert" class="text-xs text-red-700 dark:text-red-400">
            {{ exportError }}
        </p>

        <!-- Observed End-to-End Network Paths (click to isolate inside SVG) -->
        <div v-if="mode === 'prefix' && layout.paths.length" class="border border-border rounded-lg bg-bg/40 p-3.5 space-y-2.5">
            <div class="flex flex-wrap items-center justify-between gap-2">
                <p class="text-xs font-mono uppercase tracking-wider text-muted">
                    Observed Network Paths ({{ filteredPaths.length }}{{ pathFilter.trim() ? ` of ${layout.paths.length}` : '' }})
                </p>
                <div class="flex items-center gap-2">
                    <button
                        v-if="pinnedPathId"
                        type="button"
                        class="text-xs font-mono font-semibold text-fg underline underline-offset-2 cursor-pointer"
                        @click="pinnedPathId = null">
                        Clear selection
                    </button>
                    <label :for="pathFilterId" class="sr-only">Filter observed paths</label>
                    <input
                        :id="pathFilterId"
                        v-model="pathFilter"
                        type="text"
                        placeholder="Filter ASN / RRC..."
                        autocomplete="off"
                        class="w-36 sm:w-44 px-2.5 py-1 min-h-[36px] sm:min-h-0 rounded border border-border bg-surface text-fg placeholder:text-muted font-mono text-xs focus:outline-none focus:ring-2 focus:ring-inverse-bg">
                </div>
            </div>

            <div class="space-y-1.5 max-h-72 overflow-y-auto pr-0.5">
                <button
                    v-for="(path, pIdx) in visiblePaths"
                    :key="path.id"
                    type="button"
                    :aria-pressed="pinnedPathId === path.id"
                    :class="[
                        'w-full text-left px-3 py-2 rounded-md border text-xs font-mono transition-colors cursor-pointer space-y-1',
                        pinnedPathId === path.id
                            ? 'bg-sky-500/10 border-sky-500/60 text-fg'
                            : 'bg-surface border-border hover:bg-fg/5 text-secondary',
                    ]"
                    @mouseenter="hoveredPathId = path.id"
                    @mouseleave="hoveredPathId = null"
                    @focus="hoveredPathId = path.id"
                    @blur="hoveredPathId = null"
                    @click="pinnedPathId = pinnedPathId === path.id ? null : path.id">
                    <div class="flex flex-wrap items-center justify-between gap-2">
                        <span class="text-muted">
                            <strong class="text-fg">#{{ pIdx + 1 }}</strong> · {{ path.count }} sighting{{ path.count === 1 ? '' : 's' }}
                            <template v-if="path.collectors.length">
                                · {{ path.collectors.slice(0, 3).join(', ') }}<span v-if="path.collectors.length > 3">+{{ path.collectors.length - 3 }}</span>
                            </template>
                        </span>
                        <span v-if="focusAsn && path.prefixes.length" class="text-muted truncate max-w-[180px]">
                            {{ path.prefixes[0] }}
                        </span>
                    </div>
                    <div class="flex flex-wrap items-center gap-1 leading-snug">
                        <template v-for="(hop, hIdx) in path.nodes" :key="`${path.id}-${hIdx}`">
                            <span v-if="hIdx > 0" class="text-muted">→</span>
                            <span :class="hop === focusAsn || hIdx === 0 ? 'font-bold text-fg' : 'text-secondary'">
                                {{ hop }}
                            </span>
                        </template>
                    </div>
                </button>
            </div>

            <button
                v-if="filteredPaths.length > 10"
                type="button"
                class="text-xs font-mono text-fg underline underline-offset-2 hover:text-muted cursor-pointer"
                @click="showAllPaths = !showAllPaths">
                {{ showAllPaths ? 'Show top 10 paths' : `Show all ${filteredPaths.length} paths` }}
            </button>
        </div>

        <!-- Chart Display Options (matching bgp.tools) -->
        <details class="border border-border rounded-lg bg-bg/40">
            <summary class="px-3.5 py-2.5 text-xs font-semibold text-fg cursor-pointer select-none hover:bg-fg/5">
                Chart Display Options
            </summary>
            <div class="px-3.5 pb-3.5 pt-2 border-t border-border grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
                <label class="flex items-center gap-2 cursor-pointer text-fg">
                    <input v-model="showTier1Shading" type="checkbox" class="rounded border-border cursor-pointer">
                    <span>Show Tier 1 / cluster shading</span>
                </label>
                <label class="flex items-center gap-2 cursor-pointer text-fg">
                    <input v-model="collapseIxRs" type="checkbox" class="rounded border-border cursor-pointer">
                    <span>Collapse IX Route Servers</span>
                </label>
                <label v-if="mode === 'prefix'" class="flex items-center gap-2 cursor-pointer text-fg">
                    <input v-model="stopAtTier1" type="checkbox" class="rounded border-border cursor-pointer">
                    <span>Stop paths at Tier 1 / IX</span>
                </label>
                <label v-if="mode === 'prefix'" class="flex items-center gap-2 cursor-pointer text-fg">
                    <input v-model="hideDeadEndPeers" type="checkbox" class="rounded border-border cursor-pointer">
                    <span>Hide non-Tier 1 collector leaves</span>
                </label>
                <label class="flex items-center gap-2 cursor-pointer text-fg">
                    <input v-model="scaleEdgesByWeight" type="checkbox" class="rounded border-border cursor-pointer">
                    <span>Scale arrows by path count</span>
                </label>
                <label class="flex items-center gap-2 cursor-pointer text-fg">
                    <input v-model="showEdgeCounts" type="checkbox" class="rounded border-border cursor-pointer">
                    <span>Show path counts on edges</span>
                </label>
                <div class="flex items-center gap-2">
                    <label :for="minPathsId" class="text-muted shrink-0">Min paths:</label>
                    <select
                        :id="minPathsId"
                        v-model.number="minEdgeWeight"
                        class="px-2 py-1 rounded border border-border bg-surface text-fg font-mono text-xs cursor-pointer">
                        <option :value="1">1 (all)</option>
                        <option :value="2">2+</option>
                        <option :value="3">3+</option>
                        <option :value="5">5+</option>
                    </select>
                </div>
                <div class="flex items-center gap-2">
                    <label :for="highlightModeId" class="text-muted shrink-0">Hover:</label>
                    <select
                        :id="highlightModeId"
                        v-model="highlightMode"
                        class="px-2 py-1 rounded border border-border bg-surface text-fg font-mono text-xs cursor-pointer">
                        <option value="paths">Full observed paths</option>
                        <option value="edges">Direct edges only</option>
                    </select>
                </div>
                <div class="flex items-center gap-2">
                    <label :for="maxNodesId" class="text-muted shrink-0">Max nodes:</label>
                    <select
                        :id="maxNodesId"
                        v-model.number="maxNodes"
                        class="px-2 py-1 rounded border border-border bg-surface text-fg font-mono text-xs cursor-pointer">
                        <option :value="20">20</option>
                        <option :value="35">35</option>
                        <option :value="50">50</option>
                    </select>
                </div>
            </div>
        </details>
    </div>
</template>

<script setup lang="ts">
import { buildAsnGraph, buildPrefixGraph, type BgpGraphEdge, type BgpGraphOptions } from '~/utils/bgp-graph'
import type { BgpAsnResult, BgpLookingGlassRoute } from '~~/shared/utils/bgp'

const props = defineProps<{
    mode: 'prefix' | 'asn'
    resource: string
    routes?: BgpLookingGlassRoute[]
    asnNames?: Record<string, string>
    asnData?: BgpAsnResult
    focusAsn?: string
}>()

defineEmits<{
    select: [asn: string]
}>()

const uid = useId()
const arrowId = `bgp-arrow-${uid}`
const arrowActiveId = `bgp-arrow-active-${uid}`
const minPathsId = `bgp-min-paths-${uid}`
const maxNodesId = `bgp-max-nodes-${uid}`
const highlightModeId = `bgp-highlight-mode-${uid}`
const pathFilterId = `bgp-path-filter-${uid}`

const svgEl = ref<SVGSVGElement | null>(null)
const hoveredId = ref<string | null>(null)
const hoveredPathId = ref<string | null>(null)
const pinnedPathId = ref<string | null>(null)
const pathFilter = ref('')
const showAllPaths = ref(false)

const showTier1Shading = ref(true)
const collapseIxRs = ref(true)
const stopAtTier1 = ref(true)
const hideDeadEndPeers = ref(true)
const scaleEdgesByWeight = ref(true)
const showEdgeCounts = ref(false)
const highlightMode = ref<'paths' | 'edges'>('paths')
const minEdgeWeight = ref(1)
const maxNodes = ref(35)
const exportingPng = ref(false)
const exportError = ref('')

const options = computed<BgpGraphOptions>(() => ({
    collapseIxRs: collapseIxRs.value,
    stopAtTier1: stopAtTier1.value,
    hideDeadEndPeers: hideDeadEndPeers.value,
    minEdgeWeight: minEdgeWeight.value,
    maxNodes: maxNodes.value,
    scaleEdgesByWeight: scaleEdgesByWeight.value,
    focusAsn: props.focusAsn,
}))

const layout = computed(() => {
    if (props.mode === 'asn' && props.asnData) {
        return buildAsnGraph(props.asnData, options.value)
    }
    return buildPrefixGraph(props.resource, props.routes || [], props.asnNames || {}, options.value)
})

const filteredPaths = computed(() => {
    const q = pathFilter.value.trim().toLowerCase()
    if (!q) return layout.value.paths
    return layout.value.paths.filter(p =>
        p.nodes.some(n => n.toLowerCase().includes(q))
        || p.collectors.some(c => c.toLowerCase().includes(q))
        || p.prefixes.some(pr => pr.toLowerCase().includes(q)),
    )
})

const visiblePaths = computed(() =>
    showAllPaths.value ? filteredPaths.value : filteredPaths.value.slice(0, 10),
)

watch(() => props.resource, () => {
    pinnedPathId.value = null
    hoveredPathId.value = null
    hoveredId.value = null
    pathFilter.value = ''
    showAllPaths.value = false
})

const visibleClusters = computed(() =>
    showTier1Shading.value ? layout.value.clusters : [],
)

const activeHighlight = computed(() => {
    const targetPathId = hoveredPathId.value || pinnedPathId.value
    if (targetPathId) {
        const match = layout.value.paths.find(p => p.id === targetPathId)
        if (match) {
            return {
                active: true,
                nodes: new Set(match.nodes),
                edges: new Set(match.edgeIds),
            }
        }
    }

    const nodeId = hoveredId.value
    if (!nodeId) {
        return { active: false, nodes: new Set<string>(), edges: new Set<string>() }
    }

    const nodes = new Set<string>([nodeId])
    const edges = new Set<string>()

    if (highlightMode.value === 'paths' && layout.value.paths.length) {
        for (const p of layout.value.paths) {
            if (!p.nodes.includes(nodeId)) continue
            p.nodes.forEach(n => nodes.add(n))
            p.edgeIds.forEach(eid => edges.add(eid))
        }
    } else {
        for (const edge of layout.value.edges) {
            if (edge.from === nodeId || edge.to === nodeId) {
                nodes.add(edge.from)
                nodes.add(edge.to)
                edges.add(edge.id)
            }
        }
    }

    return { active: true, nodes, edges }
})

const hasActiveHighlight = computed(() => activeHighlight.value.active)

const isEdgeHighlighted = (edge: BgpGraphEdge) =>
    activeHighlight.value.active && activeHighlight.value.edges.has(edge.id)

const isNodeHighlighted = (id: string) =>
    activeHighlight.value.nodes.has(id)

const buildStandaloneSvg = (): { markup: string; bgColor: string } | null => {
    if (!svgEl.value) return null
    const clone = svgEl.value.cloneNode(true) as SVGSVGElement
    clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg')
    clone.setAttribute('width', String(layout.value.width))
    clone.setAttribute('height', String(layout.value.height))
    const cs = getComputedStyle(svgEl.value)
    const v = (name: string) => cs.getPropertyValue(name).trim()
    const bgColor = v('--g-bg') || '#ffffff'
    const styleEl = document.createElementNS('http://www.w3.org/2000/svg', 'style')
    styleEl.textContent = [
        `.bgp-canvas-bg{fill:${bgColor}}`,
        `.bgp-title{fill:${v('--g-title')};font:600 13px ui-serif,Georgia,serif}`,
        `.bgp-cluster-origins{fill:${v('--g-cluster-origins')}}`,
        `.bgp-cluster-tier1{fill:${v('--g-cluster-tier1')}}`,
        `.bgp-cluster-ix{fill:${v('--g-cluster-ix')}}`,
        `.bgp-cluster-label{fill:${v('--g-cluster-label')};font:600 11px ui-serif,Georgia,serif}`,
        `.bgp-edge{stroke:${v('--g-edge')}}`,
        `.bgp-edge-active{stroke:${v('--g-edge-active')}}`,
        `.bgp-arrow-head{fill:${v('--g-edge')}}`,
        `.bgp-arrow-head-active{fill:${v('--g-edge-active')}}`,
        `.bgp-edge-label{fill:${v('--g-edge-label')};font:9.5px ui-monospace,monospace}`,
        `.bgp-node-box{fill:${v('--g-node-bg')};stroke:${v('--g-node-stroke')};stroke-width:1.25}`,
        `.bgp-node-origin{stroke:${v('--g-origin-stroke')};stroke-width:1.6}`,
        `.bgp-node-tier1{stroke:${v('--g-tier1-stroke')};stroke-width:1.4}`,
        `.bgp-node-ix{stroke:${v('--g-ix-stroke')};stroke-width:1.4}`,
        `.bgp-node-focus{stroke:${v('--g-edge-active')};stroke-width:2.4}`,
        `.bgp-node-asn{fill:${v('--g-asn')};font:700 11px ui-monospace,monospace}`,
        `.bgp-node-name{fill:${v('--g-name')};font:10px ui-sans-serif,system-ui,sans-serif}`,
    ].join('')
    clone.insertBefore(styleEl, clone.firstChild)

    // Bake the outer diagram border into the exported SVG so PNG/SVG match the card frame.
    const frameRect = document.createElementNS('http://www.w3.org/2000/svg', 'rect')
    frameRect.setAttribute('x', '0.75')
    frameRect.setAttribute('y', '0.75')
    frameRect.setAttribute('width', String(layout.value.width - 1.5))
    frameRect.setAttribute('height', String(layout.value.height - 1.5))
    frameRect.setAttribute('fill', 'none')
    frameRect.setAttribute('stroke', v('--g-title') || '#0a0a0a')
    frameRect.setAttribute('stroke-width', '1.5')
    clone.appendChild(frameRect)

    const serializer = new XMLSerializer()
    return { markup: serializer.serializeToString(clone), bgColor }
}

const downloadFilename = (ext: 'svg' | 'png') =>
    `bgp-graph-${props.resource.replace(/[^a-z0-9.:-]+/gi, '_')}.${ext}`

const downloadSvg = () => {
    exportError.value = ''
    const built = buildStandaloneSvg()
    if (!built) return
    const blob = new Blob([built.markup], { type: 'image/svg+xml;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = downloadFilename('svg')
    link.click()
    URL.revokeObjectURL(url)
}

const svgToBase64DataUrl = (markup: string): string => {
    const bytes = new TextEncoder().encode(markup)
    let binary = ''
    for (let i = 0; i < bytes.length; i++) {
        binary += String.fromCharCode(bytes[i]!)
    }
    return `data:image/svg+xml;base64,${btoa(binary)}`
}

const downloadPng = async () => {
    if (exportingPng.value) return
    exportError.value = ''
    const built = buildStandaloneSvg()
    if (!built) return

    exportingPng.value = true
    try {
        // Use a data: URL rather than blob: because the site's CSP img-src allows data: but not blob:.
        const img = new Image()
        img.decoding = 'async'
        await new Promise<void>((resolve, reject) => {
            img.onload = () => resolve()
            img.onerror = () => reject(new Error('Could not rasterize SVG.'))
            img.src = svgToBase64DataUrl(built.markup)
        })

        const scale = 2
        const canvas = document.createElement('canvas')
        canvas.width = Math.ceil(layout.value.width * scale)
        canvas.height = Math.ceil(layout.value.height * scale)
        const ctx = canvas.getContext('2d')
        if (!ctx) throw new Error('Canvas 2D context unavailable.')

        ctx.fillStyle = built.bgColor
        ctx.fillRect(0, 0, canvas.width, canvas.height)
        ctx.scale(scale, scale)
        ctx.drawImage(img, 0, 0, layout.value.width, layout.value.height)

        const pngBlob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/png'))
        if (!pngBlob) throw new Error('PNG encoding failed.')

        const pngUrl = URL.createObjectURL(pngBlob)
        const link = document.createElement('a')
        link.href = pngUrl
        link.download = downloadFilename('png')
        link.click()
        URL.revokeObjectURL(pngUrl)
    } catch {
        exportError.value = 'Could not export PNG in this browser. Try Download SVG instead.'
    } finally {
        exportingPng.value = false
    }
}
</script>

<style scoped>
.bgp-graph-svg {
    --g-bg: #ffffff;
    --g-title: #0a0a0a;
    --g-edge: #1f2937;
    --g-edge-active: #0284c7;
    --g-edge-label: #374151;
    --g-node-bg: #ffffff;
    --g-node-stroke: #18181b;
    --g-origin-stroke: #16a34a;
    --g-tier1-stroke: #0369a1;
    --g-ix-stroke: #d946ef;
    --g-asn: #0a0a0a;
    --g-name: #3f3f46;
    --g-cluster-origins: rgba(134, 239, 172, 0.72);
    --g-cluster-tier1: rgba(173, 216, 230, 0.85);
    --g-cluster-ix: rgba(216, 204, 242, 0.85);
    --g-cluster-label: #18181b;
    font-family: ui-serif, Georgia, 'Times New Roman', serif;
}

:global(.dark) .bgp-graph-svg {
    --g-bg: #111113;
    --g-title: #ededef;
    --g-edge: #a1a1aa;
    --g-edge-active: #38bdf8;
    --g-edge-label: #d4d4d8;
    --g-node-bg: #1b1b1f;
    --g-node-stroke: #71717a;
    --g-origin-stroke: #4ade80;
    --g-tier1-stroke: #38bdf8;
    --g-ix-stroke: #e879f9;
    --g-asn: #fafafa;
    --g-name: #c8c8cc;
    --g-cluster-origins: rgba(16, 185, 129, 0.22);
    --g-cluster-tier1: rgba(56, 189, 248, 0.18);
    --g-cluster-ix: rgba(168, 85, 247, 0.22);
    --g-cluster-label: #e4e4e7;
}

.bgp-canvas-bg {
    fill: var(--g-bg);
}
.bgp-title {
    fill: var(--g-title);
    font-size: 13px;
    font-weight: 600;
}
.bgp-cluster-origins {
    fill: var(--g-cluster-origins);
}
.bgp-cluster-tier1 {
    fill: var(--g-cluster-tier1);
}
.bgp-cluster-ix {
    fill: var(--g-cluster-ix);
}
.bgp-cluster-label {
    fill: var(--g-cluster-label);
    font-size: 11px;
    font-weight: 600;
}
.bgp-edge {
    stroke: var(--g-edge);
}
.bgp-edge-active {
    stroke: var(--g-edge-active);
}
.bgp-arrow-head {
    fill: var(--g-edge);
}
.bgp-arrow-head-active {
    fill: var(--g-edge-active);
}
.bgp-edge-label {
    fill: var(--g-edge-label);
    font-size: 9.5px;
    font-family: var(--font-mono), ui-monospace, monospace;
}
.bgp-node-box {
    fill: var(--g-node-bg);
    stroke: var(--g-node-stroke);
    stroke-width: 1.25;
}
.bgp-node-origin {
    stroke: var(--g-origin-stroke);
    stroke-width: 1.6;
}
.bgp-node-tier1 {
    stroke: var(--g-tier1-stroke);
    stroke-width: 1.4;
}
.bgp-node-ix {
    stroke: var(--g-ix-stroke);
    stroke-width: 1.4;
}
.bgp-node-focus {
    stroke: var(--g-edge-active);
    stroke-width: 2.4;
}
.bgp-node:focus-visible .bgp-node-box {
    stroke-width: 2.5;
    stroke: var(--g-edge-active);
}
.bgp-node-asn {
    fill: var(--g-asn);
    font-size: 11px;
    font-weight: 700;
    font-family: var(--font-mono), ui-monospace, monospace;
}
.bgp-node-name {
    fill: var(--g-name);
    font-size: 10px;
    font-family: ui-sans-serif, system-ui, sans-serif;
}
</style>