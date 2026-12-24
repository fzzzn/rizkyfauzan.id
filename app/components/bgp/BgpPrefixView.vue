<template>
    <div class="space-y-4">
        <!-- Prefix / IP Header -->
        <div class="p-4 sm:p-5 rounded-xl border border-border bg-bg/40 space-y-3">
            <div class="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
                <div class="min-w-0 space-y-1.5">
                    <div class="flex flex-wrap items-center gap-2 text-xs font-mono">
                        <span
                            :class="[
                                'font-bold px-2 py-0.5 rounded-full border whitespace-nowrap',
                                data.announced
                                    ? 'bg-emerald-500/10 border-emerald-500/40 text-emerald-700 dark:text-emerald-400'
                                    : 'border-border text-muted',
                            ]">
                            {{ data.announced ? 'Announced' : 'Not Announced' }}
                        </span>
                        <span
                            v-if="primaryRpkiStatus"
                            :class="['font-bold uppercase px-2 py-0.5 rounded-full border whitespace-nowrap', rpkiBadgeClass(primaryRpkiStatus)]">
                            RPKI {{ primaryRpkiStatus.replace(/_/g, ' ') }}
                        </span>
                        <span
                            v-if="data.isMoas"
                            class="font-bold px-2 py-0.5 rounded-full border border-amber-500/40 bg-amber-500/10 text-amber-800 dark:text-amber-300 whitespace-nowrap">
                            MOAS ({{ data.origins.length }} origins)
                        </span>
                        <span v-if="data.authoritativeRir" class="px-2 py-0.5 rounded-full border border-border text-muted whitespace-nowrap">
                            {{ data.authoritativeRir }}
                        </span>
                        <span v-if="data.isLessSpecific" class="px-2 py-0.5 rounded-full border border-border text-muted whitespace-nowrap">
                            Covering Prefix
                        </span>
                        <span v-if="latencyMs !== null" class="text-muted whitespace-nowrap">{{ latencyMs }} ms</span>
                    </div>
                    <h2 class="text-xl sm:text-2xl font-mono font-bold text-fg tabular-nums break-all">
                        {{ data.prefix || data.query }}
                    </h2>
                    <p v-if="data.prefix && data.prefix !== data.query" class="text-xs font-mono text-muted break-all">
                        Queried: {{ data.query }}
                    </p>
                </div>

                <div class="flex flex-wrap items-center gap-2 shrink-0">
                    <a
                        :href="bgpToolsUrl"
                        target="_blank"
                        rel="noopener noreferrer"
                        class="text-xs font-mono text-muted hover:text-fg border border-border rounded-md px-2.5 py-1.5 min-h-[44px] sm:min-h-0 inline-flex items-center transition-colors">
                        bgp.tools ↗
                    </a>
                    <a
                        :href="`https://stat.ripe.net/app/launchpad/${encodeURIComponent(data.prefix || data.query)}`"
                        target="_blank"
                        rel="noopener noreferrer"
                        class="text-xs font-mono text-muted hover:text-fg border border-border rounded-md px-2.5 py-1.5 min-h-[44px] sm:min-h-0 inline-flex items-center transition-colors">
                        RIPEstat ↗
                    </a>
                    <button
                        type="button"
                        class="text-xs font-mono text-muted hover:text-fg border border-border rounded-md px-2.5 py-1.5 min-h-[44px] sm:min-h-0 cursor-pointer transition-colors"
                        @click="$emit('copyJson')">
                        {{ copiedJson ? 'Copied JSON' : 'Copy JSON' }}
                    </button>
                </div>
            </div>

            <!-- RIS Visibility Bars -->
            <div v-if="data.visibility && (data.visibility.v4Total > 0 || data.visibility.v6Total > 0)" class="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-border">
                <div v-if="data.visibility.v4Total > 0" class="space-y-1">
                    <div class="flex items-center justify-between text-xs font-mono">
                        <span class="text-muted uppercase">IPv4 RIS Visibility</span>
                        <span class="text-fg font-bold tabular-nums">
                            {{ data.visibility.v4Seeing }} / {{ data.visibility.v4Total }} ({{ formatVisibilityPercent(data.visibility.v4Seeing, data.visibility.v4Total) }})
                        </span>
                    </div>
                    <div class="h-1.5 w-full bg-border rounded-full overflow-hidden">
                        <div
                            class="h-full bg-emerald-600 dark:bg-emerald-400 rounded-full"
                            :style="{ width: `${Math.min(100, (data.visibility.v4Seeing / data.visibility.v4Total) * 100)}%` }" />
                    </div>
                </div>
                <div v-if="data.visibility.v6Total > 0" class="space-y-1">
                    <div class="flex items-center justify-between text-xs font-mono">
                        <span class="text-muted uppercase">IPv6 RIS Visibility</span>
                        <span class="text-fg font-bold tabular-nums">
                            {{ data.visibility.v6Seeing }} / {{ data.visibility.v6Total }} ({{ formatVisibilityPercent(data.visibility.v6Seeing, data.visibility.v6Total) }})
                        </span>
                    </div>
                    <div class="h-1.5 w-full bg-border rounded-full overflow-hidden">
                        <div
                            class="h-full bg-emerald-600 dark:bg-emerald-400 rounded-full"
                            :style="{ width: `${Math.min(100, (data.visibility.v6Seeing / data.visibility.v6Total) * 100)}%` }" />
                    </div>
                </div>
            </div>
        </div>

        <!-- Tabs matching bgp.tools: Overview | Connectivity | Whois | DNS | Validation -->
        <div class="bgp-subtabs flex items-center gap-1 border-b border-border overflow-x-auto" role="tablist" aria-label="Prefix details">
            <button
                v-for="tab in subTabs"
                :key="tab.id"
                type="button"
                role="tab"
                :aria-selected="activeTab === tab.id"
                :class="[
                    'px-3.5 py-2 min-h-[44px] text-xs sm:text-sm font-semibold border border-b-2 rounded-t-md transition-colors cursor-pointer -mb-px whitespace-nowrap shrink-0',
                    activeTab === tab.id
                        ? 'bg-surface border-border border-b-surface text-fg'
                        : 'bg-bg/70 border-transparent text-muted hover:text-fg',
                ]"
                @click="switchTab(tab.id)">
                {{ tab.label }}
            </button>
        </div>

        <!-- Overview Tab -->
        <div v-if="activeTab === 'overview'" class="space-y-4">
            <div class="p-4 rounded-xl border border-border bg-bg/40 space-y-2.5">
                <h3 class="text-xs font-mono uppercase tracking-wider text-muted">
                    Origin ASN{{ data.origins.length === 1 ? '' : 's' }} ({{ data.origins.length }})
                </h3>
                <div v-if="data.origins.length" class="space-y-2">
                    <div
                        v-for="origin in data.origins"
                        :key="origin.asn"
                        class="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-lg border border-border bg-surface">
                        <div class="flex flex-wrap items-baseline gap-2 min-w-0">
                            <button
                                type="button"
                                class="font-mono font-bold text-fg underline underline-offset-2 hover:text-muted cursor-pointer shrink-0"
                                @click="$emit('select', origin.asn)">
                                {{ origin.asn }}
                            </button>
                            <span class="text-sm text-secondary break-words">{{ origin.holder || 'Holder unavailable' }}</span>
                        </div>
                        <span class="text-xs font-mono text-muted">Inspect ASN →</span>
                    </div>
                </div>
                <p v-else class="text-xs text-muted">No active BGP origin ASN observed for this prefix.</p>
            </div>

            <div v-if="data.relatedPrefixes.length" class="p-4 rounded-xl border border-border bg-bg/40 space-y-2.5">
                <h3 class="text-xs font-mono uppercase tracking-wider text-muted">
                    Related Prefixes ({{ data.relatedPrefixes.length }})
                </h3>
                <div class="overflow-x-auto border border-border rounded-lg">
                    <table class="w-full text-left font-mono text-xs">
                        <thead class="bg-bg/70 text-muted border-b border-border">
                            <tr>
                                <th class="px-3 py-2 font-semibold">Relationship</th>
                                <th class="px-3 py-2 font-semibold">Prefix</th>
                                <th class="px-3 py-2 font-semibold">Origin ASN</th>
                                <th class="px-3 py-2 font-semibold">Holder</th>
                            </tr>
                        </thead>
                        <tbody class="divide-y divide-border">
                            <tr v-for="rel in data.relatedPrefixes" :key="`${rel.relationship}-${rel.prefix}-${rel.originAsn}`" class="hover:bg-fg/5">
                                <td class="px-3 py-2 text-muted whitespace-nowrap">{{ rel.relationship }}</td>
                                <td class="px-3 py-2">
                                    <button
                                        type="button"
                                        class="font-bold text-fg underline underline-offset-2 hover:text-muted cursor-pointer break-all text-left"
                                        @click="$emit('select', rel.prefix)">
                                        {{ rel.prefix }}
                                    </button>
                                </td>
                                <td class="px-3 py-2 whitespace-nowrap">
                                    <button
                                        v-if="rel.originAsn"
                                        type="button"
                                        class="text-fg underline underline-offset-2 hover:text-muted cursor-pointer"
                                        @click="$emit('select', rel.originAsn)">
                                        {{ rel.originAsn }}
                                    </button>
                                    <span v-else class="text-muted">-</span>
                                </td>
                                <td class="px-3 py-2 text-secondary font-sans">{{ rel.originHolder || '-' }}</td>
                            </tr>
                        </tbody>
                    </table>
                </div>
            </div>

            <div class="p-4 rounded-xl border border-border bg-bg/40 space-y-2">
                <h3 class="text-xs font-mono uppercase tracking-wider text-muted">Abuse Contacts</h3>
                <ul v-if="data.abuseContacts.length" class="space-y-1 text-xs font-mono">
                    <li v-for="email in data.abuseContacts" :key="email" class="break-all">
                        <a :href="`mailto:${email}`" class="text-fg underline underline-offset-2 hover:text-muted">{{ email }}</a>
                    </li>
                </ul>
                <p v-else class="text-xs text-muted">No abuse contact published via RIPEstat.</p>
            </div>
        </div>

        <!-- Connectivity Tab: Live SVG Graph + Chart Display Options + AS Paths Table -->
        <div v-else-if="activeTab === 'connectivity'" class="space-y-4">
            <div v-if="lgLoading" class="p-6 text-center text-sm font-mono text-muted">
                Fetching live AS paths and building connectivity graph for {{ targetResource }}...
            </div>
            <div v-else-if="lgError" role="alert" class="p-3 rounded-lg border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/40 text-sm text-red-700 dark:text-red-300 flex flex-wrap items-center justify-between gap-2">
                <span>{{ lgError }}</span>
                <button type="button" class="underline cursor-pointer text-xs font-mono" @click="loadLookingGlass">Retry</button>
            </div>
            <template v-else-if="lg">
                <BgpConnectivityGraph
                    mode="prefix"
                    :resource="targetResource"
                    :routes="lg.routes"
                    :asn-names="lg.asnNames"
                    @select="$emit('select', $event)" />

                <details class="border border-border rounded-lg bg-bg/40" open>
                    <summary class="px-3.5 py-2.5 text-xs font-semibold text-fg cursor-pointer select-none hover:bg-fg/5">
                        AS Paths & Looking Glass ({{ lg.routes.length }}{{ lg.truncated ? ` of ${lg.peerCount}` : '' }} routes across {{ lg.rrcCount }} collectors)
                    </summary>
                    <div class="p-3.5 pt-2 border-t border-border space-y-3">
                        <div class="flex flex-wrap items-center gap-2 text-xs font-mono">
                            <span class="px-2 py-0.5 rounded border border-border bg-surface text-fg">
                                {{ pathSummary.uniqueUpstreams.length }} unique upstreams
                            </span>
                            <span class="px-2 py-0.5 rounded border border-border bg-surface text-muted">
                                {{ pathSummary.uniqueCommunities }} communities
                            </span>
                            <span
                                v-if="pathSummary.hasPrepending"
                                class="px-2 py-0.5 rounded border border-amber-500/40 bg-amber-500/10 text-amber-800 dark:text-amber-300 font-bold">
                                AS Prepending Seen
                            </span>
                        </div>

                        <label for="bgp-lg-filter" class="sr-only">Filter AS paths</label>
                        <input
                            id="bgp-lg-filter"
                            v-model="lgFilter"
                            type="text"
                            placeholder="Filter by RRC, location, peer IP, ASN in path, or community..."
                            autocomplete="off"
                            class="w-full min-w-0 px-3 py-2 min-h-[44px] sm:min-h-0 rounded-lg border border-border bg-bg text-fg placeholder:text-muted font-mono text-xs focus:outline-none focus:ring-2 focus:ring-inverse-bg">

                        <div v-if="filteredRoutes.length" class="overflow-x-auto border border-border rounded-lg">
                            <table class="w-full text-left font-mono text-xs">
                                <thead class="bg-bg/70 text-muted border-b border-border">
                                    <tr>
                                        <th class="px-3 py-2 font-semibold">Collector</th>
                                        <th class="px-3 py-2 font-semibold">Peer</th>
                                        <th class="px-3 py-2 font-semibold">AS Path</th>
                                        <th class="px-3 py-2 font-semibold">Origin</th>
                                        <th class="px-3 py-2 font-semibold">Communities</th>
                                        <th class="px-3 py-2 font-semibold whitespace-nowrap">Updated</th>
                                    </tr>
                                </thead>
                                <tbody class="divide-y divide-border">
                                    <tr v-for="(route, idx) in filteredRoutes" :key="`${route.rrc}-${route.peer}-${idx}`" class="hover:bg-fg/5 align-top">
                                        <td class="px-3 py-2 whitespace-nowrap">
                                            <span class="font-bold text-fg">{{ route.rrc }}</span>
                                            <span class="block text-muted font-sans text-[11px]">{{ route.location }}</span>
                                        </td>
                                        <td class="px-3 py-2 text-secondary whitespace-nowrap">{{ route.peer }}</td>
                                        <td class="px-3 py-2 min-w-[200px]">
                                            <div class="flex flex-wrap items-center gap-1">
                                                <template v-for="(hop, hIdx) in route.asPath" :key="`hop-${idx}-${hIdx}`">
                                                    <span v-if="hIdx > 0" class="text-muted">→</span>
                                                    <button
                                                        v-if="/^\d+$/.test(hop)"
                                                        type="button"
                                                        :class="[
                                                            'underline underline-offset-2 hover:text-muted cursor-pointer',
                                                            hIdx === route.asPath.length - 1 ? 'font-bold text-fg' : 'text-secondary',
                                                        ]"
                                                        @click="$emit('select', `AS${hop}`)">
                                                        {{ hop }}
                                                    </button>
                                                    <span v-else class="text-secondary">{{ hop }}</span>
                                                </template>
                                            </div>
                                        </td>
                                        <td class="px-3 py-2 text-muted whitespace-nowrap">{{ route.origin || '-' }}</td>
                                        <td class="px-3 py-2 max-w-[240px]">
                                            <div v-if="route.communities.length || route.largeCommunities.length" class="flex flex-wrap gap-1">
                                                <span
                                                    v-for="comm in [...route.communities, ...route.largeCommunities].slice(0, 6)"
                                                    :key="comm"
                                                    class="px-1.5 py-0.5 rounded border border-border bg-surface text-secondary whitespace-nowrap">
                                                    {{ comm }}
                                                </span>
                                                <span
                                                    v-if="route.communities.length + route.largeCommunities.length > 6"
                                                    class="text-muted">
                                                    +{{ route.communities.length + route.largeCommunities.length - 6 }}
                                                </span>
                                            </div>
                                            <span v-else class="text-muted">-</span>
                                        </td>
                                        <td class="px-3 py-2 text-muted whitespace-nowrap tabular-nums">{{ formatIsoUtcShort(route.lastUpdated) }}</td>
                                    </tr>
                                </tbody>
                            </table>
                        </div>
                        <p v-else class="text-sm text-muted">No routes match your filter.</p>
                    </div>
                </details>
            </template>
        </div>

        <!-- Whois Tab -->
        <div v-else-if="activeTab === 'whois'" class="space-y-3">
            <div v-if="whoisLoading" class="p-6 text-center text-sm font-mono text-muted">
                Fetching RIR/IRR WHOIS records for {{ targetResource }}...
            </div>
            <div v-else-if="whoisError" role="alert" class="p-3 rounded-lg border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/40 text-sm text-red-700 dark:text-red-300 flex flex-wrap items-center justify-between gap-2">
                <span>{{ whoisError }}</span>
                <button type="button" class="underline cursor-pointer text-xs font-mono" @click="loadWhois">Retry</button>
            </div>
            <template v-else-if="whois">
                <p v-if="whois.authorities.length" class="text-xs font-mono text-muted">
                    Authorities: <strong class="text-fg">{{ whois.authorities.join(', ') }}</strong>
                </p>
                <div v-if="whois.records.length" class="space-y-2.5">
                    <p class="text-xs font-mono uppercase tracking-wider text-muted">RIR Registration Records</p>
                    <div
                        v-for="(record, rIdx) in whois.records"
                        :key="`rir-${rIdx}`"
                        class="p-3.5 rounded-lg border border-border bg-bg/40 font-mono text-xs overflow-x-auto">
                        <dl class="space-y-1">
                            <div v-for="(field, fIdx) in record" :key="`rf-${rIdx}-${fIdx}`" class="grid grid-cols-[minmax(120px,auto)_1fr] gap-3">
                                <dt class="text-muted">{{ field.key }}</dt>
                                <dd class="text-fg break-all">{{ field.value }}</dd>
                            </div>
                        </dl>
                    </div>
                </div>
                <div v-if="whois.irrRecords.length" class="space-y-2.5">
                    <p class="text-xs font-mono uppercase tracking-wider text-muted">IRR Route Objects</p>
                    <div
                        v-for="(record, rIdx) in whois.irrRecords"
                        :key="`irr-${rIdx}`"
                        class="p-3.5 rounded-lg border border-border bg-bg/40 font-mono text-xs overflow-x-auto">
                        <dl class="space-y-1">
                            <div v-for="(field, fIdx) in record" :key="`if-${rIdx}-${fIdx}`" class="grid grid-cols-[minmax(120px,auto)_1fr] gap-3">
                                <dt class="text-muted">{{ field.key }}</dt>
                                <dd class="text-fg break-all">{{ field.value }}</dd>
                            </div>
                        </dl>
                    </div>
                </div>
                <p v-if="!whois.records.length && !whois.irrRecords.length" class="text-sm text-muted">No WHOIS or IRR records returned.</p>
            </template>
        </div>

        <!-- DNS (Reverse PTR) Tab -->
        <div v-else-if="activeTab === 'dns'" class="space-y-3">
            <div v-if="ptrLoading" class="p-6 text-center text-sm font-mono text-muted">
                Querying reverse DNS (PTR) for {{ ptrQueryName }}...
            </div>
            <div v-else-if="ptrError" role="alert" class="p-3 rounded-lg border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/40 text-sm text-red-700 dark:text-red-300 flex flex-wrap items-center justify-between gap-2">
                <span>{{ ptrError }}</span>
                <button type="button" class="underline cursor-pointer text-xs font-mono" @click="loadPtr">Retry</button>
            </div>
            <template v-else-if="ptrResult">
                <div class="flex flex-wrap items-center gap-2 text-xs font-mono">
                    <span class="text-fg font-bold break-all">{{ ptrResult.name }}</span>
                    <span class="px-2 py-0.5 rounded-full border border-border text-muted">{{ getDnsStatusLabel(ptrResult.status) }}</span>
                    <span
                        v-if="ptrResult.flags?.ad"
                        class="px-2 py-0.5 rounded-full border border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 font-bold">
                        DNSSEC Verified
                    </span>
                </div>
                <div v-if="ptrResult.answers.length" class="overflow-x-auto border border-border rounded-lg">
                    <table class="w-full text-left font-mono text-xs">
                        <thead class="bg-bg/70 text-muted border-b border-border">
                            <tr>
                                <th class="px-3 py-2 font-semibold">PTR Record</th>
                                <th class="px-3 py-2 font-semibold">TTL</th>
                                <th class="px-3 py-2 font-semibold">Value</th>
                            </tr>
                        </thead>
                        <tbody class="divide-y divide-border">
                            <tr v-for="(ans, idx) in ptrResult.answers" :key="`ptr-${idx}`">
                                <td class="px-3 py-2 text-fg break-all">{{ ans.name }}</td>
                                <td class="px-3 py-2 text-muted whitespace-nowrap">{{ ans.TTL }}</td>
                                <td class="px-3 py-2 text-secondary break-all">{{ ans.data }}</td>
                            </tr>
                        </tbody>
                    </table>
                </div>
                <p v-else class="text-sm text-muted">
                    No PTR records returned for {{ ptrResult.name }}.
                </p>
                <p class="text-xs text-muted">
                    Queries reverse DNS for <code>{{ ptrTargetIp }}</code> via <code>/api/dns</code>.
                </p>
            </template>
            <p v-else class="text-sm text-muted">
                Could not derive a PTR query name for {{ targetResource }}.
            </p>
        </div>

        <!-- Validation Tab (RPKI ROAs + IRR Route Objects) -->
        <div v-else-if="activeTab === 'validation'" class="space-y-4">
            <div class="p-4 rounded-xl border border-border bg-bg/40 space-y-2.5">
                <h3 class="text-xs font-mono uppercase tracking-wider text-muted">RPKI Origin Validation & ROAs</h3>
                <div v-if="data.rpki.length" class="space-y-2">
                    <div
                        v-for="entry in data.rpki"
                        :key="`${entry.asn}-${entry.prefix}`"
                        class="p-3 rounded-lg border border-border bg-surface space-y-2">
                        <div class="flex flex-wrap items-center justify-between gap-2 text-xs font-mono">
                            <div class="flex flex-wrap items-center gap-1.5 min-w-0">
                                <button
                                    type="button"
                                    class="font-bold text-fg underline underline-offset-2 hover:text-muted cursor-pointer"
                                    @click="$emit('select', entry.asn)">
                                    {{ entry.asn }}
                                </button>
                                <span class="text-muted">·</span>
                                <span class="text-fg font-bold break-all">{{ entry.prefix }}</span>
                            </div>
                            <span :class="['font-bold uppercase px-2 py-0.5 rounded-full border whitespace-nowrap', rpkiBadgeClass(entry.status)]">
                                {{ entry.status.replace(/_/g, ' ') }}
                            </span>
                        </div>
                        <ul v-if="entry.roas.length" class="space-y-1 text-xs font-mono text-secondary">
                            <li v-for="(roa, rIdx) in entry.roas" :key="`roa-${rIdx}`" class="break-all">
                                ROA: <span class="text-fg">{{ roa.prefix }}</span>
                                (max /{{ roa.maxLength ?? '?' }}) · origin
                                <button
                                    v-if="/^AS\d+$/i.test(roa.origin)"
                                    type="button"
                                    class="text-fg underline underline-offset-2 hover:text-muted cursor-pointer"
                                    @click="$emit('select', roa.origin)">
                                    {{ roa.origin }}
                                </button>
                                <span v-else class="text-fg">{{ roa.origin }}</span>
                                · {{ roa.validity }}
                            </li>
                        </ul>
                        <p v-else class="text-xs text-muted">No covering ROAs published.</p>
                    </div>
                </div>
                <p v-else class="text-xs text-muted">No RPKI validation entries available.</p>
            </div>

            <div class="p-4 rounded-xl border border-border bg-bg/40 space-y-2.5">
                <h3 class="text-xs font-mono uppercase tracking-wider text-muted">IRR Route Objects</h3>
                <div v-if="whoisLoading" class="text-xs font-mono text-muted">Loading IRR route objects...</div>
                <div v-else-if="whoisError" class="text-xs text-red-700 dark:text-red-400">
                    {{ whoisError }}
                    <button type="button" class="underline ml-2 cursor-pointer" @click="loadWhois">Retry</button>
                </div>
                <template v-else-if="whois">
                    <div v-if="whois.irrRecords.length" class="space-y-2">
                        <div
                            v-for="(record, rIdx) in whois.irrRecords"
                            :key="`val-irr-${rIdx}`"
                            class="p-3 rounded-lg border border-border bg-surface font-mono text-xs overflow-x-auto">
                            <dl class="space-y-1">
                                <div v-for="(field, fIdx) in record" :key="`vf-${rIdx}-${fIdx}`" class="grid grid-cols-[minmax(110px,auto)_1fr] gap-3">
                                    <dt class="text-muted">{{ field.key }}</dt>
                                    <dd class="text-fg break-all">{{ field.value }}</dd>
                                </div>
                            </dl>
                        </div>
                    </div>
                    <p v-else class="text-xs text-muted">No IRR route / route6 objects found.</p>
                </template>
            </div>
        </div>
    </div>
