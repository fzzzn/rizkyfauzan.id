<template>
    <div class="space-y-4">
        <div class="flex flex-col sm:flex-row gap-2.5">
            <label for="subnet-input" class="sr-only">IPv4 or IPv6 CIDR block</label>
            <input
                id="subnet-input"
                v-model="cidrInput"
                type="text"
                placeholder="192.168.10.0/24 or 2001:db8::/48"
                autocomplete="off"
                autocapitalize="off"
                spellcheck="false"
                class="flex-1 min-w-0 px-3 py-2 min-h-[44px] rounded-lg border border-border bg-bg text-fg placeholder:text-muted font-mono text-sm focus:outline-none focus:ring-2 focus:ring-inverse-bg">
            <div class="flex flex-wrap gap-2 shrink-0">
                <button
                    v-for="preset in presets"
                    :key="preset"
                    type="button"
                    class="px-3 py-2 min-h-[44px] rounded-lg border border-border bg-bg/60 hover:bg-fg/5 text-xs font-mono text-secondary hover:text-fg transition-colors cursor-pointer"
                    @click="cidrInput = preset">
                    {{ preset }}
                </button>
            </div>
        </div>

        <div v-if="!cidrInput.trim()" class="p-4 rounded-lg border border-border bg-bg/40 text-sm text-muted">
            Enter an IPv4 CIDR (<code>10.0.0.0/22</code>), IPv4 with netmask (<code>192.168.1.5 255.255.255.0</code>), or IPv6 prefix (<code>2001:db8::/48</code>).
        </div>

        <div v-else-if="!calc" role="alert" class="p-3 rounded-lg border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/40 text-sm text-red-700 dark:text-red-300">
            Invalid IPv4/IPv6 CIDR or netmask notation.
        </div>

        <div v-else class="space-y-4">
            <!-- Summary -->
            <div class="p-4 rounded-lg border border-border bg-bg/40 flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
                <div class="min-w-0 space-y-1.5">
                    <div class="flex flex-wrap items-center gap-2">
                        <span class="text-xs font-mono font-bold px-2 py-0.5 rounded-full border border-border text-muted whitespace-nowrap">
                            {{ calc.family }} /{{ calc.prefix }}
                        </span>
                        <span
                            :class="[
                                'text-xs font-mono font-bold px-2 py-0.5 rounded-full border whitespace-nowrap',
                                calc.scope.isPublic
                                    ? 'bg-emerald-500/10 border-emerald-500/40 text-emerald-700 dark:text-emerald-400'
                                    : 'border-border text-muted',
                            ]">
                            {{ calc.scope.label }}
                        </span>
                    </div>
                    <p class="text-base sm:text-xl font-mono font-bold text-fg tabular-nums break-all">
                        {{ calc.cidr }}
                    </p>
                    <p v-if="calc.networkExpanded" class="text-xs font-mono text-muted break-all">
                        Expanded: {{ calc.networkExpanded }}/{{ calc.prefix }}
                    </p>
                </div>
                <button
                    type="button"
                    class="text-xs font-mono text-muted hover:text-fg border border-border rounded-md px-3 py-1.5 min-h-[44px] sm:min-h-0 cursor-pointer transition-colors shrink-0"
                    @click="copyCidr">
                    {{ copied ? 'Copied' : 'Copy CIDR' }}
                </button>
            </div>

            <!-- Details Grid -->
            <dl class="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
                <div class="p-3.5 rounded-lg border border-border bg-bg/40">
                    <dt class="text-xs font-mono uppercase tracking-wider text-muted">Network Address</dt>
                    <dd class="mt-1 font-mono font-semibold text-fg tabular-nums break-all">{{ calc.network }}</dd>
                </div>
                <div v-if="calc.family === 'IPv4'" class="p-3.5 rounded-lg border border-border bg-bg/40">
                    <dt class="text-xs font-mono uppercase tracking-wider text-muted">Broadcast Address</dt>
                    <dd class="mt-1 font-mono font-semibold text-fg tabular-nums">{{ calc.broadcast }}</dd>
                </div>
                <div v-else class="p-3.5 rounded-lg border border-border bg-bg/40">
                    <dt class="text-xs font-mono uppercase tracking-wider text-muted">/64 Subnets</dt>
                    <dd class="mt-1 font-mono font-semibold text-fg tabular-nums">
                        {{ calc.subnet64Count !== undefined ? formatBigIntCompact(calc.subnet64Count) : 'N/A (prefix > /64)' }}
                    </dd>
                </div>
                <div class="p-3.5 rounded-lg border border-border bg-bg/40">
                    <dt class="text-xs font-mono uppercase tracking-wider text-muted">
                        {{ calc.family === 'IPv4' ? 'First Usable Host' : 'Range Start' }}
                    </dt>
                    <dd class="mt-1 font-mono font-semibold text-fg tabular-nums break-all">{{ calc.firstUsable }}</dd>
                </div>
                <div class="p-3.5 rounded-lg border border-border bg-bg/40">
                    <dt class="text-xs font-mono uppercase tracking-wider text-muted">
                        {{ calc.family === 'IPv4' ? 'Last Usable Host' : 'Range End' }}
                    </dt>
                    <dd class="mt-1 font-mono font-semibold text-fg tabular-nums break-all">{{ calc.lastUsable }}</dd>
                </div>
                <div class="p-3.5 rounded-lg border border-border bg-bg/40">
                    <dt class="text-xs font-mono uppercase tracking-wider text-muted">Total Addresses</dt>
                    <dd class="mt-1 font-mono font-semibold text-fg tabular-nums">{{ formatBigIntCompact(calc.totalAddresses) }}</dd>
                </div>
                <div class="p-3.5 rounded-lg border border-border bg-bg/40">
                    <dt class="text-xs font-mono uppercase tracking-wider text-muted">
                        {{ calc.family === 'IPv4' ? 'Usable Hosts' : 'Address Space' }}
                    </dt>
                    <dd class="mt-1 font-mono font-semibold text-fg tabular-nums">
                        {{ formatBigIntCompact(calc.usableAddresses) }}
                        <span v-if="calc.family === 'IPv4' && calc.prefix === 31" class="text-xs font-normal text-muted"> (RFC 3021 point-to-point)</span>
                    </dd>
                </div>
                <template v-if="calc.family === 'IPv4'">
                    <div class="p-3.5 rounded-lg border border-border bg-bg/40">
                        <dt class="text-xs font-mono uppercase tracking-wider text-muted">Subnet Mask</dt>
                        <dd class="mt-1 font-mono font-semibold text-fg tabular-nums">{{ calc.netmask }}</dd>
                    </div>
                    <div class="p-3.5 rounded-lg border border-border bg-bg/40">
                        <dt class="text-xs font-mono uppercase tracking-wider text-muted">Wildcard Mask</dt>
                        <dd class="mt-1 font-mono font-semibold text-fg tabular-nums">{{ calc.wildcardMask }}</dd>
                    </div>
                    <div class="p-3.5 rounded-lg border border-border bg-bg/40 sm:col-span-2">
                        <dt class="text-xs font-mono uppercase tracking-wider text-muted">Binary Mask</dt>
                        <dd class="mt-1 font-mono text-xs text-fg break-all">{{ calc.binaryMask }}</dd>
                    </div>
                </template>
                <div class="p-3.5 rounded-lg border border-border bg-bg/40 sm:col-span-2">
                    <dt class="text-xs font-mono uppercase tracking-wider text-muted">Reverse DNS Zone</dt>
                    <dd class="mt-1 font-mono text-xs text-fg break-all">{{ calc.ptrZone }}</dd>
                </div>
            </dl>

            <!-- Subnet Splitter -->
            <div v-if="maxPrefix > calc.prefix" class="p-3.5 rounded-lg border border-border bg-bg/40 space-y-3">
                <div class="flex flex-wrap items-center justify-between gap-2">
                    <label for="split-prefix" class="text-xs font-mono uppercase tracking-wider text-muted">
                        Split into smaller subnets
                    </label>
                    <select
                        id="split-prefix"
                        v-model.number="splitTarget"
                        class="px-3 py-1.5 min-h-[44px] sm:min-h-0 rounded-md border border-border bg-surface text-fg font-mono text-xs cursor-pointer focus:outline-none focus:ring-2 focus:ring-inverse-bg">
                        <option v-for="p in splitOptions" :key="p" :value="p">
                            /{{ p }} ({{ formatBigIntCompact(BigInt(1) << BigInt(p - calc.prefix)) }} subnets)
                        </option>
                    </select>
                </div>

                <div v-if="splitResult" class="space-y-2">
                    <div class="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                        <code
                            v-for="sub in splitResult.subnets"
                            :key="sub"
                            class="px-2.5 py-1.5 rounded border border-border bg-surface text-xs font-mono text-fg break-all">
                            {{ sub }}
                        </code>
                    </div>
                    <p v-if="splitResult.truncated" class="text-xs font-mono text-muted">
                        Showing first {{ splitResult.subnets.length }} of {{ formatBigIntCompact(splitResult.totalSubnets) }} subnets.
                    </p>
                </div>
            </div>
        </div>

        <p class="text-xs text-muted">
            Runs entirely in your browser using BigInt math. Supports IPv4 CIDR, IPv4 netmask pairs, and IPv6 prefixes.
        </p>
    </div>
