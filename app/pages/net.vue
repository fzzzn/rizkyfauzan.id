<template>
    <div class="p-6">
        <PageHeader
            title="Network Info"
            description="Your live connection details as seen from the Cloudflare edge." />

        <div class="max-w-3xl mx-auto mb-16">
            <ClientOnly>
                <template #fallback>
                    <div class="bg-surface border border-border rounded-xl overflow-hidden animate-pulse">
                        <div class="p-4 sm:p-6 border-b border-border space-y-4">
                            <div class="space-y-2">
                                <div class="h-5 w-56 max-w-full bg-muted/20 rounded" />
                                <div class="h-7 sm:h-8 w-72 max-w-full bg-muted/20 rounded" />
                            </div>
                            <div class="flex flex-wrap gap-2">
                                <div class="h-11 sm:h-9 w-28 bg-muted/20 rounded-lg" />
                                <div class="h-11 sm:h-9 w-28 bg-muted/20 rounded-lg" />
                                <div class="h-11 sm:h-9 w-24 bg-muted/20 rounded-lg" />
                            </div>
                        </div>
                        <div class="grid grid-cols-1 sm:grid-cols-2 divide-y sm:divide-y-0 sm:gap-px bg-border">
                            <div v-for="n in 4" :key="n" class="bg-surface p-5 space-y-2">
                                <div class="h-3.5 w-28 bg-muted/20 rounded" />
                                <div class="h-6 w-40 bg-muted/20 rounded" />
                            </div>
                        </div>
                    </div>
                </template>

                <div v-if="pending || (!info && !error)" class="bg-surface border border-border rounded-xl overflow-hidden animate-pulse">
                    <div class="p-4 sm:p-6 border-b border-border space-y-4">
                        <div class="space-y-2">
                            <div class="h-5 w-56 max-w-full bg-muted/20 rounded" />
                            <div class="h-7 sm:h-8 w-72 max-w-full bg-muted/20 rounded" />
                        </div>
                        <div class="flex flex-wrap gap-2">
                            <div class="h-11 sm:h-9 w-28 bg-muted/20 rounded-lg" />
                            <div class="h-11 sm:h-9 w-28 bg-muted/20 rounded-lg" />
                            <div class="h-11 sm:h-9 w-24 bg-muted/20 rounded-lg" />
                        </div>
                    </div>
                    <div class="grid grid-cols-1 sm:grid-cols-2 divide-y sm:divide-y-0 sm:gap-px bg-border">
                        <div v-for="n in 4" :key="n" class="bg-surface p-5 space-y-2">
                            <div class="h-3.5 w-28 bg-muted/20 rounded" />
                            <div class="h-6 w-40 bg-muted/20 rounded" />
                        </div>
                    </div>
                </div>

                <div
                    v-else-if="error || !info"
                    class="bg-surface border border-border rounded-xl p-6 text-center text-muted">
                    Could not inspect connection metadata right now.
                </div>

                <div v-else class="space-y-6">
                <div class="bg-surface border border-border rounded-xl overflow-hidden">
                    <!-- IP Hero -->
                    <div class="p-4 sm:p-6 border-b border-border space-y-4">
                        <div class="min-w-0 space-y-1.5">
                            <div class="flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-2">
                                <span class="text-xs font-mono uppercase tracking-wider text-muted whitespace-nowrap">
                                    {{ info.ipVersion === 'IPv6' ? 'Primary · IPv6 Address' : 'Primary · IPv4 Address' }}
                                </span>
                                <div class="flex flex-wrap items-center gap-2 min-h-[22px]">
                                    <span
                                        :class="[
                                            'text-xs font-mono font-bold px-2 py-0.5 rounded-full border whitespace-nowrap shrink-0',
                                            info.ipVersion === 'IPv6'
                                                ? 'bg-emerald-500/10 border-emerald-500/40 text-emerald-700 dark:text-emerald-400'
                                                : 'border-border text-muted',
                                        ]">
                                        {{ info.ipVersion === 'IPv6' ? 'IPv6 Ready' : info.ipVersion }}
                                    </span>
                                    <span
                                        v-if="stackState !== 'idle' && stackState !== 'local'"
                                        aria-live="polite"
                                        :class="[
                                            'text-xs font-mono font-bold px-2 py-0.5 rounded-full border whitespace-nowrap shrink-0',
                                            stackState === 'dual'
                                                ? 'bg-emerald-500/10 border-emerald-500/40 text-emerald-700 dark:text-emerald-400'
                                                : 'border-border text-muted',
                                        ]">
                                        {{ stackBadgeLabel }}
                                    </span>
                                </div>
                            </div>
                            <p class="text-base sm:text-xl md:text-2xl font-mono font-bold text-fg tabular-nums break-all">
                                {{ info.ip }}
                            </p>
                        </div>
                        <div class="flex flex-wrap items-center gap-2">
                            <button
                                type="button"
                                :disabled="rechecking || pinging"
                                class="border border-border text-fg px-4 py-2 min-h-[44px] sm:min-h-0 rounded-lg hover:bg-fg/5 transition-colors text-sm font-semibold cursor-pointer inline-flex items-center justify-center gap-2 disabled:opacity-50"
                                @click="recheckConnection">
                                <Icon name="heroicons:arrow-path" size="16" :class="{ 'animate-spin': rechecking }" aria-hidden="true" />
                                <span>{{ rechecking ? 'Checking...' : 'Recheck' }}</span>
                            </button>
                            <button
                                type="button"
                                :disabled="pinging"
                                class="border border-border text-fg px-4 py-2 min-h-[44px] sm:min-h-0 rounded-lg hover:bg-fg/5 transition-colors text-sm font-semibold cursor-pointer inline-flex items-center justify-center gap-2 disabled:opacity-50"
                                @click="runPingTest">
                                <Icon name="heroicons:signal" size="16" aria-hidden="true" />
                                <span>{{ pinging ? 'Pinging...' : 'Ping Edge' }}</span>
                            </button>
                            <button
                                type="button"
                                class="bg-inverse-bg text-inverse-fg px-4 py-2 min-h-[44px] sm:min-h-0 rounded-lg hover:opacity-80 transition-opacity text-sm font-semibold cursor-pointer inline-flex items-center justify-center gap-2"
                                @click="copyIp">
                                <Icon :name="copied ? 'heroicons:check' : 'heroicons:clipboard-document'" size="16" aria-hidden="true" />
                                <span>{{ copied ? 'Copied' : 'Copy IP' }}</span>
                            </button>
                        </div>
                    </div>

                    <!-- Latency results -->
                    <div
                        v-if="latencyStats"
                        class="px-6 py-3.5 border-b border-border bg-bg/50 flex flex-wrap items-center justify-between gap-2 text-xs font-mono">
                        <span class="text-muted">
                            Edge RTT (3 pings):
                            <strong class="text-fg">{{ latencyStats.min }} ms</strong> min ·
                            <strong class="text-fg">{{ latencyStats.avg }} ms</strong> avg
                        </span>
                        <span class="text-muted">
                            [{{ latencyStats.samples.map(s => `${s}ms`).join(', ') }}]
                        </span>
                    </div>
                    <div
                        v-else-if="pingError"
                        role="alert"
                        class="px-6 py-3.5 border-b border-border bg-bg/50 text-xs font-mono text-red-700 dark:text-red-400">
                        {{ pingError }}
                    </div>

                    <!-- Edge Telemetry Grid -->
                    <dl class="grid grid-cols-1 sm:grid-cols-2 divide-y sm:divide-y-0 sm:gap-px bg-border">
                        <div class="bg-surface p-5">
                            <dt class="text-xs font-mono uppercase tracking-wider text-muted">ASN & Network</dt>
                            <dd class="mt-1.5 text-base font-bold text-fg">
                                {{ info.asn ? `${info.asn}${info.organization ? ` · ${info.organization}` : ''}` : 'Local / Unavailable' }}
                            </dd>
                        </div>
                        <div class="bg-surface p-5">
                            <dt class="text-xs font-mono uppercase tracking-wider text-muted">Cloudflare Edge PoP</dt>
                            <dd class="mt-1.5 text-base font-mono font-bold text-fg">
                                {{ info.colo || 'Local Dev' }}
                            </dd>
                        </div>
                        <div class="bg-surface p-5">
                            <dt class="text-xs font-mono uppercase tracking-wider text-muted">Protocol & TLS</dt>
                            <dd class="mt-1.5 text-base font-mono font-bold text-fg">
                                {{ [info.httpProtocol, info.tlsVersion].filter(Boolean).join(' · ') || 'Local HTTP' }}
                            </dd>
                        </div>
                        <div class="bg-surface p-5">
                            <dt class="text-xs font-mono uppercase tracking-wider text-muted">Approximate Location</dt>
                            <dd class="mt-1.5 text-base font-bold text-fg">
                                {{ info.location || 'Localhost' }}
                            </dd>
                        </div>
                    </dl>

                    <!-- Alternate Stack Probe Status -->
                    <div
                        v-if="stackState === 'checking' || stackState === 'single'"
                        aria-live="polite"
                        class="px-6 py-3.5 border-t border-border bg-bg/50 text-xs font-mono text-muted">
                        <template v-if="stackState === 'checking'">
                            Checking {{ secondaryLabel }} connectivity via {{ activeProbeHost }}...
                        </template>
                        <template v-else>
                            No {{ secondaryLabel }} address responded from this network (checked {{ checkedProbeHosts.join(' and ') }}).
                        </template>
                    </div>
                </div>

                <!-- Secondary Stack (IPv4 / IPv6) Card -->
                <div v-if="secondaryInfo" class="bg-surface border border-border rounded-xl overflow-hidden">
                    <div class="p-4 sm:p-6 border-b border-border space-y-4">
                        <div class="min-w-0 space-y-1.5">
                            <div class="flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-2">
                                <span class="text-xs font-mono uppercase tracking-wider text-muted whitespace-nowrap">
                                    Secondary · {{ secondaryLabel }} Address
                                </span>
                                <div class="flex flex-wrap items-center gap-2">
                                    <span class="text-xs font-mono font-bold px-2 py-0.5 rounded-full border border-border text-muted whitespace-nowrap shrink-0">
                                        {{ secondaryLabel }}
                                    </span>
                                    <span v-if="secondaryProbeHost" class="text-xs font-mono text-muted whitespace-nowrap">
                                        via {{ secondaryProbeHost }}
                                    </span>
                                </div>
                            </div>
                            <p class="text-base sm:text-xl md:text-2xl font-mono font-bold text-fg tabular-nums break-all">
                                {{ secondaryInfo.ip }}
                            </p>
                        </div>
                        <button
                            type="button"
                            class="border border-border text-fg px-4 py-2 min-h-[44px] sm:min-h-0 rounded-lg hover:bg-fg/5 transition-colors text-sm font-semibold cursor-pointer inline-flex items-center justify-center gap-2"
                            @click="copySecondaryIp">
                            <Icon :name="copiedSecondary ? 'heroicons:check' : 'heroicons:clipboard-document'" size="16" aria-hidden="true" />
                            <span>{{ copiedSecondary ? 'Copied' : `Copy ${secondaryLabel}` }}</span>
                        </button>
                    </div>

                    <dl class="grid grid-cols-1 sm:grid-cols-2 divide-y sm:divide-y-0 sm:gap-px bg-border">
                        <div class="bg-surface p-5">
                            <dt class="text-xs font-mono uppercase tracking-wider text-muted">ASN & Network</dt>
                            <dd class="mt-1.5 text-base font-bold text-fg">
                                {{ secondaryLookupPending ? 'Looking up...' : (secondaryInfo.asn ? `${secondaryInfo.asn}${secondaryInfo.organization ? ` · ${secondaryInfo.organization}` : ''}` : 'Unavailable') }}
                            </dd>
                        </div>
                        <div class="bg-surface p-5">
                            <dt class="text-xs font-mono uppercase tracking-wider text-muted">Approximate Location</dt>
                            <dd class="mt-1.5 text-base font-bold text-fg">
                                {{ secondaryLookupPending ? 'Looking up...' : (secondaryInfo.location || 'Unavailable') }}
                            </dd>
                        </div>
                    </dl>
                </div>
                </div>
            </ClientOnly>

            <!-- Link to dedicated Network Tools page -->
            <section class="mt-8 bg-surface border border-border rounded-xl p-4 sm:p-6 space-y-4" aria-label="Network tools">
                <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                    <div>
                        <h2 class="text-base font-bold text-fg">Network Tools</h2>
                        <p class="text-xs text-muted mt-0.5">
                            DNS, RDAP/WHOIS, IP/ASN lookup, CIDR subnetting, IPv6 PTR, HTTP headers, BGP/RPKI, and MAC to EUI-64.
                        </p>
                    </div>
                    <NuxtLink
                        to="/tools"
                        class="bg-inverse-bg text-inverse-fg px-4 py-2 min-h-[44px] sm:min-h-0 rounded-lg hover:opacity-80 transition-opacity text-sm font-semibold inline-flex items-center justify-center shrink-0">
                        Open /tools →
                    </NuxtLink>
                </div>
                <div class="flex flex-wrap gap-2">
                    <NuxtLink
                        v-for="tool in quickTools"
                        :key="tool.id"
                        :to="tool.to"
                        class="px-3 py-1.5 min-h-[44px] sm:min-h-0 inline-flex items-center rounded-lg border border-border bg-bg/60 hover:bg-fg/5 text-xs font-mono text-secondary hover:text-fg transition-colors">
                        {{ tool.label }}
                    </NuxtLink>
                </div>
            </section>
        </div>
    </div>
