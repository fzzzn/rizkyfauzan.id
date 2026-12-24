<template>
    <div class="min-h-dvh lg:h-dvh lg:py-6 lg:px-6 flex flex-col">
        <a
            href="#main-content"
            class="sr-only focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-[80] focus:px-4 focus:py-2 focus:rounded-lg focus:bg-inverse-bg focus:text-inverse-fg focus:text-sm focus:font-semibold">
            Skip to main content
        </a>
        <div class="flex-1 min-h-0 flex flex-col lg:rounded-xl lg:border lg:border-line lg:overflow-hidden relative">
            <navigation-bar />
            <main id="main-content" tabindex="-1" class="flex-1 min-h-0 lg:overflow-hidden relative focus:outline-none">
                <div id="main-scroll" class="lg:h-full lg:overflow-y-auto relative">
                    <slot />
                </div>
            </main>
            <web-footer />
        </div>
    </div>
</template>

<script setup lang="ts">
// Keeps <html lang="en"> on standard pages even after SPA-navigating from a
// hard-loaded /resume?lang=id. Uses tagPriority: 'low' so it merges after
// nuxt-seo-utils's applyDefaults.js entry.
useHead({
    htmlAttrs: {
        lang: 'en',
    },
}, { tagPriority: 'low' })
</script>

<style>
#main-scroll {
    -ms-overflow-style: none;
    scrollbar-width: none;
}

#main-scroll::-webkit-scrollbar {
    display: none;
}
</style>
