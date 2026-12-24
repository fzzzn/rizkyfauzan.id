<template>
    <div class="space-y-4">
        <form class="flex flex-col sm:flex-row gap-2.5" @submit.prevent="runCheck">
            <label for="headers-url" class="sr-only">Target URL</label>
            <input
                id="headers-url"
                v-model="urlInput"
                type="text"
                placeholder="https://rizkyfauzan.id"
                autocomplete="off"
                autocapitalize="off"
                spellcheck="false"
                class="flex-1 min-w-0 px-3 py-2 min-h-[44px] rounded-lg border border-border bg-bg text-fg placeholder:text-muted font-mono text-sm focus:outline-none focus:ring-2 focus:ring-inverse-bg">
            <button
                type="submit"
                :disabled="loading || !urlInput.trim()"
                class="bg-inverse-bg text-inverse-fg px-5 py-2 min-h-[44px] rounded-lg hover:opacity-80 transition-opacity text-sm font-semibold cursor-pointer disabled:opacity-50 shrink-0">
                {{ loading ? 'Checking...' : 'Inspect' }}
            </button>
        </form>

        <div v-if="errorMsg" role="alert" class="p-3 rounded-lg border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/40 text-sm text-red-700 dark:text-red-300">
            {{ errorMsg }}
        </div>

        <div v-else-if="result" class="space-y-4">
            <!-- Summary -->
            <div class="p-4 rounded-lg border border-border bg-bg/40 flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
                <div class="min-w-0 space-y-1.5">
                    <div class="flex flex-wrap items-center gap-2 text-xs font-mono">
                        <span :class="['font-bold px-2 py-0.5 rounded-full border whitespace-nowrap', statusBadgeClass(finalStatus)]">
                            HTTP {{ finalStatus }}
                        </span>
                        <span class="px-2 py-0.5 rounded-full border border-border text-muted whitespace-nowrap">
                            {{ result.redirectCount }} redirect{{ result.redirectCount === 1 ? '' : 's' }}
                        </span>
                        <span class="text-muted whitespace-nowrap">
                            {{ securityScore }}/{{ result.securityHeaders.length }} security headers
                        </span>
                    </div>
                    <p class="text-xs sm:text-sm font-mono font-bold text-fg break-all">
                        {{ result.finalUrl }}
                    </p>
                </div>
                <button
                    type="button"
                    class="text-xs font-mono text-muted hover:text-fg border border-border rounded-md px-3 py-1.5 min-h-[44px] sm:min-h-0 cursor-pointer transition-colors shrink-0"
                    @click="copyJson">
                    {{ copiedJson ? 'Copied JSON' : 'Copy JSON' }}
                </button>
            </div>

            <!-- Security Headers Checklist -->
            <div class="p-3.5 rounded-lg border border-border bg-bg/40 space-y-2.5">
                <p class="text-xs font-mono uppercase tracking-wider text-muted">Final Response Security Headers</p>
                <ul class="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <li
                        v-for="item in result.securityHeaders"
                        :key="item.name"
                        class="flex items-center justify-between gap-2 px-3 py-2 rounded-md border border-border bg-surface text-xs font-mono">
                        <span class="text-fg truncate" :title="item.name">{{ item.label }}</span>
                        <span
                            :class="[
                                'font-bold px-2 py-0.5 rounded-full border shrink-0',
                                item.present
                                    ? 'bg-emerald-500/10 border-emerald-500/40 text-emerald-700 dark:text-emerald-400'
                                    : 'border-border text-muted',
                            ]">
                            {{ item.present ? 'Present' : 'Missing' }}
                        </span>
                    </li>
                </ul>
            </div>

            <!-- Redirect Chain & Headers -->
            <div class="space-y-3">
                <p class="text-xs font-mono uppercase tracking-wider text-muted">
                    Redirect Chain ({{ result.hops.length }} hop{{ result.hops.length === 1 ? '' : 's' }})
                </p>
                <div
                    v-for="(hop, idx) in result.hops"
                    :key="`hop-${idx}-${hop.url}`"
                    class="border border-border rounded-lg overflow-hidden bg-bg/30">
                    <div class="p-3.5 border-b border-border bg-bg/50 space-y-1.5">
                        <div class="flex flex-wrap items-center gap-2 text-xs font-mono">
                            <span class="text-muted">Hop {{ idx + 1 }}</span>
                            <span :class="['font-bold px-2 py-0.5 rounded-full border whitespace-nowrap', statusBadgeClass(hop.status)]">
                                {{ hop.status }}{{ hop.statusText ? ` ${hop.statusText}` : '' }}
                            </span>
                            <span class="text-muted">{{ hop.method }}</span>
                            <span class="text-muted">· {{ hop.latencyMs }} ms</span>
                        </div>
                        <p class="text-xs font-mono text-fg break-all">{{ hop.url }}</p>
                        <p v-if="hop.location" class="text-xs font-mono text-muted break-all">
                            Location → <span class="text-secondary">{{ hop.location }}</span>
                        </p>
                    </div>
                    <div v-if="hop.headers.length" class="overflow-x-auto">
                        <table class="w-full text-left font-mono text-xs">
                            <tbody class="divide-y divide-border">
                                <tr v-for="(header, hIdx) in hop.headers" :key="`h-${idx}-${hIdx}`">
                                    <th scope="row" class="px-3 py-1.5 font-semibold text-fg whitespace-nowrap align-top">
                                        {{ header.name }}
                                    </th>
                                    <td class="px-3 py-1.5 text-secondary break-all">
                                        {{ header.value }}
                                    </td>
                                </tr>
                            </tbody>
                        </table>
                    </div>
                    <p v-else class="p-3 text-xs text-muted">No headers returned.</p>
                </div>
            </div>
        </div>

        <p v-else class="text-xs text-muted">
            Follows up to 6 redirects via <code>/api/headers</code> (HEAD with GET fallback). Public HTTP/HTTPS hosts on ports 80/443 only; private/reserved IPs are blocked via DNS pre-check, and <code>set-cookie</code> values are redacted.
        </p>
    </div>
