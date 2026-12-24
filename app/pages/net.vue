<template>
    <div class="p-6">
        <PageHeader
            title="Network Info"
            description="Your live connection details as seen from the Cloudflare edge." />

        <div class="max-w-3xl mx-auto mb-16">
            <div v-if="pending" class="bg-surface border border-border rounded-xl p-6 animate-pulse space-y-4">
                <div class="h-6 w-1/3 bg-muted/20 rounded" />
                <div class="h-10 w-2/3 bg-muted/20 rounded" />
                <div class="grid grid-cols-2 gap-4 pt-4">
                    <div v-for="n in 4" :key="n" class="h-16 bg-muted/20 rounded-lg" />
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
                    <div class="p-6 border-b border-border flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                        <div class="min-w-0">
                            <div class="flex flex-wrap items-center gap-2 mb-1.5">
                                <span class="text-xs font-mono uppercase tracking-wider text-muted">
                                    {{ info.ipVersion === 'IPv6' ? 'Primary · IPv6 Address' : 'Primary · IPv4 Address' }}
                                </span>
                                <span
                                    :class="[
                                        'text-xs font-mono font-bold px-2 py-0.5 rounded-full border',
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
                                        'text-xs font-mono font-bold px-2 py-0.5 rounded-full border',
                                        stackState === 'dual'
                                            ? 'bg-emerald-500/10 border-emerald-500/40 text-emerald-700 dark:text-emerald-400'
                                            : 'border-border text-muted',
                                    ]">
                                    {{ stackBadgeLabel }}
                                </span>
                            </div>
                            <p class="text-xl sm:text-2xl font-mono font-bold text-fg break-all">
                                {{ info.ip }}
                            </p>
                        </div>
                        <div class="flex items-center gap-2 shrink-0">
                            <button
                                type="button"
                                :disabled="pinging"
                                class="border border-border text-fg px-4 py-2 rounded-lg hover:bg-fg/5 transition-colors text-sm font-semibold cursor-pointer inline-flex items-center justify-center gap-2 disabled:opacity-50"
                                @click="runPingTest">
                                <Icon name="heroicons:signal" size="16" aria-hidden="true" />
                                <span>{{ pinging ? 'Pinging...' : 'Ping Edge' }}</span>
                            </button>
                            <button
                                type="button"
                                class="bg-inverse-bg text-inverse-fg px-4 py-2 rounded-lg hover:opacity-80 transition-opacity text-sm font-semibold cursor-pointer inline-flex items-center justify-center gap-2"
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
                    <div class="p-6 border-b border-border flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                        <div class="min-w-0">
                            <div class="flex items-center gap-2 mb-1.5">
                                <span class="text-xs font-mono uppercase tracking-wider text-muted">
                                    Secondary · {{ secondaryLabel }} Address
                                </span>
                                <span class="text-xs font-mono font-bold px-2 py-0.5 rounded-full border border-border text-muted">
                                    {{ secondaryLabel }}
                                </span>
                            </div>
                            <p class="text-xl sm:text-2xl font-mono font-bold text-fg break-all">
                                {{ secondaryInfo.ip }}
                            </p>
                        </div>
                        <button
                            type="button"
                            class="border border-border text-fg px-4 py-2 rounded-lg hover:bg-fg/5 transition-colors text-sm font-semibold cursor-pointer shrink-0 inline-flex items-center justify-center gap-2"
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
        </div>
    </div>
</template>

<script setup lang="ts">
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
    description: 'Inspect your live IPv4/IPv6 connection, ASN, TLS version, and Cloudflare edge PoP on rizkyfauzan.id.',
    ogTitle: 'Network Info — rizkyfauzan.id',
    ogDescription: 'Live IPv4/IPv6, ASN, and Cloudflare edge telemetry for your connection.',
})

usePageOgImage('net', 'Network Info — IPv6 & Edge Inspector')
usePageBreadcrumb('Network Info', '/net')

const { data: info, pending, error } = await useFetch<NetworkInfo>('/api/network', {
    server: false,
})