</template>

<script setup lang="ts">
import BgpConnectivityGraph from '~/components/bgp/BgpConnectivityGraph.vue'
import type { BgpLookingGlassResult, BgpPrefixResult, BgpWhoisResult } from '~~/shared/utils/bgp'
import { isValidIp, parseCidr } from '~~/shared/utils/ip'
import { toPtrDomain } from '~/utils/network-tools'
import { getDnsStatusLabel } from '~/utils/network-format'
import {
    buildBgpToolsExternalUrl,
    formatIsoUtcShort,
    formatVisibilityPercent,
    summarizeAsPaths,
} from '~/utils/bgp-format'

type PrefixTab = 'overview' | 'connectivity' | 'whois' | 'dns' | 'validation'

interface DnsPtrResponse {
    name: string
    type: string
    status: number
    flags?: { ad: boolean }
    answers: Array<{ name: string; type: number; TTL: number; data: string }>
}

const props = defineProps<{
    data: BgpPrefixResult
    latencyMs: number | null
    copiedJson: boolean
}>()

defineEmits<{
    select: [query: string]
    copyJson: []
}>()

const activeTab = ref<PrefixTab>('overview')
const lgFilter = ref('')

const lg = ref<BgpLookingGlassResult | null>(null)
const lgLoading = ref(false)
const lgError = ref('')
const whois = ref<BgpWhoisResult | null>(null)
const whoisLoading = ref(false)
const whoisError = ref('')
const ptrResult = ref<DnsPtrResponse | null>(null)
const ptrLoading = ref(false)
const ptrError = ref('')

