<template>
    <div class="space-y-4">
        <!-- Search bar -->
        <form class="flex flex-col sm:flex-row gap-2.5" @submit.prevent="submitSearch">
            <label :for="inputId" class="sr-only">IP address, CIDR prefix, or ASN</label>
            <input
                :id="inputId"
                v-model="queryInput"
                type="text"
                placeholder="AS13335, 1.1.1.0/24, 2606:4700:4700::/48, or 1.1.1.1"
                autocomplete="off"
                autocapitalize="off"
                spellcheck="false"
                class="flex-1 min-w-0 px-3 py-2 min-h-[44px] rounded-lg border border-border bg-bg text-fg placeholder:text-muted font-mono text-sm focus:outline-none focus:ring-2 focus:ring-inverse-bg">
            <button
                type="button"
                :disabled="loadingMyIp || loading"
                class="border border-border text-fg px-4 py-2 min-h-[44px] rounded-lg hover:bg-fg/5 transition-colors text-sm font-semibold cursor-pointer disabled:opacity-50 shrink-0"
                @click="lookupMyIp">
                {{ loadingMyIp ? 'Detecting...' : 'My IP' }}
            </button>
            <button
                type="submit"
                :disabled="loading || !queryInput.trim()"
                class="bg-inverse-bg text-inverse-fg px-5 py-2 min-h-[44px] rounded-lg hover:opacity-80 transition-opacity text-sm font-semibold cursor-pointer disabled:opacity-50 shrink-0">
                {{ loading ? 'Querying...' : 'Lookup' }}
            </button>
        </form>

        <!-- Presets & compact expand link -->
        <div class="flex flex-wrap items-center justify-between gap-2">
            <div class="flex flex-wrap items-center gap-1.5">
                <button
                    v-for="preset in presets"
                    :key="preset"
                    type="button"
                    class="px-2.5 py-1.5 min-h-[44px] sm:min-h-0 rounded-lg border border-border bg-bg/60 hover:bg-fg/5 text-xs font-mono text-secondary hover:text-fg transition-colors cursor-pointer"
                    @click="selectQuery(preset)">
                    {{ preset }}
                </button>
            </div>
            <NuxtLink
                v-if="compact"
                :to="activeQuery ? { path: '/bgp', query: { q: activeQuery } } : '/bgp'"
                class="text-xs font-mono font-semibold text-fg underline underline-offset-4 hover:text-muted shrink-0">
                Full /bgp view →
            </NuxtLink>
        </div>

        <!-- Recent History -->
        <div v-if="recentQueries.length" class="flex flex-wrap items-center gap-1.5 text-xs font-mono">
            <span class="text-muted">Recent:</span>
            <button
                v-for="item in recentQueries"
                :key="item"
                type="button"
                class="px-2 py-0.5 rounded border border-border text-secondary hover:text-fg hover:bg-fg/5 transition-colors cursor-pointer"
                @click="selectQuery(item)">
                {{ item }}
            </button>
        </div>

        <!-- Error -->
        <div v-if="errorMsg" role="alert" class="p-3 rounded-lg border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/40 text-sm text-red-700 dark:text-red-300">
            {{ errorMsg }}
        </div>

        <!-- Loading -->
        <div v-else-if="loading" class="p-6 rounded-xl border border-border bg-bg/40 animate-pulse space-y-3">
            <div class="h-5 w-48 bg-muted/20 rounded" />
            <div class="h-8 w-64 max-w-full bg-muted/20 rounded" />
            <div class="grid grid-cols-2 sm:grid-cols-3 gap-2 pt-2">
                <div v-for="n in 6" :key="n" class="h-14 bg-muted/20 rounded-lg" />
            </div>
        </div>

        <!-- ASN View -->
        <BgpAsnView
            v-else-if="result && result.kind === 'asn'"
            :data="result"
            :latency-ms="latencyMs"
            :copied-json="copiedJson"
            @select="selectQuery"
            @copy-json="copyJson"
            @retry="selectQuery(activeQuery)" />

        <!-- Prefix / IP View -->
        <BgpPrefixView
            v-else-if="result"
            :data="result"
            :latency-ms="latencyMs"
            :copied-json="copiedJson"
            @select="selectQuery"
            @copy-json="copyJson" />

        <!-- Empty State -->
        <div v-else class="p-5 rounded-xl border border-border bg-bg/40 text-xs text-muted space-y-1.5">
            <p class="font-semibold text-fg">RIPEstat + PeeringDB BGP Explorer</p>
            <p>
                Query any public IP, CIDR prefix, or ASN. Click any origin ASN, upstream/downstream neighbour, related prefix, or AS path hop to drill through the routing table.
            </p>
        </div>
    </div>
