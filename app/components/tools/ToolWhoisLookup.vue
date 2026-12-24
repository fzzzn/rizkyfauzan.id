<template>
    <div class="space-y-4">
        <form class="flex flex-col sm:flex-row gap-2.5" @submit.prevent="runWhoisLookup">
            <label for="whois-domain" class="sr-only">Domain name</label>
            <input
                id="whois-domain"
                v-model="whoisDomain"
                type="text"
                placeholder="cloudflare.com"
                autocomplete="off"
                autocapitalize="off"
                spellcheck="false"
                class="flex-1 min-w-0 px-3 py-2 min-h-[44px] rounded-lg border border-border bg-bg text-fg placeholder:text-muted font-mono text-sm focus:outline-none focus:ring-2 focus:ring-inverse-bg">
            <button
                type="submit"
                :disabled="whoisLoading || !whoisDomain.trim()"
                class="bg-inverse-bg text-inverse-fg px-5 py-2 min-h-[44px] rounded-lg hover:opacity-80 transition-opacity text-sm font-semibold cursor-pointer disabled:opacity-50 shrink-0">
                {{ whoisLoading ? 'Looking up...' : 'Lookup' }}
            </button>
        </form>

        <div v-if="whoisError" role="alert" class="p-3 rounded-lg border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/40 text-sm text-red-700 dark:text-red-300">
            {{ whoisError }}
        </div>

        <div v-else-if="whoisResult" class="space-y-4">
            <!-- Summary Header -->
            <div class="p-4 rounded-lg border border-border bg-bg/40 flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
                <div class="min-w-0 space-y-1.5">
                    <div class="flex flex-wrap items-center gap-2">
                        <h2 class="text-lg font-mono font-bold text-fg break-all">{{ whoisResult.domain }}</h2>
                        <span
                            v-if="whoisResult.dnssec !== null"
                            :class="[
                                'text-xs font-mono font-bold px-2 py-0.5 rounded-full border whitespace-nowrap',
                                whoisResult.dnssec
                                    ? 'bg-emerald-500/10 border-emerald-500/40 text-emerald-700 dark:text-emerald-400'
                                    : 'border-border text-muted',
                            ]">
                            {{ whoisResult.dnssec ? 'DNSSEC Signed' : 'DNSSEC Unsigned' }}
                        </span>
                        <span v-if="domainAgeLabel" class="text-xs font-mono px-2 py-0.5 rounded-full border border-border text-muted whitespace-nowrap">
                            {{ domainAgeLabel }}
                        </span>
                        <span v-if="domainExpiryLabel" class="text-xs font-mono px-2 py-0.5 rounded-full border border-border text-muted whitespace-nowrap">
                            {{ domainExpiryLabel }}
                        </span>
                    </div>
                    <p v-if="whoisResult.handle || whoisLatencyMs !== null" class="text-xs font-mono text-muted break-all">
                        <span v-if="whoisResult.handle">Handle: {{ whoisResult.handle }}</span>
                        <span v-if="whoisResult.handle && whoisLatencyMs !== null"> · </span>
                        <span v-if="whoisLatencyMs !== null">{{ whoisLatencyMs }} ms</span>
                    </p>
                </div>
                <button
                    type="button"
                    class="text-xs font-mono text-muted hover:text-fg border border-border rounded-md px-3 py-1.5 min-h-[44px] sm:min-h-0 cursor-pointer transition-colors shrink-0"
                    @click="copyJson">
                    {{ copiedJson ? 'Copied JSON' : 'Copy JSON' }}
                </button>
            </div>

            <!-- Registrar & Contacts -->
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
                <div class="p-3.5 rounded-lg border border-border bg-bg/40 space-y-1.5">
                    <p class="text-xs font-mono uppercase tracking-wider text-muted">Registrar</p>
                    <p class="font-semibold text-fg">{{ whoisResult.registrar || 'Unavailable' }}</p>
                    <ul v-if="whoisResult.registrarIds?.length" class="space-y-0.5 text-xs font-mono text-muted">
                        <li v-for="pub in whoisResult.registrarIds" :key="`${pub.type}-${pub.identifier}`">
                            {{ pub.type }}: <span class="text-fg">{{ pub.identifier }}</span>
                        </li>
                    </ul>
                    <div v-if="whoisResult.registrarEmail || whoisResult.registrarPhone" class="pt-1 space-y-0.5 text-xs font-mono text-secondary break-all">
                        <p v-if="whoisResult.registrarEmail">
                            <a :href="`mailto:${whoisResult.registrarEmail}`" class="underline underline-offset-2 hover:text-fg">{{ whoisResult.registrarEmail }}</a>
                        </p>
                        <p v-if="whoisResult.registrarPhone">{{ whoisResult.registrarPhone }}</p>
                    </div>
                </div>

                <div class="p-3.5 rounded-lg border border-border bg-bg/40 space-y-1.5">
                    <p class="text-xs font-mono uppercase tracking-wider text-muted">Abuse Contact</p>
                    <div v-if="whoisResult.abuseEmail || whoisResult.abusePhone" class="space-y-1 text-xs font-mono text-secondary break-all">
                        <p v-if="whoisResult.abuseEmail">
                            Email: <a :href="`mailto:${whoisResult.abuseEmail}`" class="text-fg underline underline-offset-2 hover:text-muted">{{ whoisResult.abuseEmail }}</a>
                        </p>
                        <p v-if="whoisResult.abusePhone">
                            Phone: <span class="text-fg">{{ whoisResult.abusePhone }}</span>
                        </p>
                    </div>
                    <p v-else class="text-xs text-muted">Not published in RDAP response.</p>
                </div>
            </div>

            <!-- Lifecycle Events -->
            <div class="p-3.5 rounded-lg border border-border bg-bg/40 space-y-2.5">
                <p class="text-xs font-mono uppercase tracking-wider text-muted">Domain Timeline (UTC)</p>
                <dl class="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-2 text-xs font-mono">
                    <div>
                        <dt class="text-muted">Registered</dt>
                        <dd class="text-fg mt-0.5">{{ formatUtcTimestamp(whoisResult.created) }}</dd>
                    </div>
                    <div>
                        <dt class="text-muted">Expires</dt>
                        <dd class="text-fg mt-0.5">{{ formatUtcTimestamp(whoisResult.expires) }}</dd>
                    </div>
                    <div>
                        <dt class="text-muted">Last Changed</dt>
                        <dd class="text-fg mt-0.5">{{ formatUtcTimestamp(whoisResult.updated) }}</dd>
                    </div>
                    <div>
                        <dt class="text-muted">RDAP Database Updated</dt>
                        <dd class="text-fg mt-0.5">{{ formatUtcTimestamp(whoisResult.rdapUpdated || null) }}</dd>
                    </div>
                </dl>
            </div>

            <!-- DNSSEC DS Records -->
            <div v-if="whoisResult.dnssecDs?.length" class="p-3.5 rounded-lg border border-border bg-bg/40 space-y-2">
                <p class="text-xs font-mono uppercase tracking-wider text-muted">
                    DNSSEC DS Records ({{ whoisResult.dnssecDs.length }})
                </p>
                <div class="space-y-2">
                    <div
                        v-for="(ds, idx) in whoisResult.dnssecDs"
                        :key="`ds-${ds.keyTag}-${idx}`"
                        class="p-2.5 rounded border border-border bg-surface text-xs font-mono space-y-1">
                        <div class="flex flex-wrap gap-x-4 gap-y-1">
                            <span class="text-muted">Key Tag: <strong class="text-fg">{{ ds.keyTag }}</strong></span>
                            <span class="text-muted">Algorithm: <strong class="text-fg">{{ getDnssecAlgorithmLabel(ds.algorithm) }}</strong></span>
                            <span class="text-muted">Digest Type: <strong class="text-fg">{{ getDnssecDigestLabel(ds.digestType) }}</strong></span>
                        </div>
                        <p class="text-secondary break-all">{{ ds.digest }}</p>
                    </div>
                </div>
            </div>

            <!-- Name Servers -->
            <div v-if="whoisResult.nameservers.length" class="p-3.5 rounded-lg border border-border bg-bg/40 space-y-2">
                <p class="text-xs font-mono uppercase tracking-wider text-muted">
                    Name Servers ({{ whoisResult.nameservers.length }})
                </p>
                <div class="flex flex-wrap gap-2">
                    <span v-for="ns in whoisResult.nameservers" :key="ns" class="text-xs font-mono px-2.5 py-1 rounded border border-border bg-surface text-fg">
                        {{ ns }}
                    </span>
                </div>
            </div>

            <!-- EPP Status Codes -->
            <div v-if="whoisResult.status.length" class="p-3.5 rounded-lg border border-border bg-bg/40 space-y-2">
                <p class="text-xs font-mono uppercase tracking-wider text-muted">
                    EPP Status Codes ({{ whoisResult.status.length }})
                </p>
                <ul class="space-y-1.5 text-xs">
                    <li v-for="st in whoisResult.status" :key="st" class="flex flex-col sm:flex-row sm:items-baseline sm:gap-2">
                        <span class="font-mono font-semibold text-fg shrink-0">{{ st }}</span>
                        <span v-if="getEppStatusDescription(st)" class="text-muted">{{ getEppStatusDescription(st) }}</span>
                    </li>
                </ul>
            </div>

            <!-- Authoritative RDAP Sources -->
            <div v-if="whoisResult.links?.length" class="p-3.5 rounded-lg border border-border bg-bg/40 space-y-1.5">
                <p class="text-xs font-mono uppercase tracking-wider text-muted">RDAP Sources</p>
                <ul class="space-y-1 text-xs font-mono">
                    <li v-for="link in whoisResult.links" :key="link.href" class="flex flex-wrap items-center gap-2">
                        <span class="uppercase text-muted">{{ link.rel === 'self' ? 'Registry' : 'Registrar' }}:</span>
                        <a
                            :href="link.href"
                            target="_blank"
                            rel="noopener noreferrer"
                            class="text-fg underline underline-offset-2 hover:text-muted break-all">
                            {{ extractRdapHost(link.href) }}
                        </a>
                    </li>
                </ul>
            </div>

            <details class="border border-border rounded-lg bg-bg/40">
                <summary class="px-3 py-2 text-xs font-mono text-muted hover:text-fg cursor-pointer select-none">
                    Raw RDAP JSON
                </summary>
                <pre class="p-3 pt-0 text-xs font-mono text-secondary overflow-x-auto">{{ JSON.stringify(whoisResult, null, 2) }}</pre>
            </details>
        </div>

        <p v-else class="text-xs text-muted">
            Queries live domain registration records via RDAP (<code>/api/whois</code>). Enter a domain above and press Lookup.
        </p>
    </div>
