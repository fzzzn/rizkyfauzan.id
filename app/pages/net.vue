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

            <!-- DNS & RDAP Lookup Tools -->
            <section class="mt-8 bg-surface border border-border rounded-xl overflow-hidden" aria-label="Network diagnostic tools">
                <div class="px-4 sm:px-6 pt-4 border-b border-border flex items-center gap-2" role="tablist" aria-label="Diagnostic tool">
                    <button
                        id="tab-dns"
                        type="button"
                        role="tab"
                        :aria-selected="activeTool === 'dns'"
                        aria-controls="panel-dns"
                        :class="[
                            'px-3 py-2.5 min-h-[44px] text-sm font-semibold border-b-2 transition-colors cursor-pointer -mb-px',
                            activeTool === 'dns'
                                ? 'border-fg text-fg'
                                : 'border-transparent text-muted hover:text-fg',
                        ]"
                        @keydown.right.prevent="activeTool = 'whois'"
                        @keydown.left.prevent="activeTool = 'whois'"
                        @click="activeTool = 'dns'">
                        DNS Lookup
                    </button>
                    <button
                        id="tab-whois"
                        type="button"
                        role="tab"
                        :aria-selected="activeTool === 'whois'"
                        aria-controls="panel-whois"
                        :class="[
                            'px-3 py-2.5 min-h-[44px] text-sm font-semibold border-b-2 transition-colors cursor-pointer -mb-px',
                            activeTool === 'whois'
                                ? 'border-fg text-fg'
                                : 'border-transparent text-muted hover:text-fg',
                        ]"
                        @keydown.right.prevent="activeTool = 'dns'"
                        @keydown.left.prevent="activeTool = 'dns'"
                        @click="activeTool = 'whois'">
                        WHOIS / RDAP
                    </button>
                </div>

                <!-- DNS Panel -->
                <div v-show="activeTool === 'dns'" id="panel-dns" role="tabpanel" aria-labelledby="tab-dns" class="p-4 sm:p-6 space-y-4">
                    <form class="flex flex-col sm:flex-row gap-2.5" @submit.prevent="runDnsLookup">
                        <label for="dns-domain" class="sr-only">Domain name</label>
                        <input
                            id="dns-domain"
                            v-model="dnsDomain"
                            type="text"
                            placeholder="rizkyfauzan.id"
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
                                <span class="text-fg font-bold">{{ dnsResult.name }} ({{ dnsResult.type }})</span>
                                <span class="px-2 py-0.5 rounded-full border border-border text-muted">
                                    {{ getDnsStatusLabel(dnsResult.status) }}
                                </span>
                                <span
                                    v-if="dnsResult.flags?.ad"
                                    class="px-2 py-0.5 rounded-full border border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 font-bold">
                                    DNSSEC Verified (AD)
                                </span>
                                <span v-if="dnsResult.flags?.tc" class="px-2 py-0.5 rounded-full border border-amber-500/40 bg-amber-500/10 text-amber-800 dark:text-amber-300 font-bold">
                                    Truncated (TC)
                                </span>
                                <span class="text-muted">{{ dnsResult.answers.length }} answer{{ dnsResult.answers.length === 1 ? '' : 's' }}</span>
                                <span v-if="dnsLatencyMs !== null" class="text-muted">· {{ dnsLatencyMs }} ms</span>
                            </div>
                            <button
                                type="button"
                                class="text-xs font-mono text-muted hover:text-fg border border-border rounded-md px-2.5 py-1.5 min-h-[44px] sm:min-h-0 cursor-pointer transition-colors"
                                @click="copyJson(dnsResult, 'dns')">
                                {{ copiedJson === 'dns' ? 'Copied JSON' : 'Copy JSON' }}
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
                        Queries Cloudflare DNS-over-HTTPS via <code>/api/dns</code>. Enter a domain above and press Lookup.
                    </p>
                </div>

                <!-- WHOIS / RDAP Panel -->
                <div v-show="activeTool === 'whois'" id="panel-whois" role="tabpanel" aria-labelledby="tab-whois" class="p-4 sm:p-6 space-y-4">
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
                                            'text-xs font-mono font-bold px-2 py-0.5 rounded-full border',
                                            whoisResult.dnssec
                                                ? 'bg-emerald-500/10 border-emerald-500/40 text-emerald-700 dark:text-emerald-400'
                                                : 'border-border text-muted',
                                        ]">
                                        {{ whoisResult.dnssec ? 'DNSSEC Signed' : 'DNSSEC Unsigned' }}
                                    </span>
                                    <span v-if="domainAgeLabel" class="text-xs font-mono px-2 py-0.5 rounded-full border border-border text-muted">
                                        {{ domainAgeLabel }}
                                    </span>
                                    <span v-if="domainExpiryLabel" class="text-xs font-mono px-2 py-0.5 rounded-full border border-border text-muted">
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
                                @click="copyJson(whoisResult, 'whois')">
                                {{ copiedJson === 'whois' ? 'Copied JSON' : 'Copy JSON' }}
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

                        <!-- Raw RDAP JSON -->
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
            </section>
        </div>
    </div>
