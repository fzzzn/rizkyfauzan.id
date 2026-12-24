<template>
    <div class="space-y-4">
        <!-- ASN Header -->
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
                        <span v-if="data.authoritativeRir" class="px-2 py-0.5 rounded-full border border-border text-muted whitespace-nowrap">
                            {{ data.authoritativeRir }}
                        </span>
                        <span v-if="data.peeringDb?.infoType" class="px-2 py-0.5 rounded-full border border-border text-fg whitespace-nowrap">
                            {{ data.peeringDb.infoType }}
                        </span>
                        <span v-if="data.peeringDb?.policyGeneral" class="px-2 py-0.5 rounded-full border border-border text-muted whitespace-nowrap">
                            Policy: {{ data.peeringDb.policyGeneral }}
                        </span>
                        <span v-if="latencyMs !== null" class="text-muted whitespace-nowrap">{{ latencyMs }} ms</span>
                    </div>
                    <h2 class="text-xl sm:text-2xl font-mono font-bold text-fg tabular-nums">{{ data.asn }}</h2>
                    <p v-if="data.holder" class="text-sm font-semibold text-secondary break-words">{{ data.holder }}</p>
                    <p v-if="data.peeringDb?.aka && data.peeringDb.aka !== data.holder" class="text-xs text-muted break-words">
                        AKA: {{ data.peeringDb.aka }}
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
                        v-if="data.peeringDb"
                        :href="data.peeringDb.peeringDbUrl"
                        target="_blank"
                        rel="noopener noreferrer"
                        class="text-xs font-mono text-muted hover:text-fg border border-border rounded-md px-2.5 py-1.5 min-h-[44px] sm:min-h-0 inline-flex items-center transition-colors">
                        PeeringDB ↗
                    </a>
                    <a
                        :href="`https://stat.ripe.net/app/launchpad/${encodeURIComponent(data.asn)}`"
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

            <!-- Compact Stats Strip -->
            <dl class="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2 pt-2 border-t border-border text-xs font-mono">
                <div class="p-2.5 rounded-lg border border-border bg-surface">
                    <dt class="text-muted uppercase">Prefixes</dt>
                    <dd class="mt-0.5 text-sm font-bold text-fg tabular-nums">{{ data.totalPrefixes }}</dd>
                </div>
                <div class="p-2.5 rounded-lg border border-border bg-surface">
                    <dt class="text-muted uppercase">IPv4</dt>
                    <dd class="mt-0.5 text-sm font-bold text-fg tabular-nums">{{ data.ipv4Count }}</dd>
                </div>
                <div class="p-2.5 rounded-lg border border-border bg-surface">
                    <dt class="text-muted uppercase">IPv6</dt>
                    <dd class="mt-0.5 text-sm font-bold text-fg tabular-nums">{{ data.ipv6Count }}</dd>
                </div>
                <div class="p-2.5 rounded-lg border border-border bg-surface">
                    <dt class="text-muted uppercase">Left / Up</dt>
                    <dd class="mt-0.5 text-sm font-bold text-fg tabular-nums">{{ data.neighbourCounts?.left ?? data.neighbours.left.length }}</dd>
                </div>
                <div class="p-2.5 rounded-lg border border-border bg-surface">
                    <dt class="text-muted uppercase">Right / Down</dt>
                    <dd class="mt-0.5 text-sm font-bold text-fg tabular-nums">{{ data.neighbourCounts?.right ?? data.neighbours.right.length }}</dd>
                </div>
                <div class="p-2.5 rounded-lg border border-border bg-surface">
                    <dt class="text-muted uppercase">IXPs</dt>
                    <dd class="mt-0.5 text-sm font-bold text-fg tabular-nums">{{ data.peeringDb?.totalIxpCount ?? '-' }}</dd>
                </div>
            </dl>
        </div>

        <!-- Sub-tabs -->
        <div class="bgp-subtabs flex items-center gap-1 border-b border-border overflow-x-auto" role="tablist" aria-label="ASN details">
            <button
                v-for="tab in subTabs"
                :key="tab.id"
                type="button"
                role="tab"
                :aria-selected="activeTab === tab.id"
                :class="[
                    'px-3 py-2 min-h-[44px] text-xs sm:text-sm font-semibold border-b-2 transition-colors cursor-pointer -mb-px whitespace-nowrap shrink-0',
                    activeTab === tab.id
                        ? 'border-fg text-fg'
                        : 'border-transparent text-muted hover:text-fg',
                ]"
                @click="switchTab(tab.id)">
                {{ tab.label }}
            </button>
        </div>

        <!-- Overview Tab -->
        <div v-if="activeTab === 'overview'" class="space-y-4">
            <!-- Connectivity Flow (bgp.tools style Left -> ASN -> Right) -->
            <div v-if="data.neighbours.left.length || data.neighbours.right.length" class="p-4 rounded-xl border border-border bg-bg/40 space-y-3">
                <div class="flex flex-wrap items-baseline justify-between gap-2">
                    <h3 class="text-xs font-mono uppercase tracking-wider text-muted">Observed AS Connectivity (RIPE RIS)</h3>
                    <span class="text-xs font-mono text-muted">
                        {{ data.neighbourCounts?.unique ?? 0 }} unique neighbours
                    </span>
                </div>
                <div class="grid grid-cols-1 md:grid-cols-[1fr_auto_1fr] gap-3 items-start">
                    <!-- Left / Upstreams -->
                    <div class="space-y-1.5 min-w-0">
                        <p class="text-xs font-mono text-muted uppercase">Left / Upstreams</p>
                        <div v-if="data.neighbours.left.length" class="space-y-1">
                            <button
                                v-for="n in data.neighbours.left.slice(0, 8)"
                                :key="`flow-l-${n.asn}`"
                                type="button"
                                class="w-full text-left px-2.5 py-1.5 rounded border border-border bg-surface hover:bg-fg/5 transition-colors cursor-pointer space-y-1"
                                @click="$emit('select', n.asn)">
                                <div class="flex items-center justify-between gap-2 text-xs font-mono">
                                    <span class="font-bold text-fg shrink-0">{{ n.asn }}</span>
                                    <span class="text-muted truncate">{{ n.holder || `${n.power} paths` }}</span>
                                </div>
                                <div class="h-1 w-full bg-border rounded-full overflow-hidden">
                                    <div class="h-full bg-fg/70 rounded-full" :style="{ width: `${barWidth(n.power, maxLeftPower)}%` }" />
                                </div>
                            </button>
                        </div>
                        <p v-else class="text-xs text-muted">No upstream neighbours observed.</p>
                    </div>

                    <!-- Center ASN -->
                    <div class="hidden md:flex flex-col items-center justify-center self-center px-3 py-2 rounded-lg border border-fg/30 bg-inverse-bg text-inverse-fg font-mono text-xs font-bold shrink-0">
                        <span>{{ data.asn }}</span>
                    </div>

                    <!-- Right / Downstreams -->
                    <div class="space-y-1.5 min-w-0">
                        <p class="text-xs font-mono text-muted uppercase">Right / Downstreams</p>
                        <div v-if="data.neighbours.right.length" class="space-y-1">
                            <button
                                v-for="n in data.neighbours.right.slice(0, 8)"
                                :key="`flow-r-${n.asn}`"
                                type="button"
                                class="w-full text-left px-2.5 py-1.5 rounded border border-border bg-surface hover:bg-fg/5 transition-colors cursor-pointer space-y-1"
                                @click="$emit('select', n.asn)">
                                <div class="flex items-center justify-between gap-2 text-xs font-mono">
                                    <span class="font-bold text-fg shrink-0">{{ n.asn }}</span>
                                    <span class="text-muted truncate">{{ n.holder || `${n.power} paths` }}</span>
                                </div>
                                <div class="h-1 w-full bg-border rounded-full overflow-hidden">
                                    <div class="h-full bg-emerald-600/80 dark:bg-emerald-400/80 rounded-full" :style="{ width: `${barWidth(n.power, maxRightPower)}%` }" />
                                </div>
                            </button>
                        </div>
                        <p v-else class="text-xs text-muted">No downstream customers observed.</p>
                    </div>
                </div>
            </div>

            <!-- Metadata & PeeringDB Profile -->
            <div class="grid grid-cols-1 lg:grid-cols-2 gap-3">
                <div class="p-4 rounded-xl border border-border bg-bg/40 space-y-2.5">
                    <h3 class="text-xs font-mono uppercase tracking-wider text-muted">Network Profile & Policy</h3>
                    <dl class="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-2 text-xs">
                        <div>
                            <dt class="text-muted font-mono uppercase">RIR Block</dt>
                            <dd class="font-mono text-fg mt-0.5 break-all">
                                {{ data.rirBlock ? `${data.rirBlock.resource}${data.rirBlock.name ? ` (${data.rirBlock.name})` : ''}` : 'Unavailable' }}
                            </dd>
                        </div>
                        <div>
                            <dt class="text-muted font-mono uppercase">IRR AS-SET</dt>
                            <dd class="font-mono text-fg mt-0.5 break-all">{{ data.peeringDb?.irrAsSet || 'Unavailable' }}</dd>
                        </div>
                        <div>
                            <dt class="text-muted font-mono uppercase">Traffic / Ratio</dt>
                            <dd class="text-fg mt-0.5">
                                {{ [data.peeringDb?.infoTraffic, data.peeringDb?.infoRatio].filter(Boolean).join(' · ') || 'Unavailable' }}
                            </dd>
                        </div>
                        <div>
                            <dt class="text-muted font-mono uppercase">Scope</dt>
                            <dd class="text-fg mt-0.5">{{ data.peeringDb?.infoScope || 'Unavailable' }}</dd>
                        </div>
                        <div>
                            <dt class="text-muted font-mono uppercase">Suggested Prefix Limits</dt>
                            <dd class="font-mono text-fg mt-0.5">
                                <template v-if="data.peeringDb && (data.peeringDb.infoPrefixes4 !== null || data.peeringDb.infoPrefixes6 !== null)">
                                    v4: {{ data.peeringDb.infoPrefixes4 ?? '-' }} · v6: {{ data.peeringDb.infoPrefixes6 ?? '-' }}
                                </template>
                                <template v-else>Unavailable</template>
                            </dd>
                        </div>
                        <div>
                            <dt class="text-muted font-mono uppercase">IXP Capacity</dt>
                            <dd class="font-mono text-fg mt-0.5">
                                {{ data.peeringDb ? `${formatPortSpeed(data.peeringDb.totalIxpSpeedMbps)} across ${data.peeringDb.totalIxpCount} IXPs` : 'Unavailable' }}
                            </dd>
                        </div>
                    </dl>
                    <div v-if="profileLinks.length" class="pt-2 border-t border-border flex flex-wrap gap-2">
                        <a
                            v-for="link in profileLinks"
                            :key="link.label"
                            :href="link.href"
                            target="_blank"
                            rel="noopener noreferrer"
                            class="text-xs font-mono px-2.5 py-1 rounded border border-border bg-surface text-fg hover:bg-fg/5 transition-colors">
                            {{ link.label }} ↗
                        </a>
                    </div>
                </div>

                <div class="p-4 rounded-xl border border-border bg-bg/40 space-y-2.5">
                    <h3 class="text-xs font-mono uppercase tracking-wider text-muted">Abuse & Contacts</h3>
                    <ul v-if="data.abuseContacts.length" class="space-y-1 text-xs font-mono">
                        <li v-for="email in data.abuseContacts" :key="email" class="break-all">
                            <a :href="`mailto:${email}`" class="text-fg underline underline-offset-2 hover:text-muted">
                                {{ email }}
                            </a>
                        </li>
                    </ul>
                    <p v-else class="text-xs text-muted">No abuse contact published via RIPEstat.</p>
                    <div v-if="data.rirBlock?.desc" class="pt-2 border-t border-border">
                        <p class="text-xs font-mono uppercase text-muted">Allocation Note</p>
                        <p class="text-xs text-secondary mt-0.5">{{ data.rirBlock.desc }}</p>
                    </div>
                </div>
            </div>

            <!-- Detailed Neighbour Tables -->
            <div v-if="data.neighbours.left.length || data.neighbours.right.length || data.neighbours.uncertain.length" class="space-y-3">
                <div class="flex flex-wrap items-center gap-2">
                    <button
                        v-for="group in neighbourGroups"
                        :key="group.id"
                        type="button"
                        :class="[
                            'px-3 py-1.5 min-h-[44px] sm:min-h-0 rounded-lg border text-xs font-mono cursor-pointer transition-colors',
                            neighbourView === group.id
                                ? 'bg-inverse-bg text-inverse-fg border-inverse-bg'
                                : 'border-border bg-bg/60 text-secondary hover:text-fg',
                        ]"
                        @click="neighbourView = group.id">
                        {{ group.label }} ({{ group.items.length }})
                    </button>
                </div>

                <div v-if="activeNeighbours.length" class="overflow-x-auto border border-border rounded-lg">
                    <table class="w-full text-left font-mono text-xs">
                        <thead class="bg-bg/70 text-muted border-b border-border">
                            <tr>
                                <th class="px-3 py-2 font-semibold">ASN</th>
                                <th class="px-3 py-2 font-semibold">Name (PeeringDB)</th>
                                <th class="px-3 py-2 font-semibold text-right">Power</th>
                                <th class="px-3 py-2 font-semibold text-right">v4 Peers</th>
                                <th class="px-3 py-2 font-semibold text-right">v6 Peers</th>
                            </tr>
                        </thead>
                        <tbody class="divide-y divide-border">
                            <tr v-for="n in activeNeighbours" :key="`tbl-${n.type}-${n.asn}`" class="hover:bg-fg/5">
                                <td class="px-3 py-2 whitespace-nowrap">
                                    <button
                                        type="button"
                                        class="font-bold text-fg underline underline-offset-2 hover:text-muted cursor-pointer"
                                        @click="$emit('select', n.asn)">
                                        {{ n.asn }}
                                    </button>
                                </td>
                                <td class="px-3 py-2 text-secondary font-sans">{{ n.holder || '-' }}</td>
                                <td class="px-3 py-2 text-fg text-right tabular-nums">{{ n.power }}</td>
                                <td class="px-3 py-2 text-muted text-right tabular-nums">{{ n.v4Peers }}</td>
                                <td class="px-3 py-2 text-muted text-right tabular-nums">{{ n.v6Peers }}</td>
                            </tr>
                        </tbody>
                    </table>
                </div>
            </div>
        </div>

        <!-- Prefixes Tab -->
        <div v-else-if="activeTab === 'prefixes'" class="space-y-3">
            <div class="flex flex-col sm:flex-row gap-2">
                <label for="bgp-prefix-filter" class="sr-only">Filter prefixes</label>
                <input
                    id="bgp-prefix-filter"
                    v-model="prefixFilter"
                    type="text"
                    placeholder="Filter prefixes (e.g. 1.1.1 or 2606:)..."
                    autocomplete="off"
                    class="flex-1 min-w-0 px-3 py-2 min-h-[44px] sm:min-h-0 rounded-lg border border-border bg-bg text-fg placeholder:text-muted font-mono text-xs focus:outline-none focus:ring-2 focus:ring-inverse-bg">
                <div class="flex gap-1.5 shrink-0">
                    <button
                        v-for="fam in (['all', 'IPv4', 'IPv6'] as const)"
                        :key="fam"
                        type="button"
                        :class="[
                            'px-3 py-1.5 min-h-[44px] sm:min-h-0 rounded-lg border text-xs font-mono cursor-pointer transition-colors',
                            prefixFamilyFilter === fam
                                ? 'bg-inverse-bg text-inverse-fg border-inverse-bg'
                                : 'border-border bg-bg/60 text-secondary hover:text-fg',
                        ]"
                        @click="prefixFamilyFilter = fam">
                        {{ fam === 'all' ? 'All' : fam }}
                    </button>
                </div>
            </div>

            <p class="text-xs font-mono text-muted">
                Showing {{ filteredPrefixes.length }} of {{ data.prefixes.length }} loaded prefixes
                <span v-if="data.truncated"> ({{ data.totalPrefixes }} total announced)</span>. Click any prefix to inspect routes & RPKI.
            </p>

            <div v-if="filteredPrefixes.length" class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-1.5">
                <button
                    v-for="item in filteredPrefixes"
                    :key="item.prefix"
                    type="button"
                    class="flex items-center justify-between gap-2 px-3 py-2 min-h-[44px] sm:min-h-0 rounded-lg border border-border bg-surface hover:bg-fg/5 text-left font-mono text-xs transition-colors cursor-pointer"
                    @click="$emit('select', item.prefix)">
                    <span class="text-fg font-semibold break-all">{{ item.prefix }}</span>
                    <span class="text-muted shrink-0">{{ item.family }}</span>
                </button>
            </div>
            <p v-else class="text-sm text-muted">No prefixes match your filter.</p>
        </div>

        <!-- IXPs & Peering Tab -->
        <div v-else-if="activeTab === 'peering'" class="space-y-4">
            <div v-if="!data.peeringDb" class="p-4 rounded-lg border border-border bg-bg/40 text-sm text-muted">
                No PeeringDB record found for {{ data.asn }}.
            </div>

            <template v-else>
                <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                    <label for="bgp-ixp-filter" class="sr-only">Filter Internet Exchanges</label>
                    <input
                        id="bgp-ixp-filter"
                        v-model="ixpFilter"
                        type="text"
                        placeholder="Filter IXPs or IPs..."
                        autocomplete="off"
                        class="flex-1 min-w-0 px-3 py-2 min-h-[44px] sm:min-h-0 rounded-lg border border-border bg-bg text-fg placeholder:text-muted font-mono text-xs focus:outline-none focus:ring-2 focus:ring-inverse-bg">
                    <span class="text-xs font-mono text-muted shrink-0">
                        Total port capacity: <strong class="text-fg">{{ formatPortSpeed(data.peeringDb.totalIxpSpeedMbps) }}</strong>
                    </span>
                </div>

                <div v-if="filteredIxps.length" class="overflow-x-auto border border-border rounded-lg">
                    <table class="w-full text-left font-mono text-xs">
                        <thead class="bg-bg/70 text-muted border-b border-border">
                            <tr>
                                <th class="px-3 py-2 font-semibold">Exchange</th>
                                <th class="px-3 py-2 font-semibold text-right">Speed</th>
                                <th class="px-3 py-2 font-semibold">IPv4</th>
                                <th class="px-3 py-2 font-semibold">IPv6</th>
                                <th class="px-3 py-2 font-semibold">RS</th>
                            </tr>
                        </thead>
                        <tbody class="divide-y divide-border">
                            <tr v-for="ixp in filteredIxps" :key="`${ixp.id}-${ixp.ip4 || ixp.ip6}`" class="hover:bg-fg/5">
                                <td class="px-3 py-2 text-fg font-sans font-medium">{{ ixp.name }}</td>
                                <td class="px-3 py-2 text-fg text-right tabular-nums whitespace-nowrap">{{ formatPortSpeed(ixp.speedMbps) }}</td>
                                <td class="px-3 py-2 text-secondary whitespace-nowrap">{{ ixp.ip4 || '-' }}</td>
                                <td class="px-3 py-2 text-secondary break-all">{{ ixp.ip6 || '-' }}</td>
                                <td class="px-3 py-2 whitespace-nowrap">
                                    <span
                                        v-if="ixp.isRsPeer"
                                        class="px-1.5 py-0.5 rounded-full border border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 font-bold">
                                        Yes
                                    </span>
                                    <span v-else class="text-muted">No</span>
                                </td>
                            </tr>
                        </tbody>
                    </table>
                </div>
                <p v-else class="text-sm text-muted">No Internet Exchange entries match your filter.</p>

                <div v-if="data.peeringDb.facilities.length" class="space-y-2">
                    <h3 class="text-xs font-mono uppercase tracking-wider text-muted">
                        Facilities ({{ data.peeringDb.facilities.length }}{{ data.peeringDb.totalFacilityCount > data.peeringDb.facilities.length ? ` of ${data.peeringDb.totalFacilityCount}` : '' }})
                    </h3>
                    <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                        <div
                            v-for="fac in data.peeringDb.facilities"
                            :key="fac.id"
                            class="p-2.5 rounded-lg border border-border bg-bg/40 text-xs">
                            <p class="font-semibold text-fg">{{ fac.name }}</p>
                            <p v-if="fac.city || fac.country" class="text-muted mt-0.5">
                                {{ [fac.city, fac.country].filter(Boolean).join(', ') }}
                            </p>
                        </div>
                    </div>
                </div>
            </template>
        </div>

        <!-- IRR Consistency Tab -->
        <div v-else-if="activeTab === 'consistency'" class="space-y-3">
            <div v-if="consistencyLoading" class="p-6 text-center text-sm font-mono text-muted">
                Checking BGP vs IRR route objects for {{ data.asn }}...
            </div>
            <div v-else-if="consistencyError" role="alert" class="p-3 rounded-lg border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/40 text-sm text-red-700 dark:text-red-300 flex flex-wrap items-center justify-between gap-2">
                <span>{{ consistencyError }}</span>
                <button type="button" class="underline cursor-pointer text-xs font-mono" @click="loadConsistency">Retry</button>
            </div>
            <template v-else-if="consistency">
                <dl class="grid grid-cols-3 gap-2 text-xs font-mono">
                    <div class="p-3 rounded-lg border border-border bg-bg/40">
                        <dt class="text-muted uppercase">In Both</dt>
                        <dd class="mt-0.5 text-base font-bold text-emerald-700 dark:text-emerald-400 tabular-nums">{{ consistency.inBothCount }}</dd>
                    </div>
                    <div class="p-3 rounded-lg border border-border bg-bg/40">
                        <dt class="text-muted uppercase">BGP Only</dt>
                        <dd class="mt-0.5 text-base font-bold text-amber-800 dark:text-amber-300 tabular-nums">{{ consistency.inBgpOnlyCount }}</dd>
                    </div>
                    <div class="p-3 rounded-lg border border-border bg-bg/40">
                        <dt class="text-muted uppercase">WHOIS Only</dt>
                        <dd class="mt-0.5 text-base font-bold text-fg tabular-nums">{{ consistency.inWhoisOnlyCount }}</dd>
                    </div>
                </dl>

                <div class="flex flex-wrap items-center justify-between gap-2">
                    <button
                        type="button"
                        :class="[
                            'px-3 py-1.5 min-h-[44px] sm:min-h-0 rounded-lg border text-xs font-mono cursor-pointer transition-colors',
                            mismatchOnly
                                ? 'bg-inverse-bg text-inverse-fg border-inverse-bg'
                                : 'border-border bg-bg/60 text-secondary hover:text-fg',
                        ]"
                        @click="mismatchOnly = !mismatchOnly">
                        {{ mismatchOnly ? 'Showing Mismatches Only' : 'Show Mismatches Only' }}
                    </button>
                    <span v-if="consistency.authority" class="text-xs font-mono text-muted">Authority: {{ consistency.authority }}</span>
                </div>

                <div v-if="filteredConsistency.length" class="overflow-x-auto border border-border rounded-lg">
                    <table class="w-full text-left font-mono text-xs">
                        <thead class="bg-bg/70 text-muted border-b border-border">
                            <tr>
                                <th class="px-3 py-2 font-semibold">Prefix</th>
                                <th class="px-3 py-2 font-semibold">In BGP</th>
                                <th class="px-3 py-2 font-semibold">In IRR/WHOIS</th>
                            </tr>
                        </thead>
                        <tbody class="divide-y divide-border">
                            <tr v-for="row in filteredConsistency" :key="row.prefix" class="hover:bg-fg/5">
                                <td class="px-3 py-2">
                                    <button
                                        type="button"
                                        class="text-fg font-semibold underline underline-offset-2 hover:text-muted cursor-pointer break-all text-left"
                                        @click="$emit('select', row.prefix)">
                                        {{ row.prefix }}
                                    </button>
                                </td>
                                <td class="px-3 py-2">
                                    <span :class="row.inBgp ? 'text-emerald-700 dark:text-emerald-400 font-bold' : 'text-muted'">
                                        {{ row.inBgp ? 'Yes' : 'No' }}
                                    </span>
                                </td>
                                <td class="px-3 py-2">
                                    <span :class="row.inWhois ? 'text-emerald-700 dark:text-emerald-400 font-bold' : 'text-amber-800 dark:text-amber-300 font-bold'">
                                        {{ row.inWhois ? 'Yes' : 'No' }}
                                    </span>
                                </td>
                            </tr>
                        </tbody>
                    </table>
                </div>
                <p v-else class="text-sm text-muted">No prefixes match the current filter.</p>
            </template>
        </div>

        <!-- WHOIS Tab -->
        <div v-else-if="activeTab === 'whois'" class="space-y-3">
            <div v-if="whoisLoading" class="p-6 text-center text-sm font-mono text-muted">
                Fetching RIR/IRR WHOIS records for {{ data.asn }}...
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
                <p v-else class="text-sm text-muted">No WHOIS records returned.</p>
            </template>
        </div>
    </div>