</template>

<script setup lang="ts">
import {
    extractRdapHost,
    formatRelativeAge,
    formatUtcTimestamp,
    getDnssecAlgorithmLabel,
    getDnssecDigestLabel,
    getEppStatusDescription,
} from '~/utils/network-format'

interface WhoisLookupResponse {
    domain: string
    unicodeDomain?: string | null
    handle?: string | null
    registrar: string | null
    registrarHandle?: string | null
    registrarIds?: Array<{ type: string; identifier: string }>
    registrarEmail?: string | null
    registrarPhone?: string | null
    abuseEmail?: string | null
    abusePhone?: string | null
    status: string[]
    created: string | null
    updated: string | null
    expires: string | null
    rdapUpdated?: string | null
    events?: Array<{ action: string; date: string }>
    nameservers: string[]
    dnssec: boolean | null
    dnssecDs?: Array<{ keyTag: number; algorithm: number; digestType: number; digest: string }>
    links?: Array<{ rel: string; href: string }>
}

const whoisDomain = ref('cloudflare.com')
const whoisLoading = ref(false)
const whoisError = ref('')
const whoisResult = ref<WhoisLookupResponse | null>(null)
const whoisLatencyMs = ref<number | null>(null)
const copiedJson = ref(false)
let copyTimer: ReturnType<typeof setTimeout> | null = null

const domainAgeLabel = computed(() => formatRelativeAge(whoisResult.value?.created || null, 'past'))
const domainExpiryLabel = computed(() => formatRelativeAge(whoisResult.value?.expires || null, 'future'))

const runWhoisLookup = async () => {
    const domain = whoisDomain.value.trim()
    if (!domain || whoisLoading.value) return
    whoisLoading.value = true
    whoisError.value = ''
    whoisResult.value = null
    whoisLatencyMs.value = null
    const start = performance.now()
    try {
        whoisResult.value = await $fetch<WhoisLookupResponse>('/api/whois', {
            query: { domain },
        })
        whoisLatencyMs.value = Math.max(1, Math.round(performance.now() - start))
    } catch (err) {
        whoisError.value = (err as { data?: { statusMessage?: string } })?.data?.statusMessage || 'RDAP lookup failed.'
    } finally {
        whoisLoading.value = false
    }
}

const copyJson = async () => {
    if (!whoisResult.value) return
    try {
        await navigator.clipboard.writeText(JSON.stringify(whoisResult.value, null, 2))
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