</template>

<script setup lang="ts">
import { probeIpFamily, type IpFamily } from '~/utils/ip-probe'

const quickTools = [
    { id: 'dns', label: 'DNS Lookup', to: '/tools?tool=dns' },
    { id: 'whois', label: 'WHOIS / RDAP', to: '/tools?tool=whois' },
    { id: 'ip', label: 'IP / ASN', to: '/tools?tool=ip' },
    { id: 'subnet', label: 'Subnet Calc', to: '/tools?tool=subnet' },
    { id: 'ipv6', label: 'IPv6 Helper', to: '/tools?tool=ipv6' },
    { id: 'headers', label: 'HTTP Headers', to: '/tools?tool=headers' },
    { id: 'bgp', label: 'BGP Explorer', to: '/bgp' },
    { id: 'mac', label: 'MAC / EUI-64', to: '/tools?tool=mac' },
]

interface NetworkInfo {
    ip: string
    ipVersion: 'IPv6' | 'IPv4' | 'local'
    asn: string | null
    organization: string | null
    colo: string | null
    location: string | null
    httpProtocol: string | null
    tlsVersion: string | null
}

useScrollReveal()

useSeoMeta({
    title: 'Network Info — IPv6 & Edge Inspector',
    description: 'Inspect your live IPv4/IPv6 dual-stack connection, ASN, TLS version, and Cloudflare edge PoP on rizkyfauzan.id.',
    ogTitle: 'Network Info — rizkyfauzan.id',
    ogDescription: 'Live IPv4/IPv6 dual-stack, ASN, and Cloudflare edge telemetry for your connection.',
})