</template>

<script setup lang="ts">
import type { BgpAsnResult, BgpConsistencyResult, BgpWhoisResult } from '~~/shared/utils/bgp'
import { buildBgpToolsExternalUrl, formatPortSpeed } from '~/utils/bgp-format'

type AsnTab = 'overview' | 'prefixes' | 'peering' | 'consistency' | 'whois'

const props = defineProps<{
    data: BgpAsnResult
    latencyMs: number | null
    copiedJson: boolean
}>()

defineEmits<{
    select: [query: string]
    copyJson: []
}>()

const activeTab = ref<AsnTab>('overview')
const neighbourView = ref<'left' | 'right' | 'uncertain'>('left')
const prefixFilter = ref('')
const prefixFamilyFilter = ref<'all' | 'IPv4' | 'IPv6'>('all')
const ixpFilter = ref('')
const mismatchOnly = ref(false)

const consistency = ref<BgpConsistencyResult | null>(null)
const consistencyLoading = ref(false)
const consistencyError = ref('')
const whois = ref<BgpWhoisResult | null>(null)
const whoisLoading = ref(false)
const whoisError = ref('')

const bgpToolsUrl = computed(() => buildBgpToolsExternalUrl(props.data))

const subTabs = computed<Array<{ id: AsnTab; label: string }>>(() => [
    { id: 'overview', label: 'Overview' },
    { id: 'prefixes', label: `Prefixes (${props.data.totalPrefixes})` },
    { id: 'peering', label: `IXPs (${props.data.peeringDb?.totalIxpCount ?? 0})` },
    { id: 'consistency', label: 'IRR Consistency' },
    { id: 'whois', label: 'WHOIS' },
])

