<template>
    <div class="space-y-4">
        <form class="flex flex-col sm:flex-row gap-2.5" @submit.prevent="runLookup">
            <label for="bgp-query" class="sr-only">IP address, CIDR prefix, or ASN</label>
            <input
                id="bgp-query"
                v-model="queryInput"
                type="text"
                placeholder="1.1.1.1, 2606:4700:4700::/48, or AS13335"
                autocomplete="off"
                autocapitalize="off"
                spellcheck="false"
                class="flex-1 min-w-0 px-3 py-2 min-h-[44px] rounded-lg border border-border bg-bg text-fg placeholder:text-muted font-mono text-sm focus:outline-none focus:ring-2 focus:ring-inverse-bg">
            <button
                type="submit"
                :disabled="loading || !queryInput.trim()"
                class="bg-inverse-bg text-inverse-fg px-5 py-2 min-h-[44px] rounded-lg hover:opacity-80 transition-opacity text-sm font-semibold cursor-pointer disabled:opacity-50 shrink-0">
                {{ loading ? 'Querying...' : 'Lookup' }}
            </button>
        </form>

        <div class="flex flex-wrap gap-2">
            <button
                v-for="preset in presets"
                :key="preset"
                type="button"
                class="px-3 py-1.5 min-h-[44px] sm:min-h-0 rounded-lg border border-border bg-bg/60 hover:bg-fg/5 text-xs font-mono text-secondary hover:text-fg transition-colors cursor-pointer"
                @click="selectPreset(preset)">
                {{ preset }}
            </button>
        </div>

        <div v-if="errorMsg" role="alert" class="p-3 rounded-lg border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/40 text-sm text-red-700 dark:text-red-300">
            {{ errorMsg }}
        </div>

        <!-- IP / Prefix Result -->
        <div v-else-if="result && result.kind !== 'asn'" class="space-y-4">
            <div class="p-4 rounded-lg border border-border bg-bg/40 flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
                <div class="min-w-0 space-y-1.5">
                    <div class="flex flex-wrap items-center gap-2 text-xs font-mono">
                        <span
                            :class="[
                                'font-bold px-2 py-0.5 rounded-full border whitespace-nowrap',
                                result.announced
                                    ? 'bg-emerald-500/10 border-emerald-500/40 text-emerald-700 dark:text-emerald-400'
                                    : 'border-border text-muted',
                            ]">
                            {{ result.announced ? 'Announced' : 'Not Announced' }}
                        </span>
                        <span v-if="result.isLessSpecific" class="px-2 py-0.5 rounded-full border border-border text-muted whitespace-nowrap">
                            Covering Prefix
                        </span>
                        <span v-if="latencyMs !== null" class="text-muted whitespace-nowrap">{{ latencyMs }} ms</span>
                    </div>
                    <p class="text-base sm:text-xl font-mono font-bold text-fg tabular-nums break-all">
                        {{ result.prefix || result.query }}
                    </p>
                </div>
                <button
                    type="button"
                    class="text-xs font-mono text-muted hover:text-fg border border-border rounded-md px-3 py-1.5 min-h-[44px] sm:min-h-0 cursor-pointer transition-colors shrink-0"
                    @click="copyJson">
                    {{ copiedJson ? 'Copied JSON' : 'Copy JSON' }}
                </button>
            </div>

            <div class="p-3.5 rounded-lg border border-border bg-bg/40 space-y-2">
                <p class="text-xs font-mono uppercase tracking-wider text-muted">
                    Origin ASN{{ result.origins.length === 1 ? '' : 's' }} ({{ result.origins.length }})
                </p>
                <div v-if="result.origins.length" class="space-y-1.5">
                    <div
                        v-for="origin in result.origins"
                        :key="origin.asn"
                        class="flex flex-wrap items-baseline gap-2 text-sm">
                        <span class="font-mono font-bold text-fg">{{ origin.asn }}</span>
                        <span class="text-secondary">{{ origin.holder || 'Holder unavailable' }}</span>
                    </div>
                </div>
                <p v-else class="text-xs text-muted">No active BGP origin ASN observed for this prefix.</p>
            </div>

            <div v-if="result.rpki.length" class="p-3.5 rounded-lg border border-border bg-bg/40 space-y-2.5">
                <p class="text-xs font-mono uppercase tracking-wider text-muted">RPKI Validation</p>
                <div class="space-y-2">
                    <div
                        v-for="entry in result.rpki"
                        :key="`${entry.asn}-${entry.prefix}`"
                        class="p-3 rounded-md border border-border bg-surface space-y-2">
                        <div class="flex flex-wrap items-center justify-between gap-2 text-xs font-mono">
                            <span class="text-fg font-bold break-all">{{ entry.asn }} · {{ entry.prefix }}</span>
                            <span :class="['font-bold uppercase px-2 py-0.5 rounded-full border whitespace-nowrap', rpkiBadgeClass(entry.status)]">
                                {{ entry.status.replace(/_/g, ' ') }}
                            </span>
                        </div>
                        <ul v-if="entry.roas.length" class="space-y-1 text-xs font-mono text-secondary">
                            <li v-for="(roa, rIdx) in entry.roas" :key="`roa-${rIdx}`" class="break-all">
                                ROA: <span class="text-fg">{{ roa.prefix }}</span>
                                (max /{{ roa.maxLength ?? '?' }}) · origin <span class="text-fg">{{ roa.origin }}</span> · {{ roa.validity }}
                            </li>
                        </ul>
                    </div>
                </div>
            </div>
        </div>

        <!-- ASN Result -->
        <div v-else-if="result && result.kind === 'asn'" class="space-y-4">
            <div class="p-4 rounded-lg border border-border bg-bg/40 flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
                <div class="min-w-0 space-y-1.5">
                    <div class="flex flex-wrap items-center gap-2 text-xs font-mono">
                        <span
                            :class="[
                                'font-bold px-2 py-0.5 rounded-full border whitespace-nowrap',
                                result.announced
                                    ? 'bg-emerald-500/10 border-emerald-500/40 text-emerald-700 dark:text-emerald-400'
                                    : 'border-border text-muted',
                            ]">
                            {{ result.announced ? 'Announced' : 'Not Announced' }}
                        </span>
                        <span v-if="latencyMs !== null" class="text-muted whitespace-nowrap">{{ latencyMs }} ms</span>
                    </div>
                    <p class="text-base sm:text-xl font-mono font-bold text-fg">{{ result.asn }}</p>
                    <p v-if="result.holder" class="text-sm text-secondary">{{ result.holder }}</p>
                </div>
                <button
                    type="button"
                    class="text-xs font-mono text-muted hover:text-fg border border-border rounded-md px-3 py-1.5 min-h-[44px] sm:min-h-0 cursor-pointer transition-colors shrink-0"
                    @click="copyJson">
                    {{ copiedJson ? 'Copied JSON' : 'Copy JSON' }}
                </button>
            </div>

            <dl class="grid grid-cols-1 sm:grid-cols-3 gap-3 text-sm">
                <div class="p-3.5 rounded-lg border border-border bg-bg/40">
                    <dt class="text-xs font-mono uppercase tracking-wider text-muted">Total Prefixes</dt>
                    <dd class="mt-1 font-mono font-bold text-fg tabular-nums">{{ result.totalPrefixes }}</dd>
                </div>
                <div class="p-3.5 rounded-lg border border-border bg-bg/40">
                    <dt class="text-xs font-mono uppercase tracking-wider text-muted">IPv4 Prefixes</dt>
                    <dd class="mt-1 font-mono font-bold text-fg tabular-nums">{{ result.ipv4Count }}</dd>
                </div>
                <div class="p-3.5 rounded-lg border border-border bg-bg/40">
                    <dt class="text-xs font-mono uppercase tracking-wider text-muted">IPv6 Prefixes</dt>
                    <dd class="mt-1 font-mono font-bold text-fg tabular-nums">{{ result.ipv6Count }}</dd>
                </div>
            </dl>

            <div v-if="result.prefixes.length" class="p-3.5 rounded-lg border border-border bg-bg/40 space-y-2.5">
                <p class="text-xs font-mono uppercase tracking-wider text-muted">
                    Announced Prefixes ({{ result.prefixes.length }}{{ result.truncated ? ` of ${result.totalPrefixes}` : '' }})
                </p>
                <div class="flex flex-wrap gap-1.5">
                    <code
                        v-for="item in result.prefixes"
                        :key="item.prefix"
                        class="text-xs font-mono px-2.5 py-1 rounded border border-border bg-surface text-fg break-all">
                        {{ item.prefix }}
                    </code>
                </div>
            </div>
        </div>

        <p v-else class="text-xs text-muted">
            Queries live BGP routing state and RPKI ROA validation via RIPEstat (<code>/api/bgp</code>). Accepts any public IP, CIDR prefix, or ASN.
        </p>
    </div>