useSchemaOrg([
    defineWebPage({
        '@type': 'WebPage',
        mainEntity: {
            '@type': 'WebApplication',
            name: 'Network Info - IPv6 & Edge Inspector',
            url: 'https://rizkyfauzan.id/net',
            applicationCategory: 'UtilitiesApplication',
            operatingSystem: 'Any',
            browserRequirements: 'Requires JavaScript',
            isAccessibleForFree: true,
            description: 'Inspect your live IPv4/IPv6 dual-stack connection, ASN, TLS version, and Cloudflare edge PoP.',
        },
    }),
])

usePageOgImage('net', 'Network Info — IPv6 & Edge Inspector')
usePageBreadcrumb('Network Info', '/net')

const { data: info, pending, error, refresh } = await useFetch<NetworkInfo>('/api/network', {
    server: false,
})

interface SecondaryIpInfo {
    ip: string
    asn: string | null
    organization: string | null
    location: string | null
}

const copied = ref(false)
const copiedSecondary = ref(false)
const secondaryInfo = ref<SecondaryIpInfo | null>(null)
const secondaryLabel = ref<IpFamily>('IPv4')
const secondaryProbeHost = ref('')
const secondaryLookupPending = ref(false)
const stackState = ref<'idle' | 'checking' | 'dual' | 'single' | 'local'>('idle')
const activeProbeHost = ref('')
const checkedProbeHosts = ref<string[]>([])
const rechecking = ref(false)
const pinging = ref(false)
const pingError = ref('')
const latencyStats = ref<{ min: number; avg: number; samples: number[] } | null>(null)
let copyTimer: ReturnType<typeof setTimeout> | null = null
let secondaryCopyTimer: ReturnType<typeof setTimeout> | null = null
let activeProbeController: AbortController | null = null
let probeRunId = 0

