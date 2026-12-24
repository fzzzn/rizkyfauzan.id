<template>
    <div class="p-6">
        <PageHeader
            title="BGP Explorer"
            description="ASN profiles, peering, prefixes, RPKI ROAs, IRR consistency, and live RIS AS paths." />

        <div class="max-w-5xl mx-auto mb-16 space-y-6">
            <section class="bg-surface border border-border rounded-xl p-4 sm:p-6" aria-label="BGP routing explorer">
                <BgpExplorer :initial-query="initialQuery" sync-route />
            </section>

            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <NuxtLink
                    to="/net"
                    class="flex items-center justify-between gap-3 p-4 bg-surface border border-border rounded-xl hover:bg-fg/5 transition-colors group">
                    <div>
                        <p class="text-sm font-bold text-fg">Network Info</p>
                        <p class="text-xs text-muted mt-0.5">Live IPv4/IPv6 dual-stack, edge PoP, and RTT.</p>
                    </div>
                    <span class="text-xs font-mono font-semibold text-fg shrink-0 group-hover:underline underline-offset-4">
                        /net →
                    </span>
                </NuxtLink>

                <NuxtLink
                    to="/tools"
                    class="flex items-center justify-between gap-3 p-4 bg-surface border border-border rounded-xl hover:bg-fg/5 transition-colors group">
                    <div>
                        <p class="text-sm font-bold text-fg">Network Tools</p>
                        <p class="text-xs text-muted mt-0.5">DNS/PTR, RDAP, subnet calc, IPv6, HTTP headers, EUI-64.</p>
                    </div>
                    <span class="text-xs font-mono font-semibold text-fg shrink-0 group-hover:underline underline-offset-4">
                        /tools →
                    </span>
                </NuxtLink>
            </div>
        </div>
    </div>
</template>

<script setup lang="ts">
import BgpExplorer from '~/components/bgp/BgpExplorer.vue'

const route = useRoute()
const initialQuery = computed(() => typeof route.query.q === 'string' ? route.query.q : '')

useScrollReveal()

useSeoMeta({
    title: 'BGP Explorer - ASN, Prefix, RPKI & Looking Glass',
    description: 'Explore Autonomous Systems, announced prefixes, PeeringDB IXPs, upstream/downstream neighbours, RPKI validation, IRR consistency, and live RIPE RIS AS paths.',
    ogTitle: 'BGP Explorer - rizkyfauzan.id',
    ogDescription: 'ASN profiles, IXP peering, RPKI ROAs, IRR consistency, and live AS paths powered by RIPEstat and PeeringDB.',
})

useSchemaOrg([
    defineWebPage({
        '@type': 'WebPage',
        mainEntity: {
            '@type': 'WebApplication',
            name: 'BGP Explorer - ASN, Prefix, RPKI & Looking Glass',
            url: 'https://rizkyfauzan.id/bgp',
            applicationCategory: 'UtilitiesApplication',
            operatingSystem: 'Any',
            browserRequirements: 'Requires JavaScript',
            isAccessibleForFree: true,
            description: 'Inspect Autonomous Systems, announced prefixes, PeeringDB IXPs, RPKI ROAs, IRR consistency, and RIPE RIS AS paths.',
        },
    }),
])

usePageOgImage('bgp', 'BGP Explorer - ASN, Prefix, RPKI & Looking Glass')
usePageBreadcrumb('BGP Explorer', '/bgp')
</script>