const targetResource = computed(() => props.data.prefix || props.data.query)
const bgpToolsUrl = computed(() => buildBgpToolsExternalUrl(props.data))
const primaryRpkiStatus = computed(() => props.data.rpki[0]?.status || null)

const ptrTargetIp = computed(() => {
    if (isValidIp(props.data.query)) return props.data.query
    const parsed = parseCidr(targetResource.value)
    return parsed?.ip || ''
})
const ptrQueryName = computed(() => ptrTargetIp.value ? (toPtrDomain(ptrTargetIp.value) || '') : '')

const subTabs: Array<{ id: PrefixTab; label: string }> = [
    { id: 'overview', label: 'Overview' },
    { id: 'connectivity', label: 'Connectivity' },
    { id: 'whois', label: 'Whois' },
    { id: 'dns', label: 'DNS' },
    { id: 'validation', label: 'Validation' },
]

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

const pathSummary = computed(() => summarizeAsPaths(lg.value?.routes || []))

const filteredRoutes = computed(() => {
    const routes = lg.value?.routes || []
    const q = lgFilter.value.trim().toLowerCase()
    if (!q) return routes
    return routes.filter(r =>
        r.rrc.toLowerCase().includes(q)
        || r.location.toLowerCase().includes(q)
        || r.peer.toLowerCase().includes(q)
        || r.asPath.some(h => h.toLowerCase().includes(q) || `as${h}`.toLowerCase().includes(q))
        || r.communities.some(c => c.toLowerCase().includes(q))
        || r.largeCommunities.some(c => c.toLowerCase().includes(q)),
    )
})