interface SecondaryIpInfo {
    ip: string
    asn: string | null
    organization: string | null
    location: string | null
}

const IPV4_RE = /^(?:\d{1,3}\.){3}\d{1,3}$/
const IPV6_RE = /^[0-9a-f:]+$/i

const STACK_PROBES = {
    IPv4: [
        { host: 'ipv4.icanhazip.com', url: 'https://ipv4.icanhazip.com', format: 'text' as const },
        { host: 'api4.ipify.org', url: 'https://api4.ipify.org?format=json', format: 'json' as const },
    ],
    IPv6: [
        { host: 'ipv6.icanhazip.com', url: 'https://ipv6.icanhazip.com', format: 'text' as const },
        { host: 'api6.ipify.org', url: 'https://api6.ipify.org?format=json', format: 'json' as const },
    ],
}

const isValidIpForFamily = (value: string, family: 'IPv4' | 'IPv6'): boolean => {
    if (family === 'IPv4') {
        if (!IPV4_RE.test(value)) return false
        return value.split('.').every(octet => Number(octet) <= 255)
    }
    return value.includes(':') && IPV6_RE.test(value)
}

const copied = ref(false)
const copiedSecondary = ref(false)
const secondaryInfo = ref<SecondaryIpInfo | null>(null)
const secondaryLabel = ref<'IPv4' | 'IPv6'>('IPv4')
const secondaryLookupPending = ref(false)
const stackState = ref<'idle' | 'checking' | 'dual' | 'single' | 'local'>('idle')
const activeProbeHost = ref('')
const checkedProbeHosts = ref<string[]>([])
const pinging = ref(false)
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

const fetchProbeIp = async (
    probe: { url: string; format: 'json' | 'text' },
    family: 'IPv4' | 'IPv6',
    controller: AbortController,
): Promise<string> => {
    const timer = setTimeout(() => controller.abort(), 3000)
    try {
        const res = await fetch(probe.url, { signal: controller.signal, cache: 'no-store' })
        if (!res.ok) throw new Error(`HTTP ${res.status}`)
        const raw = probe.format === 'json'
            ? ((await res.json() as { ip?: unknown })?.ip)
            : await res.text()
        const ip = typeof raw === 'string' ? raw.trim() : ''
        if (!isValidIpForFamily(ip, family)) throw new Error('Invalid IP response')
        return ip
    } finally {
        clearTimeout(timer)
    }
}

const detectAlternateStack = async (primary: NetworkInfo) => {
    abortActiveProbe()
    const runId = ++probeRunId

    if (primary.ipVersion === 'local') {
        stackState.value = 'local'
        return
    }

    const family: 'IPv4' | 'IPv6' = primary.ipVersion === 'IPv6' ? 'IPv4' : 'IPv6'
    secondaryLabel.value = family
    stackState.value = 'checking'
    checkedProbeHosts.value = []

    let detectedIp: string | null = null
    for (const probe of STACK_PROBES[family]) {
        if (runId !== probeRunId) return
        activeProbeHost.value = probe.host
        checkedProbeHosts.value.push(probe.host)
        const controller = new AbortController()
        activeProbeController = controller
        try {
            detectedIp = await fetchProbeIp(probe, family, controller)
            break
        } catch {
            // Try fallback probe on error, block, or timeout.
        } finally {
            if (activeProbeController === controller) {
                activeProbeController = null
            }
        }
    }

    if (runId !== probeRunId) return

    if (!detectedIp || detectedIp.toLowerCase() === primary.ip.toLowerCase()) {
        stackState.value = 'single'
        return
    }

    secondaryInfo.value = { ip: detectedIp, asn: null, organization: null, location: null }
    stackState.value = 'dual'
    secondaryLookupPending.value = true

    try {
        const details = await $fetch<SecondaryIpInfo>('/api/ip-info', { query: { ip: detectedIp } })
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

const runPingTest = async () => {
    if (pinging.value) return
    pinging.value = true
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