const stackBadgeLabel = computed(() => {
    if (stackState.value === 'checking') return `Checking ${secondaryLabel.value}...`
    if (stackState.value === 'dual') return 'Dual-Stack'
    if (stackState.value === 'single') return info.value?.ipVersion === 'IPv6' ? 'IPv6-only' : 'IPv4-only'
    return ''
})

const abortActiveProbe = () => {
    if (activeProbeController) {
        activeProbeController.abort()
        activeProbeController = null
    }
}

const detectAlternateStack = async (primary: NetworkInfo) => {
    abortActiveProbe()
    const runId = ++probeRunId

    if (primary.ipVersion === 'local') {
        stackState.value = 'local'
        return
    }

    const family: IpFamily = primary.ipVersion === 'IPv6' ? 'IPv4' : 'IPv6'
    secondaryLabel.value = family
    stackState.value = 'checking'
    checkedProbeHosts.value = []

    const controller = new AbortController()
    activeProbeController = controller
    const result = await probeIpFamily(family, {
        signal: controller.signal,
        onAttempt: (host) => {
            if (runId === probeRunId) activeProbeHost.value = host
        },
    })
    if (activeProbeController === controller) {
        activeProbeController = null
    }
    if (runId !== probeRunId) return

    checkedProbeHosts.value = result.checkedHosts

    if (!result.ip || result.ip.toLowerCase() === primary.ip.toLowerCase()) {
        secondaryInfo.value = null
        secondaryProbeHost.value = ''
        stackState.value = 'single'
        return
    }

    secondaryProbeHost.value = result.host || ''
    secondaryInfo.value = { ip: result.ip, asn: null, organization: null, location: null }
    stackState.value = 'dual'
    secondaryLookupPending.value = true

    try {
        const details = await $fetch<SecondaryIpInfo>('/api/ip-info', { query: { ip: result.ip } })
        if (runId === probeRunId) {
            secondaryInfo.value = details
        }
    } catch {
        // Keep IP even if ASN/location enrichment fails.
    } finally {
        if (runId === probeRunId) {
            secondaryLookupPending.value = false
        }
    }
}

