<template>
    <footer class="px-6 py-4 relative z-50">
        <div class="text-muted flex flex-col gap-4">
            <!-- Main footer content: equal outer tracks on xl+ keep quote dead-center without overlap -->
            <div class="flex flex-col lg:flex-row lg:justify-between xl:grid xl:grid-cols-[minmax(max-content,1fr)_auto_minmax(max-content,1fr)] gap-2.5 lg:gap-6 items-center">
                <!-- Navigation links -->
                <nav aria-label="Footer navigation" class="flex flex-wrap items-center justify-center gap-3 shrink-0 xl:justify-self-start">
                    <NuxtLink
v-for="item in menuItems" :key="item.menu" :to="item.href"
                        :target="item.external ? '_blank' : undefined"
                        :rel="item.external ? 'noopener noreferrer' : undefined"
                        :external="item.external"
                        :class="['uppercase font-bold text-sm whitespace-nowrap transition-colors duration-200', sidebarOpen ? 'hover:text-white' : 'hover:text-fg']">
                        {{ item.menu }}
                    </NuxtLink>
                </nav>

                <!-- Quote -->
                <p class="text-sm italic text-center min-w-0 lg:flex-1 xl:flex-none xl:justify-self-center">
                    "{{ currentQuote }}"
                </p>

                <!-- Copyright -->
                <p class="text-sm font-bold shrink-0 xl:justify-self-end">
                    &copy;{{ new Date().getFullYear() }}
                </p>
            </div>
        </div>
    </footer>
</template>

<script setup lang="ts">
interface MenuItem {
    menu: string
    href: string
    external?: boolean
}

const menuItems: MenuItem[] = [
    {
        menu: "Credits",
        href: "/credits",
    },
    {
        menu: "Resume",
        href: "/resume",
    },
    {
        menu: "Network Info",
        href: "/net",
    },
    {
        menu: "Tools",
        href: "/tools",
    },
    {
        menu: "BGP",
        href: "/bgp",
    },
    {
        menu: "Notes",
        href: "https://notes.rizkyfauzan.id",
        external: true,
    },
]

const { sidebarOpen } = useSidebarState()

// useState keeps the quote picked once per app load and shared across the two
// footer instances, so navigating between pages (and layouts) does not re-roll
// it like a reload.
const currentQuote = useState<string>('footer-quote', () => getRandomQuote())
</script>