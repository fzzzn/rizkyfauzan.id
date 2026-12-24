<template>
    <div class="space-y-4">
        <form class="flex flex-col sm:flex-row gap-2.5" @submit.prevent="runDnsLookup">
            <label for="dns-domain" class="sr-only">Domain name or IP address for PTR</label>
            <input
                id="dns-domain"
                v-model="dnsDomain"
                type="text"
                :placeholder="dnsType === 'PTR' ? '1.1.1.1 or 1.0.0.1.in-addr.arpa' : 'rizkyfauzan.id'"
                autocomplete="off"
                autocapitalize="off"
                spellcheck="false"
                class="flex-1 min-w-0 px-3 py-2 min-h-[44px] rounded-lg border border-border bg-bg text-fg placeholder:text-muted font-mono text-sm focus:outline-none focus:ring-2 focus:ring-inverse-bg">
            <label for="dns-type" class="sr-only">Record type</label>
            <select
                id="dns-type"
                v-model="dnsType"
                class="px-3 py-2 min-h-[44px] rounded-lg border border-border bg-bg text-fg font-mono text-sm cursor-pointer focus:outline-none focus:ring-2 focus:ring-inverse-bg">
                <option v-for="t in DNS_TYPES" :key="t" :value="t">{{ t }}</option>
            </select>
            <button
                type="submit"
                :disabled="dnsLoading || !dnsDomain.trim()"
                class="bg-inverse-bg text-inverse-fg px-5 py-2 min-h-[44px] rounded-lg hover:opacity-80 transition-opacity text-sm font-semibold cursor-pointer disabled:opacity-50 shrink-0">
                {{ dnsLoading ? 'Looking up...' : 'Lookup' }}
            </button>
        </form>

        <div v-if="dnsError" role="alert" class="p-3 rounded-lg border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/40 text-sm text-red-700 dark:text-red-300">
            {{ dnsError }}
        </div>

        <div v-else-if="dnsResult" class="space-y-3">
            <div class="flex flex-wrap items-center justify-between gap-2">
                <div class="flex flex-wrap items-center gap-2 text-xs font-mono">
                    <span class="text-fg font-bold break-all">{{ dnsResult.name }} ({{ dnsResult.type }})</span>
                    <span class="px-2 py-0.5 rounded-full border border-border text-muted whitespace-nowrap">
                        {{ getDnsStatusLabel(dnsResult.status) }}
                    </span>
                    <span
                        v-if="dnsResult.flags?.ad"
                        class="px-2 py-0.5 rounded-full border border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 font-bold whitespace-nowrap">
                        DNSSEC Verified (AD)
                    </span>
                    <span
                        v-if="dnsResult.flags?.tc"
                        class="px-2 py-0.5 rounded-full border border-amber-500/40 bg-amber-500/10 text-amber-800 dark:text-amber-300 font-bold whitespace-nowrap">
                        Truncated (TC)
                    </span>
                    <span class="text-muted whitespace-nowrap">{{ dnsResult.answers.length }} answer{{ dnsResult.answers.length === 1 ? '' : 's' }}</span>
                    <span v-if="dnsLatencyMs !== null" class="text-muted whitespace-nowrap">· {{ dnsLatencyMs }} ms</span>
                </div>
                <button
                    type="button"
                    class="text-xs font-mono text-muted hover:text-fg border border-border rounded-md px-2.5 py-1.5 min-h-[44px] sm:min-h-0 cursor-pointer transition-colors"
                    @click="copyJson">
                    {{ copiedJson ? 'Copied JSON' : 'Copy JSON' }}
                </button>
            </div>

            <div v-if="dnsResult.answers.length" class="overflow-x-auto border border-border rounded-lg">
                <table class="w-full text-left font-mono text-xs sm:text-sm">
                    <thead class="bg-bg/70 text-muted border-b border-border">
                        <tr>
                            <th class="px-3 py-2 font-semibold">Name</th>
                            <th class="px-3 py-2 font-semibold">TTL</th>
                            <th class="px-3 py-2 font-semibold">Type</th>
                            <th class="px-3 py-2 font-semibold">Value</th>
                        </tr>
                    </thead>
                    <tbody class="divide-y divide-border">
                        <tr v-for="(rec, idx) in dnsResult.answers" :key="`ans-${idx}`">
                            <td class="px-3 py-2 text-fg break-all">{{ rec.name }}</td>
                            <td class="px-3 py-2 text-muted whitespace-nowrap">{{ rec.TTL }}</td>
                            <td class="px-3 py-2 text-fg whitespace-nowrap">{{ dnsTypeLabel(rec.type) }}</td>
                            <td class="px-3 py-2 text-secondary break-all">{{ rec.data }}</td>
                        </tr>
                    </tbody>
                </table>
            </div>
            <p v-else class="text-sm text-muted">
                No {{ dnsResult.type }} records returned for {{ dnsResult.name }}.
            </p>

            <div v-if="dnsResult.authority?.length" class="space-y-1.5">
                <p class="text-xs font-mono uppercase tracking-wider text-muted">Authority</p>
                <div class="overflow-x-auto border border-border rounded-lg">
                    <table class="w-full text-left font-mono text-xs sm:text-sm">
                        <tbody class="divide-y divide-border">
                            <tr v-for="(rec, idx) in dnsResult.authority" :key="`auth-${idx}`">
                                <td class="px-3 py-2 text-fg break-all">{{ rec.name }}</td>
                                <td class="px-3 py-2 text-muted whitespace-nowrap">{{ rec.TTL }}</td>
                                <td class="px-3 py-2 text-fg whitespace-nowrap">{{ dnsTypeLabel(rec.type) }}</td>
                                <td class="px-3 py-2 text-secondary break-all">{{ rec.data }}</td>
                            </tr>
                        </tbody>
                    </table>
                </div>
            </div>

            <details class="border border-border rounded-lg bg-bg/40">
                <summary class="px-3 py-2 text-xs font-mono text-muted hover:text-fg cursor-pointer select-none">
                    Raw DNS JSON
                </summary>
                <pre class="p-3 pt-0 text-xs font-mono text-secondary overflow-x-auto">{{ JSON.stringify(dnsResult, null, 2) }}</pre>
            </details>
        </div>

        <p v-else class="text-xs text-muted">
            Queries Cloudflare DNS-over-HTTPS via <code>/api/dns</code>. Select <code>PTR</code> and enter an IPv4 or IPv6 address to auto-convert it to reverse DNS format.
        </p>
    </div>