</template>

<script setup lang="ts">
import { probeIpFamily, type IpFamily } from '~/utils/ip-probe'
import { DNS_TYPE_NAMES, DNS_TYPES } from '~/utils/terminal'
import {
    extractRdapHost,
    formatRelativeAge,
    formatUtcTimestamp,
    getDnsStatusLabel,
    getDnssecAlgorithmLabel,
    getDnssecDigestLabel,
    getEppStatusDescription,
} from '~/utils/network-format'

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

const copied = ref(false)
const copiedSecondary = ref(false)
const copiedJson = ref<'dns' | 'whois' | null>(null)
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

const activeTool = ref<'dns' | 'whois'>('dns')
const dnsDomain = ref('rizkyfauzan.id')
const dnsType = ref('A')
const dnsLoading = ref(false)
const dnsError = ref('')
const dnsResult = ref<DnsLookupResponse | null>(null)
const dnsLatencyMs = ref<number | null>(null)

const whoisDomain = ref('cloudflare.com')
const whoisLoading = ref(false)
const whoisError = ref('')
const whoisResult = ref<WhoisLookupResponse | null>(null)
const whoisLatencyMs = ref<number | null>(null)
let jsonCopyTimer: ReturnType<typeof setTimeout> | null = null

const dnsTypeLabel = (type: number) => DNS_TYPE_NAMES[type] || `TYPE${type}`
const domainAgeLabel = computed(() => formatRelativeAge(whoisResult.value?.created || null, 'past'))
const domainExpiryLabel = computed(() => formatRelativeAge(whoisResult.value?.expires || null, 'future'))

const copyJson = async (payload: unknown, target: 'dns' | 'whois') => {
    try {
        await navigator.clipboard.writeText(JSON.stringify(payload, null, 2))
        copiedJson.value = target
        if (jsonCopyTimer) clearTimeout(jsonCopyTimer)
        jsonCopyTimer = setTimeout(() => {
            copiedJson.value = null
        }, 2000)
    } catch {
        // Ignore clipboard errors in restricted contexts.
    }
}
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

const runDnsLookup = async () => {
    const domain = dnsDomain.value.trim()
    if (!domain || dnsLoading.value) return
    dnsLoading.value = true
    dnsError.value = ''
    dnsResult.value = null
    dnsLatencyMs.value = null
    const start = performance.now()
    try {
        dnsResult.value = await $fetch<DnsLookupResponse>('/api/dns', {
            query: { name: domain, type: dnsType.value },
        })
        dnsLatencyMs.value = Math.max(1, Math.round(performance.now() - start))
    } catch (err) {
        dnsError.value = (err as { data?: { statusMessage?: string } })?.data?.statusMessage || 'DNS lookup failed.'
    } finally {
        dnsLoading.value = false
    }
}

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
    if (jsonCopyTimer) clearTimeout(jsonCopyTimer)
})
</script>
