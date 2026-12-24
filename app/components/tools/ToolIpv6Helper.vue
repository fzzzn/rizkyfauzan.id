<template>
    <div class="space-y-4">
        <div class="flex flex-col sm:flex-row gap-2.5">
            <label for="ipv6-helper-input" class="sr-only">IPv6 address</label>
            <input
                id="ipv6-helper-input"
                v-model="ipv6Input"
                type="text"
                placeholder="2001:0db8:0000:0000:0000:ff00:0042:8329"
                autocomplete="off"
                autocapitalize="off"
                spellcheck="false"
                class="flex-1 min-w-0 px-3 py-2 min-h-[44px] rounded-lg border border-border bg-bg text-fg placeholder:text-muted font-mono text-sm focus:outline-none focus:ring-2 focus:ring-inverse-bg">
            <div class="flex flex-wrap gap-2 shrink-0">
                <button
                    v-for="preset in presets"
                    :key="preset.label"
                    type="button"
                    class="px-3 py-2 min-h-[44px] rounded-lg border border-border bg-bg/60 hover:bg-fg/5 text-xs font-mono text-secondary hover:text-fg transition-colors cursor-pointer"
                    @click="ipv6Input = preset.value">
                    {{ preset.label }}
                </button>
            </div>
        </div>

        <div v-if="!ipv6Input.trim()" class="p-4 rounded-lg border border-border bg-bg/40 text-sm text-muted">
            Paste any IPv6 address (compressed or expanded) to normalize it per RFC 5952, classify its scope, and generate its <code>ip6.arpa</code> PTR record.
        </div>

        <div v-else-if="!info" role="alert" class="p-3 rounded-lg border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/40 text-sm text-red-700 dark:text-red-300">
            Invalid IPv6 address format.
        </div>

        <div v-else class="space-y-3">
            <div class="p-4 rounded-lg border border-border bg-bg/40 space-y-2">
                <div class="flex flex-wrap items-center gap-2">
                    <span
                        :class="[
                            'text-xs font-mono font-bold px-2 py-0.5 rounded-full border whitespace-nowrap',
                            info.scope.isPublic
                                ? 'bg-emerald-500/10 border-emerald-500/40 text-emerald-700 dark:text-emerald-400'
                                : 'border-border text-muted',
                        ]">
                        {{ info.scope.label }}
                    </span>
                    <span v-if="info.prefix !== null" class="text-xs font-mono px-2 py-0.5 rounded-full border border-border text-muted whitespace-nowrap">
                        /{{ info.prefix }}
                    </span>
                </div>
                <p class="text-xs text-muted">{{ info.scope.description }}</p>
            </div>

            <div class="space-y-2.5">
                <div class="p-3.5 rounded-lg border border-border bg-bg/40 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                    <div class="min-w-0">
                        <p class="text-xs font-mono uppercase tracking-wider text-muted">Compressed (RFC 5952)</p>
                        <p class="mt-1 text-base sm:text-lg font-mono font-bold text-fg tabular-nums break-all">
                            {{ info.compressed }}
                        </p>
                    </div>
                    <button
                        type="button"
                        class="text-xs font-mono text-muted hover:text-fg border border-border rounded-md px-3 py-1.5 min-h-[44px] sm:min-h-0 cursor-pointer transition-colors shrink-0"
                        @click="copyValue(info.compressed, 'compressed')">
                        {{ copiedKey === 'compressed' ? 'Copied' : 'Copy' }}
                    </button>
                </div>

                <div class="p-3.5 rounded-lg border border-border bg-bg/40 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                    <div class="min-w-0">
                        <p class="text-xs font-mono uppercase tracking-wider text-muted">Expanded (Full 128-bit)</p>
                        <p class="mt-1 text-sm sm:text-base font-mono font-bold text-fg tabular-nums break-all">
                            {{ info.expanded }}
                        </p>
                    </div>
                    <button
                        type="button"
                        class="text-xs font-mono text-muted hover:text-fg border border-border rounded-md px-3 py-1.5 min-h-[44px] sm:min-h-0 cursor-pointer transition-colors shrink-0"
                        @click="copyValue(info.expanded, 'expanded')">
                        {{ copiedKey === 'expanded' ? 'Copied' : 'Copy' }}
                    </button>
                </div>

                <div class="p-3.5 rounded-lg border border-border bg-bg/40 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                    <div class="min-w-0">
                        <p class="text-xs font-mono uppercase tracking-wider text-muted">Reverse DNS (ip6.arpa PTR)</p>
                        <p class="mt-1 text-xs font-mono text-fg break-all">
                            {{ info.ptr }}
                        </p>
                    </div>
                    <button
                        type="button"
                        class="text-xs font-mono text-muted hover:text-fg border border-border rounded-md px-3 py-1.5 min-h-[44px] sm:min-h-0 cursor-pointer transition-colors shrink-0"
                        @click="copyValue(info.ptr, 'ptr')">
                        {{ copiedKey === 'ptr' ? 'Copied' : 'Copy' }}
                    </button>
                </div>
            </div>

            <dl class="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
                <div class="p-3.5 rounded-lg border border-border bg-bg/40">
                    <dt class="text-xs font-mono uppercase tracking-wider text-muted">Solicited-Node Multicast</dt>
                    <dd class="mt-1 font-mono text-xs sm:text-sm font-semibold text-fg break-all">
                        {{ info.solicitedNodeMulticast }}
                    </dd>
                </div>
                <div class="p-3.5 rounded-lg border border-border bg-bg/40">
                    <dt class="text-xs font-mono uppercase tracking-wider text-muted">Embedded IPv4</dt>
                    <dd class="mt-1 font-mono text-xs sm:text-sm font-semibold text-fg">
                        {{ info.embeddedIpv4 || 'None (not IPv4-mapped / NAT64)' }}
                    </dd>
                </div>
            </dl>

            <details class="border border-border rounded-lg bg-bg/40">
                <summary class="px-3 py-2 text-xs font-mono text-muted hover:text-fg cursor-pointer select-none">
                    Hextet Binary Breakdown (128 bits)
                </summary>
                <div class="px-3 pb-3 grid grid-cols-1 sm:grid-cols-2 gap-1.5 font-mono text-xs">
                    <div
                        v-for="(bin, idx) in info.binaryGroups"
                        :key="`hex-${idx}`"
                        class="flex items-center justify-between gap-2 px-2.5 py-1 rounded border border-border bg-surface">
                        <span class="text-muted">H{{ idx + 1 }} · {{ info.groups[idx] }}</span>
                        <span class="text-fg tabular-nums">{{ bin }}</span>
                    </div>
                </div>
            </details>
        </div>

        <p class="text-xs text-muted">
            Runs locally in your browser with RFC 5952 compression rules and full 32-nibble <code>ip6.arpa</code> reversal.
        </p>
    </div>
</template>

<script setup lang="ts">
import { inspectIpv6 } from '~/utils/network-tools'

const presets = [
    { label: 'Docs', value: '2001:0db8:0000:0000:0000:ff00:0042:8329' },
    { label: 'DNS', value: '2606:4700:4700::1111' },
    { label: 'NAT64', value: '64:ff9b::101:101' },
]

const ipv6Input = ref('2001:0db8:0000:0000:0000:ff00:0042:8329')
const copiedKey = ref<'compressed' | 'expanded' | 'ptr' | null>(null)
let copyTimer: ReturnType<typeof setTimeout> | null = null

const info = computed(() => inspectIpv6(ipv6Input.value))

const copyValue = async (val: string, key: 'compressed' | 'expanded' | 'ptr') => {
    try {
        await navigator.clipboard.writeText(val)
        copiedKey.value = key
        if (copyTimer) clearTimeout(copyTimer)
        copyTimer = setTimeout(() => {
            copiedKey.value = null
        }, 2000)
    } catch {
        // Ignore clipboard errors in restricted contexts.
    }
}

onUnmounted(() => {
    if (copyTimer) clearTimeout(copyTimer)
})
</script>