</template>

<script setup lang="ts">
import { DNS_TYPE_NAMES, DNS_TYPES } from '~/utils/terminal'
import { getDnsStatusLabel } from '~/utils/network-format'
import { toPtrDomain } from '~/utils/network-tools'

interface DnsRecord {
    name: string
    type: number
    TTL: number
    data: string
}

interface DnsLookupResponse {
    name: string
    type: string
    status: number
    flags?: {
        tc: boolean
        rd: boolean
        ra: boolean
        ad: boolean
        cd: boolean
    }
    answers: DnsRecord[]
    authority?: DnsRecord[]
}

const dnsDomain = ref('rizkyfauzan.id')
const dnsType = ref('A')
const dnsLoading = ref(false)
const dnsError = ref('')
const dnsResult = ref<DnsLookupResponse | null>(null)
const dnsLatencyMs = ref<number | null>(null)
const copiedJson = ref(false)
let copyTimer: ReturnType<typeof setTimeout> | null = null

const dnsTypeLabel = (type: number) => DNS_TYPE_NAMES[type] || `TYPE${type}`

const runDnsLookup = async () => {
    const raw = dnsDomain.value.trim()
    if (!raw || dnsLoading.value) return
    const queryName = dnsType.value === 'PTR' ? (toPtrDomain(raw) || raw) : raw
    dnsLoading.value = true
    dnsError.value = ''
    dnsResult.value = null
    dnsLatencyMs.value = null
    const start = performance.now()
    try {
        dnsResult.value = await $fetch<DnsLookupResponse>('/api/dns', {
            query: { name: queryName, type: dnsType.value },
        })
        dnsLatencyMs.value = Math.max(1, Math.round(performance.now() - start))
    } catch (err) {
        dnsError.value = (err as { data?: { statusMessage?: string } })?.data?.statusMessage || 'DNS lookup failed.'
    } finally {
        dnsLoading.value = false
    }
}

const copyJson = async () => {
    if (!dnsResult.value) return
    try {
        await navigator.clipboard.writeText(JSON.stringify(dnsResult.value, null, 2))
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