</template>

<script setup lang="ts">
import { normalizeHttpTarget } from '~/utils/network-tools'

interface HttpHeaderEntry {
    name: string
    value: string
}

interface HttpHop {
    url: string
    status: number
    statusText: string
    method: 'HEAD' | 'GET'
    latencyMs: number
    location: string | null
    headers: HttpHeaderEntry[]
}

interface SecurityHeaderCheck {
    name: string
    label: string
    present: boolean
    value: string | null
}

interface HeadersCheckResult {
    inputUrl: string
    finalUrl: string
    redirectCount: number
    hops: HttpHop[]
    securityHeaders: SecurityHeaderCheck[]
}

const urlInput = ref('rizkyfauzan.id')
const loading = ref(false)
const errorMsg = ref('')
const result = ref<HeadersCheckResult | null>(null)
const copiedJson = ref(false)
let copyTimer: ReturnType<typeof setTimeout> | null = null

const finalStatus = computed(() => result.value?.hops[result.value.hops.length - 1]?.status ?? 0)
const securityScore = computed(() => result.value?.securityHeaders.filter(h => h.present).length ?? 0)

const statusBadgeClass = (status: number) => {
    if (status >= 200 && status < 300) {
        return 'bg-emerald-500/10 border-emerald-500/40 text-emerald-700 dark:text-emerald-400'
    }
    if (status >= 300 && status < 400) {
        return 'bg-amber-500/10 border-amber-500/40 text-amber-800 dark:text-amber-300'
    }
    if (status >= 400) {
        return 'bg-red-500/10 border-red-500/40 text-red-700 dark:text-red-400'
    }
    return 'border-border text-muted'
}

const runCheck = async () => {
    const raw = urlInput.value.trim()
    if (!raw || loading.value) return
    const normalized = normalizeHttpTarget(raw)
    if (!normalized) {
        result.value = null
        errorMsg.value = 'Enter a valid http:// or https:// URL on port 80 or 443 without credentials.'
        return
    }
    loading.value = true
    errorMsg.value = ''
    result.value = null
    try {
        result.value = await $fetch<HeadersCheckResult>('/api/headers', {
            query: { url: normalized },
        })
    } catch (err) {
        errorMsg.value = (err as { data?: { statusMessage?: string } })?.data?.statusMessage || 'Header inspection failed.'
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