watch(info, (val) => {
    if (val && stackState.value === 'idle') {
        detectAlternateStack(val)
    }
}, { immediate: true })

const copySecondaryIp = async () => {
    if (!secondaryInfo.value?.ip) return
    try {
        await navigator.clipboard.writeText(secondaryInfo.value.ip)
        copiedSecondary.value = true
        if (secondaryCopyTimer) clearTimeout(secondaryCopyTimer)
        secondaryCopyTimer = setTimeout(() => {
            copiedSecondary.value = false
        }, 2000)
    } catch {
        // Ignore clipboard errors in restricted contexts.
    }
}

const recheckConnection = async () => {
    if (rechecking.value) return
    rechecking.value = true
    secondaryInfo.value = null
    secondaryProbeHost.value = ''
    stackState.value = 'idle'
    latencyStats.value = null
    pingError.value = ''
    try {
        await refresh()
        if (info.value && stackState.value === 'idle') {
            await detectAlternateStack(info.value)
        }
    } finally {
        rechecking.value = false
    }
}

const runPingTest = async () => {
    if (pinging.value) return
    pinging.value = true
    pingError.value = ''
    const samples: number[] = []
    try {
        for (let i = 0; i < 3; i++) {
            const start = performance.now()
            await $fetch('/api/network', { query: { t: Date.now() + i } })
            samples.push(Math.max(1, Math.round(performance.now() - start)))
        }
        const min = Math.min(...samples)
        const avg = Math.round(samples.reduce((sum, n) => sum + n, 0) / samples.length)
        latencyStats.value = { min, avg, samples }
    } catch {
        latencyStats.value = null
        pingError.value = 'Edge ping failed. Please try again.'
    } finally {
        pinging.value = false
    }
}

const copyIp = async () => {
    if (!info.value?.ip) return
    try {
        await navigator.clipboard.writeText(info.value.ip)
        copied.value = true
        if (copyTimer) clearTimeout(copyTimer)
        copyTimer = setTimeout(() => {
            copied.value = false
        }, 2000)
    } catch {
        // Ignore clipboard errors in restricted contexts.
    }
}

onUnmounted(() => {
    probeRunId++
    abortActiveProbe()
    if (copyTimer) clearTimeout(copyTimer)
    if (secondaryCopyTimer) clearTimeout(secondaryCopyTimer)
})
</script>
