<template>
	<header class="sticky top-0 z-10 lg:static lg:z-auto bg-bg">
		<div class="px-4 sm:px-6 py-4 sm:py-5 border-b border-line shrink-0">
			<div class="flex items-center justify-between gap-2 w-full xl:grid xl:grid-cols-[minmax(max-content,1fr)_auto_minmax(max-content,1fr)] xl:gap-4">
				<div class="flex items-center gap-4 shrink-0 xl:justify-self-start">
					<div class="p-1 rounded-lg items-center transition-transform duration-300">
						<side-bar />
					</div>
					<NuxtLink to="/" class="hidden lg:flex items-center">
						<span class="text-xl uppercase font-[Inter] font-black tracking-tighter whitespace-nowrap">rizkyfauzan.id</span>
					</NuxtLink>
				</div>

				<!-- Mobile: flows in flex row so it can never overlap menu or action buttons -->
				<NuxtLink to="/" class="flex lg:hidden items-center justify-center flex-1 min-w-0">
					<span class="text-sm sm:text-xl uppercase font-[Inter] font-black tracking-tighter truncate">rizkyfauzan.id</span>
				</NuxtLink>

				<!-- Desktop menu: equal outer grid tracks keep nav dead-center without overlapping logo or actions.
				     Hidden below xl so the bar stays uncluttered on tablet and small-laptop widths. -->
				<nav aria-label="Primary navigation" class="hidden xl:flex xl:justify-self-center items-center justify-center gap-1.5 2xl:gap-4">
					<NuxtLink
v-for="item in navItems" :key="item.title" :to="item.href" :class="[
						'relative px-2 py-1 uppercase text-xs 2xl:text-sm whitespace-nowrap transition-all duration-200 rounded-md group',
						$route.path === item.href || ($route.path.startsWith(item.href) && item.href !== '/')
							? 'text-inverse-fg bg-inverse-bg'
							: 'hover:text-inverse-fg hover:bg-inverse-bg'
					]">
						<span class="relative z-10 font-bold">{{ item.title }}</span>
					</NuxtLink>
				</nav>

				<div class="flex items-center gap-1.5 sm:gap-2 shrink-0 xl:justify-self-end">
					<button
						type="button"
						class="inline-flex items-center justify-center gap-1.5 h-8 w-8 sm:w-auto sm:px-2.5 text-xs font-mono leading-none text-muted hover:text-fg hover:bg-fg/5 border border-border rounded-md transition-colors cursor-pointer"
						aria-label="Open command palette"
						@click="openCommandPalette">
						<Icon name="heroicons:magnifying-glass" size="15" class="shrink-0" aria-hidden="true" />
						<span class="hidden sm:inline">⌘K</span>
					</button>
					<button
						type="button"
						class="inline-flex items-center justify-center h-8 w-8 text-muted hover:text-fg hover:bg-fg/5 border border-border rounded-md transition-colors cursor-pointer"
						:aria-label="`Color mode: ${mode}. Click to change.`"
						@click="cycle">
						<Icon :name="icon" size="18" aria-hidden="true" />
					</button>
				</div>
			</div>
		</div>
	</header>
</template>

<script setup lang="ts">
const navItems = [
	{
		title: "Home",
		href: "/",
	},
	{
		title: "About",
		href: "/about",
	},
	{
		title: "Projects",
		href: "/projects",
	},
	{
		title: "Achievements",
		href: "/achievements",
	},
	{
		title: "Certificates",
		href: "/certificates",
	},
	{
		title: "Contact",
		href: "/contact",
	},
	{
		title: "Guestbook",
		href: "/guestbook",
	},
	{
		title: "Resume",
		href: "/resume",
	},
]

const { mode, cycle } = useColorMode()
const commandPaletteOpen = useState<boolean>('command-palette-open', () => false)
const openCommandPalette = () => {
	commandPaletteOpen.value = true
}

const icon = computed(() => {
	if (mode.value === 'light') return 'heroicons:sun'
	if (mode.value === 'dark') return 'heroicons:moon'
	return 'heroicons:computer-desktop'
})
</script>
