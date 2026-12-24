<template>
    <div class="p-6">
        <PageHeader
            title="Network Tools"
            description="DNS, RDAP, IP, BGP/RPKI, HTTP header, and subnetting utilities." />

        <div class="max-w-3xl mx-auto mb-16 space-y-6">
            <section class="bg-surface border border-border rounded-xl overflow-hidden" aria-label="Network diagnostic tools">
                <div
                    class="tools-tablist px-4 sm:px-6 pt-3 border-b border-border flex items-center gap-1 overflow-x-auto"
                    role="tablist"
                    aria-label="Network tool selector">
                    <button
                        v-for="(tool, index) in tools"
                        :id="`tab-${tool.id}`"
                        :key="tool.id"
                        type="button"
                        role="tab"
                        :tabindex="activeToolId === tool.id ? 0 : -1"
                        :aria-selected="activeToolId === tool.id"
                        :aria-controls="`panel-${tool.id}`"
                        :class="[
                            'px-3 py-2.5 min-h-[44px] text-sm font-semibold border-b-2 transition-colors cursor-pointer -mb-px whitespace-nowrap shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-inverse-bg',
                            activeToolId === tool.id
                                ? 'border-fg text-fg'
                                : 'border-transparent text-muted hover:text-fg',
                        ]"
                        @click="selectTool(tool.id)"
                        @keydown.right.prevent="moveTab(index, 1)"
                        @keydown.left.prevent="moveTab(index, -1)"
                        @keydown.home.prevent="selectAndFocus(0)"
                        @keydown.end.prevent="selectAndFocus(tools.length - 1)">
                        {{ tool.label }}
                    </button>
                </div>

                <div
                    :id="`panel-${activeTool.id}`"
                    role="tabpanel"
                    :aria-labelledby="`tab-${activeTool.id}`"
                    class="p-4 sm:p-6 space-y-4">
                    <div class="pb-3 border-b border-border flex flex-wrap items-baseline justify-between gap-2">
                        <h2 class="text-base font-bold text-fg">{{ activeTool.title }}</h2>
                        <span class="text-xs font-mono text-muted">{{ activeTool.mode }}</span>
                    </div>

                    <KeepAlive>
                        <component :is="activeTool.component" :key="activeTool.id" />
                    </KeepAlive>
                </div>
            </section>

            <NuxtLink
                to="/net"
                class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 p-4 sm:p-5 bg-surface border border-border rounded-xl hover:bg-fg/5 transition-colors group">
                <div>
                    <p class="text-sm font-bold text-fg">Network Info</p>
                    <p class="text-xs text-muted mt-0.5">
                        Inspect your live IPv4/IPv6 dual-stack connection, ASN, TLS version, Cloudflare edge PoP, and RTT.
                    </p>
                </div>
                <span class="text-xs font-mono font-semibold text-fg shrink-0 group-hover:underline underline-offset-4">
                    Open /net →
                </span>
            </NuxtLink>
        </div>
    </div>
</template>

<script setup lang="ts">
import type { Component } from 'vue'
import ToolDnsLookup from '~/components/tools/ToolDnsLookup.vue'
import ToolWhoisLookup from '~/components/tools/ToolWhoisLookup.vue'
import ToolIpLookup from '~/components/tools/ToolIpLookup.vue'
import ToolSubnetCalc from '~/components/tools/ToolSubnetCalc.vue'
import ToolIpv6Helper from '~/components/tools/ToolIpv6Helper.vue'
import ToolHttpHeaders from '~/components/tools/ToolHttpHeaders.vue'
import ToolBgpLookup from '~/components/tools/ToolBgpLookup.vue'
import ToolMacEui64 from '~/components/tools/ToolMacEui64.vue'

type ToolId = 'dns' | 'whois' | 'ip' | 'subnet' | 'ipv6' | 'headers' | 'bgp' | 'mac'

interface ToolDefinition {
    id: ToolId
    label: string
    title: string
    mode: string
    component: Component
}

