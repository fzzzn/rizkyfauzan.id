<template>
    <div class="space-y-4">
        <form class="flex flex-col sm:flex-row gap-2.5" @submit.prevent="runLookup">
            <label for="ip-lookup-input" class="sr-only">IPv4 or IPv6 address</label>
            <input
                id="ip-lookup-input"
                v-model="ipInput"
                type="text"
                placeholder="1.1.1.1 or 2606:4700:4700::1111"
                autocomplete="off"
                autocapitalize="off"
                spellcheck="false"
                class="flex-1 min-w-0 px-3 py-2 min-h-[44px] rounded-lg border border-border bg-bg text-fg placeholder:text-muted font-mono text-sm focus:outline-none focus:ring-2 focus:ring-inverse-bg">
            <button
                type="button"
                :disabled="loadingMyIp || loading"
                class="border border-border text-fg px-4 py-2 min-h-[44px] rounded-lg hover:bg-fg/5 transition-colors text-sm font-semibold cursor-pointer disabled:opacity-50 shrink-0"
                @click="fillMyIp">
                {{ loadingMyIp ? 'Detecting...' : 'My IP' }}
            </button>
            <button
                type="submit"
                :disabled="loading || !ipInput.trim()"
                class="bg-inverse-bg text-inverse-fg px-5 py-2 min-h-[44px] rounded-lg hover:opacity-80 transition-opacity text-sm font-semibold cursor-pointer disabled:opacity-50 shrink-0">
                {{ loading ? 'Looking up...' : 'Lookup' }}
            </button>
        </form>

        <div v-if="errorMsg" role="alert" class="p-3 rounded-lg border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/40 text-sm text-red-700 dark:text-red-300">
            {{ errorMsg }}
        </div>

        <div v-else-if="result" class="space-y-3">
            <div class="p-4 rounded-lg border border-border bg-bg/40 flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
                <div class="min-w-0 space-y-1.5">
                    <div class="flex flex-wrap items-center gap-2">
                        <span class="text-xs font-mono font-bold px-2 py-0.5 rounded-full border border-border text-muted whitespace-nowrap">
                            {{ result.family }}
                        </span>
                        <span
                            :class="[
                                'text-xs font-mono font-bold px-2 py-0.5 rounded-full border whitespace-nowrap',
                                result.scope.isPublic
                                    ? 'bg-emerald-500/10 border-emerald-500/40 text-emerald-700 dark:text-emerald-400'
                                    : 'border-border text-muted',
                            ]">
                            {{ result.scope.label }}
                        </span>
                        <span v-if="latencyMs !== null" class="text-xs font-mono text-muted whitespace-nowrap">
                            {{ latencyMs }} ms
                        </span>
                    </div>
                    <p class="text-base sm:text-xl font-mono font-bold text-fg tabular-nums break-all">
                        {{ result.ip }}
                    </p>
                    <p class="text-xs text-muted">{{ result.scope.description }}</p>
                </div>
                <button
                    type="button"
                    class="text-xs font-mono text-muted hover:text-fg border border-border rounded-md px-3 py-1.5 min-h-[44px] sm:min-h-0 cursor-pointer transition-colors shrink-0"
                    @click="copyIp">
                    {{ copied ? 'Copied' : 'Copy IP' }}
                </button>
            </div>

            <dl class="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
                <div class="p-3.5 rounded-lg border border-border bg-bg/40">
                    <dt class="text-xs font-mono uppercase tracking-wider text-muted">ASN</dt>
                    <dd class="mt-1 font-mono font-bold text-fg">{{ result.asn || 'Unavailable' }}</dd>
                </div>
                <div class="p-3.5 rounded-lg border border-border bg-bg/40">
                    <dt class="text-xs font-mono uppercase tracking-wider text-muted">Organization / ISP</dt>
                    <dd class="mt-1 font-semibold text-fg break-words">{{ result.organization || 'Unavailable' }}</dd>
                </div>
                <div class="p-3.5 rounded-lg border border-border bg-bg/40">
                    <dt class="text-xs font-mono uppercase tracking-wider text-muted">Approximate Location</dt>
                    <dd class="mt-1 font-semibold text-fg">{{ result.location || 'Unavailable' }}</dd>
                </div>
                <div class="p-3.5 rounded-lg border border-border bg-bg/40">
                    <dt class="text-xs font-mono uppercase tracking-wider text-muted">Reverse DNS (PTR)</dt>
                    <dd class="mt-1 font-mono text-xs text-fg break-all">{{ result.ptr || 'Unavailable' }}</dd>
                </div>
            </dl>
        </div>

        <p v-else class="text-xs text-muted">
            Reuses <code>/api/ip-info</code> (ipinfo.io with ipwho.is fallback) to inspect any public IPv4 or IPv6 address, plus local range classification and PTR format.
        </p>
    </div>