const maxLeftPower = computed(() => Math.max(1, ...props.data.neighbours.left.slice(0, 8).map(n => n.power)))
const maxRightPower = computed(() => Math.max(1, ...props.data.neighbours.right.slice(0, 8).map(n => n.power)))
const barWidth = (power: number, max: number) => Math.max(6, Math.round((power / max) * 100))

const neighbourGroups = computed(() => [
    { id: 'left' as const, label: 'Upstreams / Left', items: props.data.neighbours.left },
    { id: 'right' as const, label: 'Downstreams / Right', items: props.data.neighbours.right },
    { id: 'uncertain' as const, label: 'Uncertain / Peers', items: props.data.neighbours.uncertain },
])

const activeNeighbours = computed(() => props.data.neighbours[neighbourView.value] || [])

const profileLinks = computed(() => {
    const pdb = props.data.peeringDb
    if (!pdb) return []
    const items: Array<{ label: string; href: string }> = []
    if (pdb.website) items.push({ label: 'Website', href: pdb.website })
    if (pdb.lookingGlass) items.push({ label: 'Looking Glass', href: pdb.lookingGlass })
    if (pdb.routeServer) items.push({ label: 'Route Server', href: pdb.routeServer })
    if (pdb.policyUrl) items.push({ label: 'Peering Policy', href: pdb.policyUrl })
    return items
})