const tools: ToolDefinition[] = [
    { id: 'dns', label: 'DNS', title: 'DNS Lookup (DoH)', mode: 'Edge API · /api/dns', component: markRaw(ToolDnsLookup) },
    { id: 'whois', label: 'WHOIS / RDAP', title: 'Domain Registration (RDAP)', mode: 'Edge API · /api/whois', component: markRaw(ToolWhoisLookup) },
    { id: 'ip', label: 'IP / ASN', title: 'IP & ASN Inspector', mode: 'Edge API · /api/ip-info', component: markRaw(ToolIpLookup) },
    { id: 'subnet', label: 'Subnet', title: 'IPv4 / IPv6 CIDR & Subnet Calculator', mode: 'Client-side · BigInt', component: markRaw(ToolSubnetCalc) },
    { id: 'ipv6', label: 'IPv6', title: 'IPv6 Expand, Compress & PTR Helper', mode: 'Client-side · RFC 5952', component: markRaw(ToolIpv6Helper) },
    { id: 'headers', label: 'HTTP Headers', title: 'HTTP Headers & Redirect Chain', mode: 'Edge API · SSRF-guarded', component: markRaw(ToolHttpHeaders) },
    { id: 'bgp', label: 'BGP / RPKI', title: 'BGP Origin, Prefix & RPKI Lookup', mode: 'Edge API · RIPEstat', component: markRaw(ToolBgpLookup) },
    { id: 'mac', label: 'MAC / EUI-64', title: 'MAC Formatter & EUI-64 Converter', mode: 'Client-side · RFC 4291', component: markRaw(ToolMacEui64) },
]

const VALID_TOOL_IDS = new Set<ToolId>(tools.map(t => t.id))

const route = useRoute()
const router = useRouter()

const parseToolQuery = (raw: unknown): ToolId => {
    const val = typeof raw === 'string' ? raw.toLowerCase() : ''
    return VALID_TOOL_IDS.has(val as ToolId) ? (val as ToolId) : 'dns'
}

const activeToolId = ref<ToolId>(parseToolQuery(route.query.tool))
const activeTool = computed<ToolDefinition>(() => tools.find(t => t.id === activeToolId.value) ?? tools[0]!)

watch(() => route.query.tool, (val) => {
    const parsed = parseToolQuery(val)
    if (parsed !== activeToolId.value) {
        activeToolId.value = parsed
    }
})

const selectTool = (id: ToolId) => {
    activeToolId.value = id
    if (route.query.tool !== id) {
        router.replace({ query: { ...route.query, tool: id } })
    }
}

const selectAndFocus = async (index: number) => {
    const target = tools[index]
    if (!target) return
    selectTool(target.id)
    await nextTick()
    const el = document.getElementById(`tab-${target.id}`)
    el?.focus()
    el?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
}

const moveTab = (currentIndex: number, delta: number) => {
    const nextIndex = (currentIndex + delta + tools.length) % tools.length
    selectAndFocus(nextIndex)
}

useScrollReveal()

useSeoMeta({
    title: 'Network Tools - DNS, RDAP, BGP/RPKI, Subnet & IPv6',
    description: 'Browser-based and Cloudflare edge network utilities: DNS-over-HTTPS, RDAP/WHOIS, IP/ASN lookup, IPv4/IPv6 CIDR calculator, IPv6 PTR helper, HTTP headers checker, BGP/RPKI validation, and MAC to EUI-64 converter.',
    ogTitle: 'Network Tools - rizkyfauzan.id',
    ogDescription: 'DNS, RDAP, IP/ASN, CIDR subnetting, IPv6 PTR, HTTP headers, BGP/RPKI, and MAC/EUI-64 tools.',
})

useSchemaOrg([
    defineWebPage({
        '@type': 'WebPage',
        mainEntity: {
            '@type': 'WebApplication',
            name: 'Network Tools - DNS, RDAP, BGP/RPKI, Subnet & IPv6',
            url: 'https://rizkyfauzan.id/tools',
            applicationCategory: 'UtilitiesApplication',
            operatingSystem: 'Any',
            browserRequirements: 'Requires JavaScript',
            isAccessibleForFree: true,
            description: 'DNS, RDAP, IP/ASN, IPv4/IPv6 subnetting, IPv6 normalization, HTTP headers, BGP/RPKI validation, and MAC/EUI-64 utilities.',
        },
    }),
])

usePageOgImage('tools', 'Network Tools - DNS, RDAP, BGP/RPKI, Subnet & IPv6')
usePageBreadcrumb('Network Tools', '/tools')
</script>

<style scoped>
.tools-tablist {
    -ms-overflow-style: none;
    scrollbar-width: none;
}

.tools-tablist::-webkit-scrollbar {
    display: none;
}
</style>