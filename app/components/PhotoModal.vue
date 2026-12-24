<template>
    <!-- Shared photo lightbox: same look and behaviour on every page. -->
    <ClientOnly>
        <Teleport to="body">
            <div
                v-if="open"
                ref="overlay"
                role="dialog"
                aria-modal="true"
                :aria-label="alt || 'Photo preview'"
                class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/90"
                @click="close"
                @keydown="trapFocus">
                <div ref="content" class="relative max-w-6xl max-h-full">
                    <!-- Close button -->
                    <button
                        ref="closeBtn"
                        type="button"
                        class="absolute top-4 right-4 z-20 w-8 h-8 bg-black hover:bg-black/80 text-white rounded-full transition duration-200 flex items-center justify-center cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
                        aria-label="Close modal"
                        @click.stop="close">
                        <Icon name="heroicons:x-mark" size="16" />
                    </button>

                    <!-- Modal image -->
                    <OptimizedImg
                        v-if="src.startsWith('/')"
                        :src="src"
                        :alt="alt"
                        class="block w-auto h-auto max-w-full max-h-[90vh] object-contain rounded-2xl"
                        loading="eager"
                        fetchpriority="high"
                        @click.stop />
                    <img
                        v-else
                        :src="src"
                        :alt="alt"
                        width="500"
                        height="500"
                        class="block w-auto h-auto max-w-full max-h-[90vh] object-contain rounded-2xl"
                        @click.stop>
                </div>
            </div>
        </Teleport>
    </ClientOnly>
</template>

<script setup lang="ts">
import gsap from 'gsap'

const props = defineProps<{
    open: boolean
    src: string
    alt?: string
}>()

const emit = defineEmits<{
    'update:open': [value: boolean]
}>()

const overlay = ref<HTMLElement | null>(null)
const content = ref<HTMLElement | null>(null)
const closeBtn = ref<HTMLButtonElement | null>(null)
let previousFocus: HTMLElement | null = null
let previousBodyOverflow: string | null = null
// Killed before closing so a quick reopen cannot leave a half-faded overlay
// in front of the page, and on unmount so nothing ticks after the page is gone.
let tween: gsap.core.Tween | null = null

const lockBodyScroll = () => {
    if (previousBodyOverflow === null) {
        previousBodyOverflow = document.body.style.overflow
        document.body.style.overflow = 'hidden'
    }
}

const unlockBodyScroll = () => {
    if (previousBodyOverflow !== null) {
        document.body.style.overflow = previousBodyOverflow
        previousBodyOverflow = null
    }
}

const trapFocus = (event: KeyboardEvent) => {
    if (event.key !== 'Tab' || !closeBtn.value) return
    event.preventDefault()
    closeBtn.value.focus()
}

const close = () => {
    if (!props.open) return
    if (!overlay.value || !content.value || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        emit('update:open', false)
        return
    }
    tween?.kill()
    tween = gsap.to([overlay.value, content.value], {
        opacity: 0,
        duration: 0.2,
        ease: 'power2.in',
        onComplete: () => emit('update:open', false),
    })
}

// Close on escape key, and restore body scroll when the modal closes or the
// page goes away.
const handleKeydown = (event: KeyboardEvent) => {
    if (event.key === 'Escape' && props.open) {
        close()
    }
}

watch(() => props.open, (isOpen) => {
    if (isOpen) {
        lockBodyScroll()
    } else {
        unlockBodyScroll()
        previousFocus?.focus()
        previousFocus = null
    }
})

onMounted(() => {
    document.addEventListener('keydown', handleKeydown)
})

// Open fades the backdrop while the image settles from slightly small; close
// reverses it. Both run only when the modal actually opens or closes.
// The tween must wait for nextTick: `open` flips before Vue renders the `v-if`
// overlay, so the refs are still null if GSAP runs synchronously here.
watch(() => props.open, async (isOpen) => {
    if (!isOpen) return
    previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null
    tween?.kill()
    await nextTick()
    // A quick close can flip `open` back before the overlay renders.
    if (!props.open || !overlay.value || !content.value) return
    closeBtn.value?.focus()
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    gsap.fromTo(overlay.value, { opacity: 0 }, { opacity: 1, duration: 0.25, ease: 'power2.out' })
    tween = gsap.fromTo(content.value, { opacity: 0, scale: 0.96 }, {
        opacity: 1,
        scale: 1,
        duration: 0.35,
        ease: 'power3.out',
        clearProps: 'transform',
    })
})

onUnmounted(() => {
    document.removeEventListener('keydown', handleKeydown)
    tween?.kill()
    unlockBodyScroll()
})
</script>
