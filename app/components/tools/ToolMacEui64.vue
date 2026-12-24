<template>
    <div class="space-y-4">
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div>
                <label for="mac-input" class="block text-xs font-mono uppercase tracking-wider text-muted mb-1">
                    MAC Address
                </label>
                <input
                    id="mac-input"
                    v-model="macInput"
                    type="text"
                    placeholder="52:54:00:12:34:56"
                    autocomplete="off"
                    autocapitalize="off"
                    spellcheck="false"
                    class="w-full min-w-0 px-3 py-2 min-h-[44px] rounded-lg border border-border bg-bg text-fg placeholder:text-muted font-mono text-sm focus:outline-none focus:ring-2 focus:ring-inverse-bg">
            </div>
            <div>
                <label for="mac-prefix" class="block text-xs font-mono uppercase tracking-wider text-muted mb-1">
                    Optional /64 Prefix (SLAAC)
                </label>
                <input
                    id="mac-prefix"
                    v-model="prefixInput"
                    type="text"
                    placeholder="2001:db8:1:2::/64"
                    autocomplete="off"
                    autocapitalize="off"
                    spellcheck="false"
                    class="w-full min-w-0 px-3 py-2 min-h-[44px] rounded-lg border border-border bg-bg text-fg placeholder:text-muted font-mono text-sm focus:outline-none focus:ring-2 focus:ring-inverse-bg">
            </div>
        </div>

        <div class="flex flex-wrap gap-2">
            <button
                v-for="preset in presets"
                :key="preset"
                type="button"
                class="px-3 py-1.5 min-h-[44px] sm:min-h-0 rounded-lg border border-border bg-bg/60 hover:bg-fg/5 text-xs font-mono text-secondary hover:text-fg transition-colors cursor-pointer"
                @click="macInput = preset">
                {{ preset }}
            </button>
        </div>

        <div v-if="!macInput.trim()" class="p-4 rounded-lg border border-border bg-bg/40 text-sm text-muted">
            Enter a 48-bit MAC address in colon, hyphen, Cisco dotted, or bare hex format.
        </div>

        <div v-else-if="!result" role="alert" class="p-3 rounded-lg border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/40 text-sm text-red-700 dark:text-red-300">
            Invalid MAC address. Expected 12 hex digits (e.g. 52:54:00:12:34:56 or aabb.ccdd.eeff).
        </div>

        <div v-else class="space-y-3">
            <div class="flex flex-wrap items-center gap-2 text-xs font-mono">
                <span class="px-2 py-0.5 rounded-full border border-border text-fg">
                    OUI: {{ result.oui }}
                </span>
                <span class="px-2 py-0.5 rounded-full border border-border text-muted">
                    {{ result.isMulticast ? 'Multicast' : 'Unicast' }}
                </span>
                <span class="px-2 py-0.5 rounded-full border border-border text-muted">
                    {{ result.isLocallyAdministered ? 'Locally Administered (U/L=1)' : 'Universally Administered (U/L=0)' }}
                </span>
            </div>

            <div class="space-y-2.5">
                <div class="p-3.5 rounded-lg border border-border bg-bg/40 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                    <div class="min-w-0">
                        <p class="text-xs font-mono uppercase tracking-wider text-muted">Modified EUI-64 Interface ID</p>
                        <p class="mt-1 text-base sm:text-lg font-mono font-bold text-fg tabular-nums break-all">
                            {{ result.eui64 }}
                        </p>
                    </div>
                    <button
                        type="button"
                        class="text-xs font-mono text-muted hover:text-fg border border-border rounded-md px-3 py-1.5 min-h-[44px] sm:min-h-0 cursor-pointer transition-colors shrink-0"
                        @click="copyValue(result.eui64, 'eui64')">
                        {{ copiedKey === 'eui64' ? 'Copied' : 'Copy' }}
                    </button>
                </div>

                <div class="p-3.5 rounded-lg border border-border bg-bg/40 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                    <div class="min-w-0">
                        <p class="text-xs font-mono uppercase tracking-wider text-muted">IPv6 Link-Local Address</p>
                        <p class="mt-1 text-base sm:text-lg font-mono font-bold text-fg tabular-nums break-all">
                            {{ result.linkLocal }}
                        </p>
                    </div>
                    <button
                        type="button"
                        class="text-xs font-mono text-muted hover:text-fg border border-border rounded-md px-3 py-1.5 min-h-[44px] sm:min-h-0 cursor-pointer transition-colors shrink-0"
                        @click="copyValue(result.linkLocal, 'linkLocal')">
                        {{ copiedKey === 'linkLocal' ? 'Copied' : 'Copy' }}
                    </button>
                </div>

                <div
                    v-if="prefixInput.trim()"
                    class="p-3.5 rounded-lg border border-border bg-bg/40 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                    <div class="min-w-0">
                        <p class="text-xs font-mono uppercase tracking-wider text-muted">Derived SLAAC /64 Address</p>
                        <p v-if="result.slaacAddress" class="mt-1 text-base sm:text-lg font-mono font-bold text-fg tabular-nums break-all">
                            {{ result.slaacAddress }}
                        </p>
                        <p v-else class="mt-1 text-xs text-red-700 dark:text-red-400">
                            Enter a valid IPv6 prefix with length /64 or shorter.
                        </p>
                    </div>
                    <button
                        v-if="result.slaacAddress"
                        type="button"
                        class="text-xs font-mono text-muted hover:text-fg border border-border rounded-md px-3 py-1.5 min-h-[44px] sm:min-h-0 cursor-pointer transition-colors shrink-0"
                        @click="copyValue(result.slaacAddress, 'slaac')">
                        {{ copiedKey === 'slaac' ? 'Copied' : 'Copy' }}
                    </button>
                </div>
            </div>

            <div class="p-3.5 rounded-lg border border-border bg-bg/40 space-y-2">
                <p class="text-xs font-mono uppercase tracking-wider text-muted">Vendor Notations</p>
                <dl class="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs font-mono">
                    <div class="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded border border-border bg-surface">
                        <dt class="text-muted">Linux / MikroTik</dt>
                        <dd class="text-fg font-semibold">{{ result.formats.colonLower }}</dd>
                    </div>
                    <div class="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded border border-border bg-surface">
                        <dt class="text-muted">Colon Upper</dt>
                        <dd class="text-fg font-semibold">{{ result.formats.colonUpper }}</dd>
                    </div>
                    <div class="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded border border-border bg-surface">
                        <dt class="text-muted">Windows / IEEE</dt>
                        <dd class="text-fg font-semibold">{{ result.formats.hyphenUpper }}</dd>
                    </div>
                    <div class="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded border border-border bg-surface">
                        <dt class="text-muted">Cisco Dotted</dt>
                        <dd class="text-fg font-semibold">{{ result.formats.ciscoDotted }}</dd>
                    </div>
                </dl>
            </div>
        </div>

        <p class="text-xs text-muted">
            Inserts <code>ff:fe</code> into the middle of the MAC address and flips the U/L bit (bit 7 of byte 0) per RFC 4291. Runs locally in your browser.
        </p>
    </div>
</template>

<script setup lang="ts">
import { convertMacEui64 } from '~/utils/network-tools'

const presets = ['52:54:00:12:34:56', 'AA-BB-CC-DD-EE-FF', 'aabb.ccdd.eeff']
const macInput = ref('52:54:00:12:34:56')
const prefixInput = ref('2001:db8:1:2::/64')
const copiedKey = ref<'eui64' | 'linkLocal' | 'slaac' | null>(null)
let copyTimer: ReturnType<typeof setTimeout> | null = null

const result = computed(() => convertMacEui64(macInput.value, prefixInput.value))

const copyValue = async (val: string, key: 'eui64' | 'linkLocal' | 'slaac') => {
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