const filteredPrefixes = computed(() => {
    const q = prefixFilter.value.trim().toLowerCase()
    return props.data.prefixes.filter((item) => {
        if (prefixFamilyFilter.value !== 'all' && item.family !== prefixFamilyFilter.value) return false
        return !q || item.prefix.toLowerCase().includes(q)
    })
})

const filteredIxps = computed(() => {
    const list = props.data.peeringDb?.ixps || []
    const q = ixpFilter.value.trim().toLowerCase()
    if (!q) return list
    return list.filter(ixp =>
        ixp.name.toLowerCase().includes(q)
        || (ixp.ip4?.toLowerCase().includes(q) ?? false)
        || (ixp.ip6?.toLowerCase().includes(q) ?? false),
    )
})

const filteredConsistency = computed(() => {
    const list = consistency.value?.prefixes || []
    return mismatchOnly.value ? list.filter(row => row.inBgp !== row.inWhois) : list
})

const loadConsistency = async () => {
    consistencyLoading.value = true
    consistencyError.value = ''
    try {
        consistency.value = await $fetch<BgpConsistencyResult>('/api/bgp', {
            query: { query: props.data.asn, view: 'consistency' },
        })
    } catch (err) {
        consistencyError.value = (err as { data?: { statusMessage?: string } })?.data?.statusMessage || 'IRR consistency query failed.'
    } finally {
        consistencyLoading.value = false
    }
}

const loadWhois = async () => {
    whoisLoading.value = true
    whoisError.value = ''
    try {
        whois.value = await $fetch<BgpWhoisResult>('/api/bgp', {
            query: { query: props.data.asn, view: 'whois' },
        })
    } catch (err) {
        whoisError.value = (err as { data?: { statusMessage?: string } })?.data?.statusMessage || 'WHOIS query failed.'
    } finally {
        whoisLoading.value = false
    }
}

const switchTab = (tab: AsnTab) => {
    activeTab.value = tab
    if (tab === 'consistency' && !consistency.value && !consistencyLoading.value) {
        loadConsistency()
    } else if (tab === 'whois' && !whois.value && !whoisLoading.value) {
        loadWhois()
    }
}

watch(() => props.data.asn, () => {
    activeTab.value = 'overview'
    neighbourView.value = props.data.neighbours.left.length ? 'left' : (props.data.neighbours.right.length ? 'right' : 'uncertain')
    prefixFilter.value = ''
    prefixFamilyFilter.value = 'all'
    ixpFilter.value = ''
    mismatchOnly.value = false
    consistency.value = null
    consistencyError.value = ''
    whois.value = null
    whoisError.value = ''
}, { immediate: true })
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