</template>

<script setup lang="ts">
import { isValidIpv4, isValidIpv6, type IpFamily } from '~~/shared/utils/ip'
import { classifyIpv4, classifyIpv6, toPtrDomain, type IpScopeInfo } from '~/utils/network-tools'

interface IpInfoApiResponse {
    ip: string
    asn: string | null
    organization: string | null
    location: string | null
}

interface IpLookupDisplay extends IpInfoApiResponse {
    family: IpFamily
    scope: IpScopeInfo
    ptr: string | null
}

const ipInput = ref('1.1.1.1')
const loading = ref(false)
const loadingMyIp = ref(false)
const errorMsg = ref('')
const result = ref<IpLookupDisplay | null>(null)
const latencyMs = ref<number | null>(null)
const copied = ref(false)
let copyTimer: ReturnType<typeof setTimeout> | null = null

const runLookup = async () => {
    const trimmed = ipInput.value.trim()
    if (!trimmed || loading.value) return

    const isV4 = isValidIpv4(trimmed)
    const isV6 = isValidIpv6(trimmed)
    if (!isV4 && !isV6) {
        result.value = null
        errorMsg.value = 'Enter a valid IPv4 or IPv6 address.'
        return
    }

    const family: IpFamily = isV4 ? 'IPv4' : 'IPv6'
    const scope = isV4 ? classifyIpv4(trimmed) : classifyIpv6(trimmed)
    const ptr = toPtrDomain(trimmed)

    loading.value = true
    errorMsg.value = ''
    result.value = null
    latencyMs.value = null

    if (!scope.isPublic) {
        result.value = {
            ip: trimmed,
            asn: null,
            organization: null,
            location: null,
            family,
            scope,
            ptr,
        }
        loading.value = false
        return
    }

    const start = performance.now()
    try {
        const data = await $fetch<IpInfoApiResponse>('/api/ip-info', {
            query: { ip: trimmed },
        })
        latencyMs.value = Math.max(1, Math.round(performance.now() - start))
        result.value = { ...data, family, scope, ptr }
    } catch (err) {
        errorMsg.value = (err as { data?: { statusMessage?: string } })?.data?.statusMessage || 'IP lookup failed.'
    } finally {
        loading.value = false
    }
}

const fillMyIp = async () => {
    if (loadingMyIp.value) return
    loadingMyIp.value = true
    errorMsg.value = ''
    try {
        const data = await $fetch<{ ip: string; ipVersion: 'IPv4' | 'IPv6' | 'local' }>('/api/network')
        if (data.ipVersion === 'local' || !data.ip) {
            errorMsg.value = 'Local development connection does not have a public IP.'
            return
        }
        ipInput.value = data.ip
        await runLookup()
    } catch {
        errorMsg.value = 'Could not detect your current IP address.'
    } finally {
        loadingMyIp.value = false
    }
}

const copyIp = async () => {
    if (!result.value?.ip) return
    try {
        await navigator.clipboard.writeText(result.value.ip)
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
    if (copyTimer) clearTimeout(copyTimer)
})
</script>