</template>

<script setup lang="ts">
import type { BgpLookupResult } from '~~/shared/utils/bgp'
import BgpAsnView from '~/components/bgp/BgpAsnView.vue'
import BgpPrefixView from '~/components/bgp/BgpPrefixView.vue'
import { classifyBgpQuery } from '~/utils/bgp-format'

const props = withDefaults(defineProps<{
    initialQuery?: string
    compact?: boolean
    syncRoute?: boolean
}>(), {
    initialQuery: '',
    compact: false,
    syncRoute: false,
})

const HISTORY_KEY = 'bgp-explorer-history-v1'
const presets = ['AS13335', '1.1.1.1', '2606:4700:4700::/48', 'AS7713', 'AS15169']
const inputId = computed(() => props.compact ? 'bgp-query-compact' : 'bgp-query-full')

const route = useRoute()
const router = useRouter()

const queryInput = ref(props.initialQuery)
const activeQuery = ref('')
const loading = ref(false)
const loadingMyIp = ref(false)
const errorMsg = ref('')
const result = ref<BgpLookupResult | null>(null)
const latencyMs = ref<number | null>(null)
const copiedJson = ref(false)
const recentQueries = ref<string[]>([])

let copyTimer: ReturnType<typeof setTimeout> | null = null
let runSeq = 0

const recordHistory = (q: string) => {
    const normalized = q.trim()
    if (!normalized) return
    const next = [normalized, ...recentQueries.value.filter(item => item.toLowerCase() !== normalized.toLowerCase())].slice(0, 6)
    recentQueries.value = next
    try {
        localStorage.setItem(HISTORY_KEY, JSON.stringify(next))
    } catch {
        // Ignore storage errors.
    }
}

const runLookup = async (raw: string, updateRoute = true) => {
    const trimmed = raw.trim()
    if (!trimmed) return

    const kind = classifyBgpQuery(trimmed)
    if (kind === 'invalid') {
        errorMsg.value = 'Enter a valid public IP, CIDR prefix (e.g. 1.1.1.0/24), or ASN (e.g. AS13335).'
        result.value = null
        return
    }

    queryInput.value = trimmed
    activeQuery.value = trimmed
    if (props.syncRoute && updateRoute && route.query.q !== trimmed) {
        router.push({ query: { ...route.query, q: trimmed } })
    }

    const seq = ++runSeq
    loading.value = true
    errorMsg.value = ''
    result.value = null
    latencyMs.value = null
    const start = performance.now()
    try {
        const res = await $fetch<BgpLookupResult>('/api/bgp', {
            query: { query: trimmed, view: 'overview' },
        })
        if (seq !== runSeq) return
        result.value = res
        latencyMs.value = Math.max(1, Math.round(performance.now() - start))
        recordHistory(res.kind === 'asn' ? res.asn : (res.prefix || trimmed))
    } catch (err) {
        if (seq !== runSeq) return
        errorMsg.value = (err as { data?: { statusMessage?: string } })?.data?.statusMessage || 'BGP lookup failed.'
    } finally {
        if (seq === runSeq) {
            loading.value = false
        }
    }
}

const submitSearch = () => runLookup(queryInput.value, true)
const selectQuery = (q: string) => runLookup(q, true)

const lookupMyIp = async () => {
    if (loadingMyIp.value) return
    loadingMyIp.value = true
    errorMsg.value = ''
    try {
        const data = await $fetch<{ ip: string; ipVersion: 'IPv4' | 'IPv6' | 'local' }>('/api/network')
        if (data.ipVersion === 'local' || !data.ip) {
            errorMsg.value = 'Local development connection does not have a public IP.'
            return
        }
        await runLookup(data.ip, true)
    } catch {
        errorMsg.value = 'Could not detect your current IP address.'
    } finally {
        loadingMyIp.value = false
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

onMounted(() => {
    try {
        const saved = JSON.parse(localStorage.getItem(HISTORY_KEY) || '[]')
        if (Array.isArray(saved)) {
            recentQueries.value = saved.filter((v): v is string => typeof v === 'string').slice(0, 6)
        }
    } catch {
        // Ignore malformed storage.
    }
    if (props.initialQuery.trim()) {
        runLookup(props.initialQuery, false)
    }
})

watch(() => props.initialQuery, (val) => {
    const trimmed = val.trim()
    if (props.syncRoute && trimmed && trimmed !== activeQuery.value) {
        runLookup(trimmed, false)
    }
})

onUnmounted(() => {
    runSeq++
    if (copyTimer) clearTimeout(copyTimer)
})
</script>