</template>

<script setup lang="ts">
interface BgpRpkiEntry {
    asn: string
    prefix: string
    status: string
    roas: Array<{
        origin: string
        prefix: string
        maxLength: number | null
        validity: string
    }>
}

interface BgpPrefixResult {
    kind: 'ip' | 'prefix'
    query: string
    prefix: string | null
    announced: boolean
    isLessSpecific: boolean
    origins: Array<{ asn: string; holder: string | null }>
    rpki: BgpRpkiEntry[]
}

interface BgpAsnResult {
    kind: 'asn'
    query: string
    asn: string
    holder: string | null
    announced: boolean
    totalPrefixes: number
    ipv4Count: number
    ipv6Count: number
    prefixes: Array<{ prefix: string; family: 'IPv4' | 'IPv6' }>
    truncated: boolean
}

type BgpLookupResult = BgpPrefixResult | BgpAsnResult

const presets = ['1.1.1.1', '2606:4700:4700::1111', 'AS13335']
const queryInput = ref('1.1.1.1')
const loading = ref(false)
const errorMsg = ref('')
const result = ref<BgpLookupResult | null>(null)
const latencyMs = ref<number | null>(null)
const copiedJson = ref(false)
let copyTimer: ReturnType<typeof setTimeout> | null = null

const rpkiBadgeClass = (status: string) => {
    const normalized = status.toLowerCase()
    if (normalized === 'valid') {
        return 'bg-emerald-500/10 border-emerald-500/40 text-emerald-700 dark:text-emerald-400'
    }
    if (normalized.startsWith('invalid')) {
        return 'bg-red-500/10 border-red-500/40 text-red-700 dark:text-red-400'
    }
    return 'border-border text-muted'
}

const selectPreset = (preset: string) => {
    queryInput.value = preset
    runLookup()
}

const runLookup = async () => {
    const raw = queryInput.value.trim()
    if (!raw || loading.value) return
    loading.value = true
    errorMsg.value = ''
    result.value = null
    latencyMs.value = null
    const start = performance.now()
    try {
        result.value = await $fetch<BgpLookupResult>('/api/bgp', {
            query: { query: raw },
        })
        latencyMs.value = Math.max(1, Math.round(performance.now() - start))
    } catch (err) {
        errorMsg.value = (err as { data?: { statusMessage?: string } })?.data?.statusMessage || 'BGP lookup failed.'
    } finally {
        loading.value = false
    }
}

const copyJson = async () => {
    if (!result.value) return
    try {
        await navigator.clipboard.writeText(JSON.stringify(result.value, null, 2))
        copiedJson.value = true
        if (copyTimer) clearTimeout(copyTimer)
        copyTimer = setTimeout(() => {
            copiedJson.value = false
        }, 2000)
    } catch {
        // Ignore clipboard errors in restricted contexts.
    }
}

onUnmounted(() => {
    if (copyTimer) clearTimeout(copyTimer)
})
</script>