</template>

<script setup lang="ts">
import { calculateSubnet, formatBigIntCompact, splitSubnet } from '~/utils/network-tools'

const presets = ['192.168.10.0/24', '10.0.0.0/22', '2001:db8::/48']
const cidrInput = ref('192.168.10.0/24')
const splitTarget = ref(26)
const copied = ref(false)
let copyTimer: ReturnType<typeof setTimeout> | null = null

const calc = computed(() => calculateSubnet(cidrInput.value))
const maxPrefix = computed(() => calc.value?.family === 'IPv6' ? 128 : 32)

const splitOptions = computed(() => {
    if (!calc.value) return []
    const start = calc.value.prefix + 1
    const end = Math.min(maxPrefix.value, calc.value.prefix + (calc.value.family === 'IPv6' ? 16 : 8))
    const list: number[] = []
    for (let p = start; p <= end; p++) {
        list.push(p)
    }
    if (calc.value.family === 'IPv6' && calc.value.prefix < 64 && !list.includes(64)) {
        list.push(64)
    }
    return list
})

watch(calc, (val) => {
    if (!val) return
    if (!splitOptions.value.includes(splitTarget.value)) {
        splitTarget.value = val.family === 'IPv6' && val.prefix < 64
            ? 64
            : (splitOptions.value[0] ?? val.prefix)
    }
}, { immediate: true })

const splitResult = computed(() => {
    if (!calc.value || splitTarget.value <= calc.value.prefix) return null
    return splitSubnet(calc.value, splitTarget.value, 16)
})

const copyCidr = async () => {
    if (!calc.value) return
    try {
        await navigator.clipboard.writeText(calc.value.cidr)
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