const loadLookingGlass = async () => {
    lgLoading.value = true
    lgError.value = ''
    try {
        lg.value = await $fetch<BgpLookingGlassResult>('/api/bgp', {
            query: { query: targetResource.value, view: 'lg' },
        })
    } catch (err) {
        lgError.value = (err as { data?: { statusMessage?: string } })?.data?.statusMessage || 'Looking Glass query failed.'
    } finally {
        lgLoading.value = false
    }
}

const loadWhois = async () => {
    whoisLoading.value = true
    whoisError.value = ''
    try {
        whois.value = await $fetch<BgpWhoisResult>('/api/bgp', {
            query: { query: targetResource.value, view: 'whois' },
        })
    } catch (err) {
        whoisError.value = (err as { data?: { statusMessage?: string } })?.data?.statusMessage || 'WHOIS query failed.'
    } finally {
        whoisLoading.value = false
    }
}

const loadPtr = async () => {
    if (!ptrQueryName.value) return
    ptrLoading.value = true
    ptrError.value = ''
    try {
        ptrResult.value = await $fetch<DnsPtrResponse>('/api/dns', {
            query: { name: ptrQueryName.value, type: 'PTR' },
        })
    } catch (err) {
        ptrError.value = (err as { data?: { statusMessage?: string } })?.data?.statusMessage || 'PTR lookup failed.'
    } finally {
        ptrLoading.value = false
    }
}

const switchTab = (tab: PrefixTab) => {
    activeTab.value = tab
    if (tab === 'connectivity' && !lg.value && !lgLoading.value) {
        loadLookingGlass()
    } else if ((tab === 'whois' || tab === 'validation') && !whois.value && !whoisLoading.value) {
        loadWhois()
    } else if (tab === 'dns' && !ptrResult.value && !ptrLoading.value) {
        loadPtr()
    }
}

watch(() => targetResource.value, () => {
    activeTab.value = 'overview'
    lgFilter.value = ''
    lg.value = null
    lgError.value = ''
    whois.value = null
    whoisError.value = ''
    ptrResult.value = null
    ptrError.value = ''
})
</script>

<style scoped>
.bgp-subtabs {
    -ms-overflow-style: none;
    scrollbar-width: none;
}
.bgp-subtabs::-webkit-scrollbar {
    display: none;
}
</style>