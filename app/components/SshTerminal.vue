<template>
    <ClientOnly>
        <Teleport to="body">
            <div
                v-if="isOpen"
                ref="dialogEl"
                role="dialog"
                aria-modal="true"
                aria-label="Debian 13 SSH Terminal"
                class="print:hidden flex fixed inset-0 z-[70] items-center justify-center p-0 sm:p-4 bg-black/70 backdrop-blur-xs"
                :style="vpStyle"
                @click="close"
                @keydown="trapFocus">
                <div
                    :class="[
                        'bg-bg text-fg border-0 sm:border border-border rounded-none sm:rounded-xl sm:shadow-2xl overflow-hidden font-mono text-xs sm:text-sm flex flex-col sm:transition-[width,max-width,height] sm:duration-200 w-full min-h-0',
                        expanded
                            ? 'h-full sm:w-[95vw] sm:max-w-6xl sm:h-[88dvh]'
                            : 'h-full sm:h-auto sm:max-w-4xl sm:max-h-[82dvh] md:resize',
                    ]"
                    @click.stop>
                    <!-- Terminal Title Bar -->
                    <div class="px-3 sm:px-4 py-2 sm:py-2.5 bg-surface border-b border-border flex items-center justify-between gap-2 shrink-0">
                        <div class="flex items-center gap-2 min-w-0">
                            <span class="hidden sm:inline-block w-2.5 h-2.5 rounded-full bg-faint" aria-hidden="true" />
                            <span class="hidden sm:inline-block w-2.5 h-2.5 rounded-full bg-faint" aria-hidden="true" />
                            <span class="hidden sm:inline-block w-2.5 h-2.5 rounded-full bg-faint" aria-hidden="true" />
                            <span class="sm:ml-2 text-xs text-muted truncate">
                                fauzan@rizkyfauzan: {{ promptPath }} · Debian 13 (trixie)
                            </span>
                        </div>
                        <div class="flex items-center gap-1 sm:gap-2 shrink-0">
                            <button
                                type="button"
                                class="hidden md:inline-block text-muted hover:text-fg transition-colors cursor-pointer px-1.5 py-0.5 text-xs"
                                :aria-label="expanded ? 'Restore terminal size' : 'Maximize terminal'"
                                @click="expanded = !expanded">
                                {{ expanded ? 'Restore' : 'Expand' }}
                            </button>
                            <button
                                type="button"
                                class="text-muted hover:text-fg transition-colors cursor-pointer min-h-[44px] min-w-[44px] sm:min-h-0 sm:min-w-0 px-2 sm:px-1.5 py-0.5 text-xs inline-flex items-center justify-center"
                                aria-label="Close terminal"
                                @click="close">
                                <span class="sm:hidden">Close</span>
                                <span class="hidden sm:inline">ESC</span>
                            </button>
                        </div>
                    </div>

                    <!-- Nano Editor Mode -->
                    <div v-if="nanoOpen" class="flex-1 flex flex-col min-h-0 sm:min-h-[340px]">
                        <div class="px-4 py-1.5 bg-inverse-bg text-inverse-fg flex items-center justify-between text-xs shrink-0">
                            <span>GNU nano 8.3</span>
                            <span class="font-bold truncate mx-2">{{ nanoFilename }}</span>
                            <span>{{ nanoSaving ? 'Saving...' : 'Haste' }}</span>
                        </div>

                        <textarea
                            ref="nanoEl"
                            v-model="nanoContent"
                            placeholder="Write text here... Press Ctrl+O (or tap Save) to upload to haste.zxn.my.id"
                            spellcheck="false"
                            aria-label="Nano editor buffer"
                            class="flex-1 w-full p-4 bg-bg text-fg placeholder:text-muted font-mono text-xs sm:text-sm focus:outline-none resize-none leading-relaxed overscroll-contain"
                            @keydown.ctrl.o.prevent="saveNano"
                            @keydown.ctrl.s.prevent="saveNano"
                            @keydown.meta.s.prevent="saveNano"
                            @keydown.ctrl.x.prevent="exitNano"
                            @beforeinput="handleArmedBeforeInput($event, 'nano')" />

                        <div
                            v-if="nanoStatus"
                            role="status"
                            aria-live="polite"
                            class="px-4 py-2 border-t border-border bg-surface text-xs text-muted">
                            {{ nanoStatus }}
                        </div>

                        <div
                            :class="[
                                'px-3 sm:px-4 pt-2 border-t border-border bg-surface flex flex-wrap items-center justify-between gap-2 text-xs shrink-0',
                                isKeyboardOpen ? 'pb-2' : 'pb-[max(0.5rem,env(safe-area-inset-bottom))] sm:pb-2',
                            ]">
                            <div class="flex items-center gap-2 sm:gap-3">
                                <button
                                    type="button"
                                    :disabled="nanoSaving || !nanoContent.trim()"
                                    class="inline-flex items-center gap-1.5 text-fg hover:underline cursor-pointer disabled:opacity-50 min-h-[44px] sm:min-h-0 px-1"
                                    @click="saveNano">
                                    <kbd class="px-1.5 py-0.5 rounded bg-inverse-bg text-inverse-fg font-bold">^O</kbd>
                                    <span>Save to Haste</span>
                                </button>
                                <button
                                    type="button"
                                    :disabled="nanoSaving"
                                    class="inline-flex items-center gap-1.5 text-fg hover:underline cursor-pointer disabled:opacity-50 min-h-[44px] sm:min-h-0 px-1"
                                    @click="exitNano">
                                    <kbd class="px-1.5 py-0.5 rounded bg-inverse-bg text-inverse-fg font-bold">^X</kbd>
                                    <span>{{ nanoConfirmExit ? 'Discard' : 'Exit' }}</span>
                                </button>
                            </div>
                            <span class="text-muted">{{ nanoLineCount }} {{ nanoLineCount === 1 ? 'line' : 'lines' }} · {{ nanoContent.length }} chars</span>
                        </div>
                    </div>

                    <!-- Output Area -->
                    <template v-else>
                        <div
                            ref="outputEl"
                            class="terminal-scroll p-3 sm:p-4 overflow-y-auto flex-1 space-y-2 leading-relaxed overscroll-contain min-h-0"
                            @click="focusInput">
                            <div v-for="(entry, idx) in entries" :key="idx">
                                <div v-if="entry.command !== undefined" class="flex items-start gap-2 min-w-0">
                                    <span class="text-muted shrink-0">{{ entry.prompt || 'fauzan@rizkyfauzan:~$' }}</span>
                                    <span class="text-fg break-all min-w-0">{{ entry.command }}</span>
                                </div>
                                <pre
                                    v-if="entry.output"
                                    class="terminal-pre whitespace-pre overflow-x-auto text-secondary mt-1 font-mono">{{ entry.output }}</pre>
                                <a
                                    v-if="entry.link"
                                    :href="entry.link"
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    class="inline-block mt-1 text-fg underline underline-offset-4 hover:text-muted break-all">
                                    {{ entry.link }}
                                </a>
                            </div>

                            <!-- Reverse History Search -->
                            <form
                                v-if="searchMode"
                                class="pt-1 space-y-1 min-w-0"
                                @submit.prevent="acceptSearch(true)">
                                <div class="flex items-center gap-2 min-w-0">
                                    <span class="text-muted shrink-0">(reverse-i-search)`{{ searchQuery }}`:</span>
                                    <input
                                        ref="searchEl"
                                        v-model="searchQuery"
                                        type="text"
                                        autocomplete="off"
                                        autocapitalize="off"
                                        autocorrect="off"
                                        spellcheck="false"
                                        aria-label="Reverse history search"
                                        class="flex-1 bg-transparent text-fg font-mono text-xs sm:text-sm focus:outline-none min-w-0"
                                        @keydown.ctrl.r.prevent="cycleSearchMatch(1)"
                                        @keydown.tab.prevent="acceptSearch(false)"
                                        @keydown.right.prevent="acceptSearch(false)"
                                        @keydown.ctrl.c.prevent="cancelSearch"
                                        @keydown.ctrl.g.prevent="cancelSearch"
                                        @beforeinput="handleArmedBeforeInput($event, 'search')">
                                </div>
                                <p class="text-xs text-muted truncate">
                                    {{ searchMatch !== null ? `Match: ${searchMatch}` : (searchQuery ? 'No matching command.' : 'Type to search history.') }}
                                    <span class="ml-2">Enter run · Tab edit · ^R older · Esc cancel</span>
                                </p>
                            </form>

                            <!-- Active Prompt -->
                            <form v-else class="flex items-center gap-2 pt-1 min-w-0" @submit.prevent="submit">
                                <span class="text-muted shrink-0">{{ promptLabel }}</span>
                                <input
                                    ref="inputEl"
                                    v-model="currentInput"
                                    type="text"
                                    autocomplete="off"
                                    autocapitalize="off"
                                    autocorrect="off"
                                    spellcheck="false"
                                    enterkeyhint="go"
                                    aria-label="Terminal command input"
                                    class="flex-1 bg-transparent text-fg font-mono text-xs sm:text-sm focus:outline-none min-w-0"
                                    @keydown.up.prevent="browseHistory(-1)"
                                    @keydown.down.prevent="browseHistory(1)"
                                    @keydown.tab.exact.prevent="autocomplete"
                                    @keydown.ctrl.r.prevent="startSearch"
                                    @keydown.ctrl.l.prevent="clearTerminal"
                                    @keydown.ctrl.c.prevent="cancelLine"
                                    @keydown.ctrl.u.prevent="killBeforeCursor"
                                    @keydown.ctrl.k.prevent="killAfterCursor"
                                    @keydown.ctrl.a.prevent="moveCursorToBoundary('start')"
                                    @keydown.ctrl.e.prevent="moveCursorToBoundary('end')"
                                    @keydown.ctrl.w.prevent="deletePrevWord"
                                    @keydown.ctrl.d.prevent="handleCtrlD"
                                    @beforeinput="handleArmedBeforeInput($event, 'prompt')">
                            </form>
                        </div>

                        <!-- Mobile quick keys -->
                        <div
                            role="toolbar"
                            aria-label="Mobile terminal keys"
                            :class="[
                                'quick-keys sm:hidden border-t border-border bg-surface px-2 pt-1.5 flex items-center gap-1 overflow-x-auto shrink-0',
                                isKeyboardOpen ? 'pb-1.5' : 'pb-[max(0.375rem,env(safe-area-inset-bottom))]',
                            ]">
                            <button
                                type="button"
                                class="min-h-[44px] min-w-[44px] px-2.5 rounded text-xs font-mono text-fg border border-border bg-bg active:bg-fg/10 cursor-pointer shrink-0 whitespace-nowrap"
                                @mousedown.prevent
                                @click="handleQuickEscape">
                                ESC
                            </button>
                            <button
                                type="button"
                                class="min-h-[44px] min-w-[44px] px-2.5 rounded text-xs font-mono text-fg border border-border bg-bg active:bg-fg/10 cursor-pointer shrink-0 whitespace-nowrap"
                                @mousedown.prevent
                                @click="runQuickAction(() => (searchMode ? acceptSearch(false) : autocomplete()))">
                                Tab
                            </button>
                            <button
                                type="button"
                                :aria-pressed="ctrlArmed"
                                aria-label="Toggle Control modifier"
                                :class="[
                                    'min-h-[44px] min-w-[48px] px-2.5 rounded text-xs font-mono font-bold border cursor-pointer shrink-0 whitespace-nowrap transition-colors',
                                    ctrlArmed
                                        ? 'bg-inverse-bg text-inverse-fg border-inverse-bg'
                                        : 'bg-bg text-fg border-border active:bg-fg/10',
                                ]"
                                @mousedown.prevent
                                @click="toggleCtrl">
                                Ctrl
                            </button>
                            <button
                                type="button"
                                :aria-label="searchMode ? 'Older matching command' : 'Previous command'"
                                class="min-h-[44px] min-w-[44px] px-2.5 rounded text-xs font-mono text-fg border border-border bg-bg active:bg-fg/10 cursor-pointer shrink-0"
                                @mousedown.prevent
                                @click="runQuickAction(() => (searchMode ? cycleSearchMatch(1) : browseHistory(-1)))">
                                ↑
                            </button>
                            <button
                                type="button"
                                :aria-label="searchMode ? 'Newer matching command' : 'Next command'"
                                class="min-h-[44px] min-w-[44px] px-2.5 rounded text-xs font-mono text-fg border border-border bg-bg active:bg-fg/10 cursor-pointer shrink-0"
                                @mousedown.prevent
                                @click="runQuickAction(() => (searchMode ? cycleSearchMatch(-1) : browseHistory(1)))">
                                ↓
                            </button>
                            <button
                                type="button"
                                aria-label="Move cursor left"
                                class="min-h-[44px] min-w-[44px] px-2.5 rounded text-xs font-mono text-fg border border-border bg-bg active:bg-fg/10 cursor-pointer shrink-0"
                                @mousedown.prevent
                                @click="runQuickAction(() => moveCursor(-1))">
                                ←
                            </button>
                            <button
                                type="button"
                                aria-label="Move cursor right"
                                class="min-h-[44px] min-w-[44px] px-2.5 rounded text-xs font-mono text-fg border border-border bg-bg active:bg-fg/10 cursor-pointer shrink-0"
                                @mousedown.prevent
                                @click="runQuickAction(() => (searchMode ? acceptSearch(false) : moveCursor(1)))">
                                →
                            </button>
                            <button
                                v-for="sym in MOBILE_SYMBOLS"
                                :key="sym.label"
                                type="button"
                                :aria-label="sym.aria"
                                class="min-h-[44px] min-w-[44px] px-2.5 rounded text-xs font-mono text-fg border border-border bg-bg active:bg-fg/10 cursor-pointer shrink-0"
                                @mousedown.prevent
                                @click="runQuickAction(() => insertSymbol(sym.value))">
                                {{ sym.label }}
                            </button>
                            <button
                                type="button"
                                aria-label="Reverse history search"
                                class="min-h-[44px] px-2.5 rounded text-xs font-mono text-fg border border-border bg-bg active:bg-fg/10 cursor-pointer shrink-0 whitespace-nowrap"
                                @mousedown.prevent
                                @click="runQuickAction(() => (searchMode ? cycleSearchMatch(1) : startSearch()))">
                                ^R
                            </button>
                            <button
                                type="button"
                                aria-label="Cancel command"
                                class="min-h-[44px] px-2.5 rounded text-xs font-mono text-fg border border-border bg-bg active:bg-fg/10 cursor-pointer shrink-0 whitespace-nowrap"
                                @mousedown.prevent
                                @click="runQuickAction(() => (searchMode ? cancelSearch() : cancelLine()))">
                                ^C
                            </button>
                            <button
                                type="button"
                                aria-label="Clear screen"
                                class="min-h-[44px] px-2.5 rounded text-xs font-mono text-fg border border-border bg-bg active:bg-fg/10 cursor-pointer shrink-0 whitespace-nowrap"
                                @mousedown.prevent
                                @click="runQuickAction(clearTerminal)">
                                ^L
                            </button>
                        </div>
                    </template>
                </div>
            </div>
        </Teleport>
    </ClientOnly>
</template>

<script setup lang="ts">
import { probeIpFamily } from '~/utils/ip-probe'
import {
    CAT_TARGETS,
    COMMANDS,
    CURL_TARGETS,
    DNS_TYPE_NAMES,
    DNS_TYPES,
    ETC_FILES,
    HOME_FILES,
    MAN_PAGES,
    MAN_TARGETS,
    MOTD,
    OPEN_LINKS,
    OPEN_TARGETS,
    VALID_ROUTES,
    VIRTUAL_FILES,
    applyTextFilter,
    commonPrefix,
    formatCowsay,
    formatShortDate,
    splitPipeline,
    tokenizeArgs,
} from '~/utils/terminal'

interface TerminalEntry {
    prompt?: string
    command?: string
    output?: string
    link?: string
}

interface NetworkApiResponse {
    ip: string
    ipVersion: 'IPv6' | 'IPv4' | 'local'
    asn: string | null
    organization: string | null
    colo: string | null
    httpProtocol: string | null
    tlsVersion: string | null
}

interface IpInfoApiResponse {
    ip: string
    asn: string | null
    organization: string | null
    location: string | null
}

interface DnsRecord {
    name: string
    type: number
    TTL: number
    data: string
}

interface WhoisApiResponse {
    domain: string
    handle?: string | null
    registrar: string | null
    registrarIds?: Array<{ type: string; identifier: string }>
    abuseEmail?: string | null
    abusePhone?: string | null
    status: string[]
    created: string | null
    updated: string | null
    expires: string | null
    rdapUpdated?: string | null
    nameservers: string[]
    dnssec: boolean | null
    dnssecDs?: Array<{ keyTag: number; algorithm: number; digestType: number; digest: string }>
}

const HISTORY_STORAGE_KEY = 'ssh-terminal-history'
const MAX_HISTORY = 100
const LOCAL_PING_TARGETS = new Set(['', 'rizkyfauzan.id', 'www.rizkyfauzan.id', 'localhost', '::1', '127.0.0.1'])
const FOCUSABLE_SELECTOR = 'button:not([disabled]), input:not([disabled]), textarea:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])'
const MOBILE_SYMBOLS = [
    { label: '|', value: '|', aria: 'Insert pipe' },
    { label: '-', value: '-', aria: 'Insert hyphen' },
    { label: '/', value: '/', aria: 'Insert slash' },
    { label: '~', value: '~', aria: 'Insert tilde' },
]

const route = useRoute()
const router = useRouter()
const { mode, cycle } = useColorMode()
const sessionStartedAt = Date.now()
const isOpen = useState<boolean>('ssh-terminal-open', () => false)
const entries = ref<TerminalEntry[]>([{ output: MOTD }])
const currentInput = ref('')
const history = ref<string[]>([])
const historyIndex = ref(0)
const historyDraft = ref('')
const previousRoute = ref<string | null>(null)
const dialogEl = ref<HTMLElement | null>(null)
const inputEl = ref<HTMLInputElement | null>(null)
const searchEl = ref<HTMLInputElement | null>(null)
const outputEl = ref<HTMLElement | null>(null)
const nanoEl = ref<HTMLTextAreaElement | null>(null)
const nanoOpen = ref(false)
const expanded = ref(false)
const nanoFilename = ref('untitled.txt')
const nanoContent = ref('')
const nanoSaving = ref(false)
const nanoStatus = ref('')
const nanoConfirmExit = ref(false)
const searchMode = ref(false)
const searchQuery = ref('')
const searchOffset = ref(0)
const searchSavedInput = ref('')
const ctrlArmed = ref(false)
const vpStyle = ref<Record<string, string>>({})
const isKeyboardOpen = ref(false)
let previousFocus: HTMLElement | null = null
let previousBodyOverflow: string | null = null
let activeCommandController: AbortController | null = null
let viewportListening = false

const promptPath = computed(() => (route.path === '/' ? '~' : `~${route.path}`))
const promptLabel = computed(() => `fauzan@rizkyfauzan:${promptPath.value}$`)
const nanoLineCount = computed(() => (nanoContent.value ? nanoContent.value.split('\n').length : 0))

const searchMatches = computed(() => {
    const q = searchQuery.value.toLowerCase()
    const matches: string[] = []
    for (let i = history.value.length - 1; i >= 0; i--) {
        const cmd = history.value[i]!
        if (!q || cmd.toLowerCase().includes(q)) {
            matches.push(cmd)
        }
    }
    return matches
})

const searchMatch = computed(() => searchMatches.value[searchOffset.value] ?? null)

watch(searchQuery, () => {
    searchOffset.value = 0
})

const persistHistory = () => {
    try {
        localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(history.value))
    } catch {
        // Storage unavailable in restricted contexts.
    }
}

const abortActiveCommand = () => {
    if (activeCommandController) {
        activeCommandController.abort()
        activeCommandController = null
    }
}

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

const scrollToBottom = async () => {
    await nextTick()
    if (outputEl.value) {
        outputEl.value.scrollTop = outputEl.value.scrollHeight
    }
}

const focusInput = () => {
    if (window.getSelection()?.toString()) return
    if (searchMode.value) searchEl.value?.focus()
    else inputEl.value?.focus()
}

const trapFocus = (e: KeyboardEvent) => {
    if (e.key !== 'Tab' || !dialogEl.value) return
    const active = document.activeElement
    // Let Tab inside the command input trigger autocomplete (handled on input).
    if (active === inputEl.value && !e.shiftKey) return
    if (active === searchEl.value && !e.shiftKey) return

    const focusables = Array.from(dialogEl.value.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR))
        .filter(el => el.offsetParent !== null)
    if (!focusables.length) return

    const first = focusables[0]!
    const last = focusables[focusables.length - 1]!
    if (e.shiftKey && active === first) {
        e.preventDefault()
        last.focus()
    } else if (!e.shiftKey && active === last) {
        e.preventDefault()
        first.focus()
    } else if (!dialogEl.value.contains(active)) {
        e.preventDefault()
        first.focus()
    }
}

const open = () => {
    previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null
    isOpen.value = true
}

const close = () => {
    if (!isOpen.value) return
    abortActiveCommand()
    ctrlArmed.value = false
    searchMode.value = false
    nanoOpen.value = false
    nanoConfirmExit.value = false
    nanoStatus.value = ''
    isOpen.value = false
    detachViewport()
    unlockBodyScroll()
    previousFocus?.focus()
    previousFocus = null
}

const clearTerminal = async () => {
    entries.value = []
    await nextTick()
    inputEl.value?.focus()
}

const activeTextControl = () => (searchMode.value ? { el: searchEl.value, model: searchQuery } : { el: inputEl.value, model: currentInput })

const setCursor = async (el: HTMLInputElement | null, pos: number) => {
    await nextTick()
    if (!el) return
    const clamped = Math.max(0, Math.min(pos, el.value.length))
    el.setSelectionRange(clamped, clamped)
}

const insertSymbol = async (value: string) => {
    const { el, model } = activeTextControl()
    const current = model.value
    const start = el?.selectionStart ?? current.length
    const end = el?.selectionEnd ?? start
    model.value = current.slice(0, start) + value + current.slice(end)
    await setCursor(el, start + value.length)
}

const moveCursor = async (delta: number) => {
    const { el, model } = activeTextControl()
    const pos = el?.selectionStart ?? model.value.length
    await setCursor(el, pos + delta)
}

const moveCursorToBoundary = async (edge: 'start' | 'end') => {
    const { el, model } = activeTextControl()
    await setCursor(el, edge === 'start' ? 0 : model.value.length)
}

const killBeforeCursor = async () => {
    const el = inputEl.value
    const current = currentInput.value
    const start = el?.selectionStart ?? current.length
    const end = el?.selectionEnd ?? start
    if (start === 0 && end === 0) {
        currentInput.value = ''
    } else {
        currentInput.value = current.slice(end)
        await setCursor(el, 0)
    }
    historyIndex.value = history.value.length
    historyDraft.value = ''
}

const killAfterCursor = async () => {
    const el = inputEl.value
    const start = el?.selectionStart ?? currentInput.value.length
    currentInput.value = currentInput.value.slice(0, start)
    await setCursor(el, start)
}

const deletePrevWord = async () => {
    const el = inputEl.value
    const current = currentInput.value
    const pos = el?.selectionStart ?? current.length
    const before = current.slice(0, pos)
    const after = current.slice(el?.selectionEnd ?? pos)
    const updated = before.replace(/\s*\S+\s*$/, '')
    currentInput.value = updated + after
    await setCursor(el, updated.length)
}

const handleCtrlD = () => {
    if (!currentInput.value) {
        close()
    }
}

const toggleCtrl = () => {
    ctrlArmed.value = !ctrlArmed.value
}

const runQuickAction = (action: () => void | Promise<void>) => {
    ctrlArmed.value = false
    action()
}

const handleQuickEscape = () => {
    ctrlArmed.value = false
    if (searchMode.value) cancelSearch()
    else if (nanoOpen.value) exitNano()
    else close()
}

const runCtrlShortcut = (key: string, scope: 'prompt' | 'search' | 'nano'): boolean => {
    if (scope === 'nano') {
        if (key === 'o' || key === 's') {
            saveNano()
            return true
        }
        if (key === 'x') {
            exitNano()
            return true
        }
        return false
    }
    if (scope === 'search') {
        if (key === 'r') {
            cycleSearchMatch(1)
            return true
        }
        if (key === 'c' || key === 'g') {
            cancelSearch()
            return true
        }
        return false
    }
    if (key === 'c') {
        cancelLine()
        return true
    }
    if (key === 'l') {
        clearTerminal()
        return true
    }
    if (key === 'r') {
        startSearch()
        return true
    }
    if (key === 'u') {
        killBeforeCursor()
        return true
    }
    if (key === 'k') {
        killAfterCursor()
        return true
    }
    if (key === 'a') {
        moveCursorToBoundary('start')
        return true
    }
    if (key === 'e') {
        moveCursorToBoundary('end')
        return true
    }
    if (key === 'w') {
        deletePrevWord()
        return true
    }
    if (key === 'd') {
        handleCtrlD()
        return true
    }
    return false
}

const handleArmedBeforeInput = (e: Event, scope: 'prompt' | 'search' | 'nano') => {
    if (!ctrlArmed.value) return
    const data = (e as InputEvent).data
    if (!data) return
    e.preventDefault()
    ctrlArmed.value = false
    runCtrlShortcut(data.slice(-1).toLowerCase(), scope)
}

const updateViewport = () => {
    if (typeof window === 'undefined' || !isOpen.value) return
    const vv = window.visualViewport
    if (!vv || window.innerWidth >= 640) {
        vpStyle.value = {}
        isKeyboardOpen.value = false
        return
    }
    const keyboardOpen = window.innerHeight - vv.height > 100
    isKeyboardOpen.value = keyboardOpen
    vpStyle.value = {
        top: `${Math.round(vv.offsetTop)}px`,
        height: `${Math.round(vv.height)}px`,
        bottom: 'auto',
    }
    scrollToBottom()
}

const attachViewport = () => {
    if (viewportListening || typeof window === 'undefined') return
    viewportListening = true
    updateViewport()
    window.visualViewport?.addEventListener('resize', updateViewport)
    window.visualViewport?.addEventListener('scroll', updateViewport)
    window.addEventListener('resize', updateViewport)
}

const detachViewport = () => {
    if (!viewportListening || typeof window === 'undefined') return
    viewportListening = false
    window.visualViewport?.removeEventListener('resize', updateViewport)
    window.visualViewport?.removeEventListener('scroll', updateViewport)
    window.removeEventListener('resize', updateViewport)
    vpStyle.value = {}
    isKeyboardOpen.value = false
}

const cancelLine = async () => {
    const cancelled = currentInput.value
    const wasRunning = Boolean(activeCommandController)
    abortActiveCommand()
    currentInput.value = ''
    historyIndex.value = history.value.length
    historyDraft.value = ''
    if (wasRunning || cancelled) {
        entries.value.push({ prompt: promptLabel.value, command: `${cancelled}^C` })
        await scrollToBottom()
    }
    inputEl.value?.focus()
}

const startSearch = async () => {
    if (searchMode.value) {
        cycleSearchMatch()
        return
    }
    searchSavedInput.value = currentInput.value
    searchQuery.value = ''
    searchOffset.value = 0
    searchMode.value = true
    await nextTick()
    searchEl.value?.focus()
    await scrollToBottom()
}

const cycleSearchMatch = (delta = 1) => {
    const len = searchMatches.value.length
    if (!len) return
    searchOffset.value = (searchOffset.value + delta + len) % len
}

const cancelSearch = async () => {
    searchMode.value = false
    currentInput.value = searchSavedInput.value
    await nextTick()
    inputEl.value?.focus()
}

const acceptSearch = async (runNow: boolean) => {
    const chosen = searchMatch.value ?? searchSavedInput.value
    searchMode.value = false
    currentInput.value = chosen
    await nextTick()
    inputEl.value?.focus()
    if (runNow && chosen.trim()) {
        await submit()
    }
}

const pushEntry = async (command: string, output?: string, prompt = promptLabel.value) => {
    entries.value.push({ prompt, command, output })
    await scrollToBottom()
}

const openNano = async (rawCmd: string, filename: string, prompt: string) => {
    await pushEntry(rawCmd, undefined, prompt)
    nanoFilename.value = filename || 'untitled.txt'
    nanoContent.value = ''
    nanoStatus.value = ''
    nanoConfirmExit.value = false
    nanoOpen.value = true
    await nextTick()
    nanoEl.value?.focus()
}

const exitNano = async () => {
    if (nanoSaving.value) return
    if (nanoContent.value.trim() && !nanoConfirmExit.value) {
        nanoConfirmExit.value = true
        nanoStatus.value = 'Unsaved changes. Press ^X or ESC again to discard (or ^O to save).'
        return
    }
    nanoOpen.value = false
    nanoConfirmExit.value = false
    nanoStatus.value = ''
    await nextTick()
    inputEl.value?.focus()
    await scrollToBottom()
}

const saveNano = async () => {
    if (nanoSaving.value || !nanoContent.value.trim()) return
    nanoSaving.value = true
    nanoConfirmExit.value = false
    nanoStatus.value = 'Uploading to haste.zxn.my.id...'
    try {
        const res = await $fetch<{ key: string; url: string }>('/api/haste', {
            method: 'POST',
            body: { content: nanoContent.value },
        })
        let copiedNote = ''
        try {
            await navigator.clipboard.writeText(res.url)
            copiedNote = ' (copied to clipboard)'
        } catch {
            // Clipboard unavailable in restricted contexts.
        }
        nanoOpen.value = false
        nanoStatus.value = ''
        entries.value.push({
            output: `Saved "${nanoFilename.value}" to Haste${copiedNote}:`,
            link: res.url,
        })
        await nextTick()
        inputEl.value?.focus()
        await scrollToBottom()
    } catch (err) {
        const msg = (err as { data?: { statusMessage?: string }; message?: string })?.data?.statusMessage
            || (err as { message?: string })?.message
            || 'Failed to save to Haste.'
        nanoStatus.value = `Error: ${msg}`
    } finally {
        nanoSaving.value = false
    }
}

watch(nanoContent, () => {
    if (nanoConfirmExit.value) {
        nanoConfirmExit.value = false
        nanoStatus.value = ''
    }
})

const beginAbortable = (): AbortController => {
    abortActiveCommand()
    const controller = new AbortController()
    activeCommandController = controller
    return controller
}

const endAbortable = (controller: AbortController) => {
    if (activeCommandController === controller) {
        activeCommandController = null
    }
}

const runPing = async (rawCmd: string, target: string, prompt: string) => {
    if (!LOCAL_PING_TARGETS.has(target.toLowerCase())) {
        await pushEntry(rawCmd, 'ping: raw ICMP sockets are not permitted in the browser.\nTry "ping rizkyfauzan.id" for live HTTP RTT to the Cloudflare edge.', prompt)
        return
    }

    const host = target || 'rizkyfauzan.id'
    const idx = entries.value.push({ prompt, command: rawCmd, output: `PING ${host} (HTTP RTT to Cloudflare Edge)...` }) - 1
    await scrollToBottom()

    const controller = beginAbortable()
    const lines: string[] = [`PING ${host} (HTTP RTT to Cloudflare Edge):`]
    const times: number[] = []
    try {
        for (let seq = 1; seq <= 3; seq++) {
            if (controller.signal.aborted) break
            const start = performance.now()
            try {
                const res = await $fetch<NetworkApiResponse>('/api/network', {
                    query: { t: Date.now() + seq },
                    signal: controller.signal,
                })
                const ms = Math.max(1, Math.round(performance.now() - start))
                times.push(ms)
                lines.push(`http_seq=${seq} edge=${res.colo || 'local'} client=${res.ip} time=${ms} ms`)
            } catch {
                if (controller.signal.aborted) break
                lines.push(`Request timeout for http_seq ${seq}`)
            }
            entries.value[idx] = { prompt, command: rawCmd, output: lines.join('\n') }
            await scrollToBottom()
        }

        if (times.length && !controller.signal.aborted) {
            const min = Math.min(...times)
            const max = Math.max(...times)
            const avg = Math.round(times.reduce((a, b) => a + b, 0) / times.length)
            lines.push(`--- ${host} http ping statistics ---`)
            lines.push(`3 requests sent, ${times.length} received, rtt min/avg/max = ${min}/${avg}/${max} ms`)
            entries.value[idx] = { prompt, command: rawCmd, output: lines.join('\n') }
            await scrollToBottom()
        }
    } finally {
        endAbortable(controller)
    }
}

const formatIpMeta = (asn: string | null, org: string | null, location: string | null) => {
    const parts: string[] = []
    if (asn) parts.push(`asn ${asn}${org ? ` (${org})` : ''}`)
    if (location) parts.push(`loc ${location}`)
    return parts.join(' · ')
}

const fetchIpAddrOutput = async (familyFilter: 'all' | 'IPv4' | 'IPv6'): Promise<string | null> => {
    const controller = beginAbortable()
    try {
        const primary = await $fetch<NetworkApiResponse>('/api/network', { signal: controller.signal })
        if (controller.signal.aborted) return null

        const lines: string[] = [
            '1: lo: <LOOPBACK,UP,LOWER_UP> mtu 65536',
            ...(familyFilter !== 'IPv6' ? ['    inet 127.0.0.1/8 scope host lo'] : []),
            ...(familyFilter !== 'IPv4' ? ['    inet6 ::1/128 scope host'] : []),
            '2: eth0: <BROADCAST,MULTICAST,UP,LOWER_UP> mtu 1500',
        ]

        const appendDetails = (family: 'IPv4' | 'IPv6', ip: string, meta: string) => {
            lines.push(`    ${family === 'IPv6' ? 'inet6' : 'inet'} ${ip} scope global`)
            if (meta) lines.push(`    ${meta}`)
        }

        const primaryMeta = [
            primary.asn ? `asn ${primary.asn}${primary.organization ? ` (${primary.organization})` : ''}` : 'asn local',
            `edge ${primary.colo || 'localhost'}`,
        ].join(' · ')
        const protoLine = [primary.httpProtocol, primary.tlsVersion].filter(Boolean).join(' ') || 'HTTP'

        if (primary.ipVersion !== 'local' && (familyFilter === 'all' || familyFilter === primary.ipVersion)) {
            appendDetails(primary.ipVersion, primary.ip, `${primaryMeta} · proto ${protoLine}`)
        }

        const familiesToProbe: ('IPv4' | 'IPv6')[] = []
        if (primary.ipVersion === 'local') {
            if (familyFilter === 'all') familiesToProbe.push('IPv4', 'IPv6')
            else familiesToProbe.push(familyFilter)
        } else if (familyFilter === 'all') {
            familiesToProbe.push(primary.ipVersion === 'IPv6' ? 'IPv4' : 'IPv6')
        } else if (familyFilter !== primary.ipVersion) {
            familiesToProbe.push(familyFilter)
        }

        for (const fam of familiesToProbe) {
            const probe = await probeIpFamily(fam, { signal: controller.signal })
            if (controller.signal.aborted) return null

            if (probe.ip && probe.ip.toLowerCase() !== primary.ip.toLowerCase()) {
                let meta = `via ${probe.host}`
                try {
                    const details = await $fetch<IpInfoApiResponse>('/api/ip-info', {
                        query: { ip: probe.ip },
                        signal: controller.signal,
                    })
                    const extra = formatIpMeta(details.asn, details.organization, details.location)
                    if (extra) meta = `${extra} · via ${probe.host}`
                } catch {
                    if (controller.signal.aborted) return null
                }
                appendDetails(fam, probe.ip, meta)
            } else if (!probe.ip) {
                lines.push(`    # No global ${fam} address responded (checked ${probe.checkedHosts.join(', ')})`)
            }
        }

        return lines.join('\n')
    } catch {
        if (controller.signal.aborted) return null
        return 'ip: failed to query /api/network'
    } finally {
        endAbortable(controller)
    }
}

const fetchDigOutput = async (rawArgs: string[]): Promise<string | null> => {
    let shortMode = false
    let ignoredResolver: string | null = null
    const positional: string[] = []

    for (const arg of rawArgs) {
        if (arg === '+short') {
            shortMode = true
        } else if (arg.startsWith('@')) {
            ignoredResolver = arg.slice(1)
        } else if (!arg.startsWith('+') && !arg.startsWith('-')) {
            positional.push(arg)
        }
    }

    const domain = positional[0] || 'rizkyfauzan.id'
    const recordType = (positional[1] || 'A').toUpperCase()
    const controller = beginAbortable()

    try {
        const res = await $fetch<{
            name: string
            type: string
            status: number
            answers: DnsRecord[]
            authority?: DnsRecord[]
        }>('/api/dns', { query: { name: domain, type: recordType }, signal: controller.signal })
        if (controller.signal.aborted) return null

        const labelFor = (rec: DnsRecord) => DNS_TYPE_NAMES[rec.type] || `TYPE${rec.type}`
        const authority = res.authority || []

        if (shortMode) {
            return res.answers.length
                ? res.answers.map(a => a.data).join('\n')
                : `; No ${res.type} records`
        }

        const lines = [
            `; <<>> DiG (Cloudflare DoH) <<>> ${res.name} ${res.type}`,
            ...(ignoredResolver ? [`; note: @${ignoredResolver} ignored (browser uses Cloudflare DoH)`] : []),
            `;; status: ${res.status === 0 ? 'NOERROR' : `RCODE_${res.status}`}, answers: ${res.answers.length}, authority: ${authority.length}`,
            '',
        ]
        if (res.answers.length) {
            lines.push(';; ANSWER SECTION:')
            for (const ans of res.answers) {
                lines.push(`${ans.name.padEnd(26)} ${String(ans.TTL).padStart(5)}  IN  ${labelFor(ans).padEnd(6)} ${ans.data}`)
            }
        } else {
            lines.push(`;; No ${res.type} records found for ${res.name}`)
        }
        if (authority.length) {
            lines.push('', ';; AUTHORITY SECTION:')
            for (const auth of authority) {
                lines.push(`${auth.name.padEnd(26)} ${String(auth.TTL).padStart(5)}  IN  ${labelFor(auth).padEnd(6)} ${auth.data}`)
            }
        }
        return lines.join('\n')
    } catch (err) {
        if (controller.signal.aborted) return null
        const msg = (err as { data?: { statusMessage?: string } })?.data?.statusMessage || 'DNS lookup failed.'
        return `dig: ${msg}`
    } finally {
        endAbortable(controller)
    }
}

const fetchCurlOutput = async (rawArgs: string[]): Promise<string | null> => {
    const family: 'auto' | 'IPv4' | 'IPv6' = rawArgs.includes('-6') ? 'IPv6' : (rawArgs.includes('-4') ? 'IPv4' : 'auto')
    const targets = new Set(['ifconfig.me', 'ip.me', 'icanhazip.com', 'https://ifconfig.me', 'https://icanhazip.com'])
    const host = rawArgs.find(a => !a.startsWith('-'))?.toLowerCase()

    if (!host || !targets.has(host)) {
        return 'Try "curl ifconfig.me" (optional: -4 or -6) to print your public IP.'
    }

    const controller = beginAbortable()
    try {
        if (family === 'auto') {
            const info = await $fetch<NetworkApiResponse>('/api/network', { signal: controller.signal })
            if (controller.signal.aborted) return null
            return info.ip
        }
        const probe = await probeIpFamily(family, { signal: controller.signal })
        if (controller.signal.aborted) return null
        return probe.ip || `curl: (7) Failed to connect over ${family} (checked ${probe.checkedHosts.join(', ')})`
    } catch {
        if (controller.signal.aborted) return null
        return 'curl: (6) Could not resolve host'
    } finally {
        endAbortable(controller)
    }
}

const fetchWhoisOutput = async (domainArg: string): Promise<string | null> => {
    const domain = (domainArg || 'rizkyfauzan.id').toLowerCase().replace(/^https?:\/\//, '').split('/')[0]!.replace(/\.$/, '')
    const ownerCard = domain === 'rizkyfauzan.id'
        ? [
            'Registrant   : Rizky Fauzan Hanif',
            'Role         : Network & DevOps Engineer',
            'Location     : Sleman, Yogyakarta, Indonesia',
            'Credentials  : MTCNA · MTCTCE · Hurricane Electric IPv6 Sage',
            'Edge Network : Cloudflare Pages (HTTP/3, IPv6)',
        ]
        : []

    const controller = beginAbortable()
    try {
        const res = await $fetch<WhoisApiResponse>('/api/whois', {
            query: { domain },
            signal: controller.signal,
        })
        if (controller.signal.aborted) return null

        const ianaId = res.registrarIds?.find(id => /iana/i.test(id.type))?.identifier
        const abuseLine = [res.abuseEmail, res.abusePhone].filter(Boolean).join(' · ')
        const dsSummary = res.dnssecDs?.length
            ? res.dnssecDs.map(ds => `keyTag=${ds.keyTag} alg=${ds.algorithm} digestType=${ds.digestType}`).join(', ')
            : ''
        const lines = [
            `Domain Name  : ${res.domain}`,
            ...(res.handle ? [`Handle       : ${res.handle}`] : []),
            ...(res.registrar ? [`Registrar    : ${res.registrar}${ianaId ? ` (IANA ${ianaId})` : ''}`] : []),
            ...(abuseLine ? [`Abuse        : ${abuseLine}`] : []),
            ...(res.created ? [`Created      : ${formatShortDate(res.created)}`] : []),
            ...(res.updated ? [`Updated      : ${formatShortDate(res.updated)}`] : []),
            ...(res.expires ? [`Expires      : ${formatShortDate(res.expires)}`] : []),
            ...(res.rdapUpdated ? [`RDAP Updated : ${formatShortDate(res.rdapUpdated)}`] : []),
            ...(res.dnssec !== null ? [`DNSSEC       : ${res.dnssec ? 'signedDelegation' : 'unsigned'}${dsSummary ? ` (${dsSummary})` : ''}`] : []),
            ...(res.nameservers.length ? [`Name Servers : ${res.nameservers.join(', ')}`] : []),
            ...(res.status.length ? [`Status       : ${res.status.join(', ')}`] : []),
        ]
        if (ownerCard.length) lines.push('', ...ownerCard)
        return lines.join('\n')
    } catch (err) {
        if (controller.signal.aborted) return null
        const msg = (err as { data?: { statusMessage?: string } })?.data?.statusMessage || 'RDAP lookup failed.'
        if (ownerCard.length) {
            return [`Domain Name  : rizkyfauzan.id`, ...ownerCard, '', `; RDAP unavailable: ${msg}`].join('\n')
        }
        return `whois: ${msg}`
    } finally {
        endAbortable(controller)
    }
}

const formatLsOutput = (args: string[]): string => {
    const longFormat = args.some(p => p.startsWith('-') && p.includes('l'))
    const rawPath = args.find(p => !p.startsWith('-'))
    const normalized = rawPath ? (rawPath.length > 1 ? rawPath.replace(/\/+$/, '') : rawPath) : '/'
    const withSlash = normalized.startsWith('/') ? normalized : `/${normalized}`

    if (!rawPath || withSlash === '/' || rawPath === '~') {
        const dirs = VALID_ROUTES.filter(r => r !== '/').map(r => `${r.slice(1)}/`)
        if (!longFormat) return [...dirs, ...HOME_FILES].join('  ')
        const dirLines = dirs.map(d => `drwxr-xr-x 2 fauzan noc   4096 route ${d}`)
        const fileLines = HOME_FILES.map((f) => {
            const bytes = VIRTUAL_FILES[f]!().length
            return `-rw-r--r-- 1 fauzan noc ${String(bytes).padStart(6)} file  ${f}`
        })
        return [...dirLines, ...fileLines].join('\n')
    }

    if (withSlash === '/etc') {
        const names = ETC_FILES.map(f => f.slice('/etc/'.length))
        if (!longFormat) return names.join('  ')
        return ETC_FILES.map((f) => {
            const bytes = VIRTUAL_FILES[f]!().length
            return `-rw-r--r-- 1 root root ${String(bytes).padStart(6)} file  ${f.slice('/etc/'.length)}`
        }).join('\n')
    }

    if (VALID_ROUTES.includes(withSlash)) {
        return `(${withSlash} is a page route; run "cd ${withSlash}" to open it)`
    }

    return `ls: cannot access '${rawPath}': No such file or directory`
}

const runStandaloneFilter = (stage: string): string => {
    const tokens = tokenizeArgs(stage)
    const cmd = tokens[0]?.toLowerCase()
    const args = tokens.slice(1)

    const findFile = (): { file: string | null; rest: string[] } => {
        if (cmd === 'grep') {
            const flags: string[] = []
            const positional: string[] = []
            for (const a of args) {
                if (a.startsWith('-') && a.length > 1) flags.push(a)
                else positional.push(a)
            }
            if (positional.length < 2) return { file: null, rest: args }
            return { file: positional[1]!, rest: [...flags, positional[0]!] }
        }
        if (cmd === 'head' || cmd === 'tail') {
            const flags: string[] = []
            const positional: string[] = []
            for (let i = 0; i < args.length; i++) {
                const a = args[i]!
                if (a === '-n' && args[i + 1]) {
                    flags.push(a, args[++i]!)
                } else if (a.startsWith('-')) {
                    flags.push(a)
                } else {
                    positional.push(a)
                }
            }
            return { file: positional[0] ?? null, rest: flags }
        }
        const flags = args.filter(a => a.startsWith('-'))
        const file = args.find(a => !a.startsWith('-')) ?? null
        return { file, rest: flags }
    }

    const { file, rest } = findFile()
    if (!file) return `${cmd}: missing file operand (or pipe input with "| ${cmd}")`
    const resolver = VIRTUAL_FILES[file]
    if (!resolver) return `${cmd}: ${file}: No such file or directory`
    const result = applyTextFilter(resolver(), [cmd!, ...rest.map(r => (/\s/.test(r) ? `"${r}"` : r))].join(' '))
    return result.ok ? result.output : result.error
}

const executeProducer = async (
    raw: string,
    prompt: string,
    hasPipe: boolean,
): Promise<{ output: string } | { sideEffect: true } | { aborted: true }> => {
    const lower = raw.toLowerCase()

    if (!hasPipe) {
        if (lower === 'exit' || lower === 'quit' || lower === 'logout') {
            close()
            return { sideEffect: true }
        }
        if (lower === 'clear' || lower === 'cls') {
            entries.value = []
            return { sideEffect: true }
        }
        if (lower === 'nano' || lower.startsWith('nano ')) {
            await openNano(raw, raw.slice(4).trim() || 'untitled.txt', prompt)
            return { sideEffect: true }
        }
        if (lower === 'ping' || lower.startsWith('ping ')) {
            await runPing(raw, raw.slice(4).trim() || 'rizkyfauzan.id', prompt)
            return { sideEffect: true }
        }
        if (lower === 'cd' || lower === 'cd ~' || lower.startsWith('cd ')) {
            const rawArg = raw.split(/\s+/)[1]
            let dest = !rawArg || rawArg === '~' ? '/' : rawArg
            if (dest === '..' || dest === '../') dest = '/'
            else if (dest === '-') dest = previousRoute.value || '/'
            const stripped = dest.length > 1 ? dest.replace(/\/+$/, '') : dest
            const normalized = stripped.startsWith('/') ? stripped : `/${stripped}`
            if (VALID_ROUTES.includes(normalized)) {
                if (normalized !== route.path) previousRoute.value = route.path
                await pushEntry(raw, `Navigating to ${normalized}...`, prompt)
                close()
                router.push(normalized)
            } else {
                await pushEntry(raw, `bash: cd: ${rawArg || dest}: No such file or directory (try "ls")`, prompt)
            }
            return { sideEffect: true }
        }
        if (lower.startsWith('open ')) {
            const target = raw.slice(5).trim().toLowerCase()
            const url = OPEN_LINKS[target]
            if (url) {
                window.open(url, '_blank', 'noopener,noreferrer')
                await pushEntry(raw, `Opening ${url}...`, prompt)
            } else {
                await pushEntry(raw, `open: unknown target "${target}". Try: ${OPEN_TARGETS.join(', ')}`, prompt)
            }
            return { sideEffect: true }
        }
    }

    if (lower === 'help' || lower === '?') {
        return {
            output: [
                'Available commands:',
                '  help | man <cmd>              Command list or per-command manual',
                '  whoami | id | hostname | pwd | date | uptime',
                '  uname -a | ps aux | df -h | free -h',
                '  cat <file> | ls [-l] [path]   Read files or list routes/files',
                '  grep [-i|-v|-c] | wc | head | tail  Filter files or pipe output (|)',
                '  ip [-4|-6] addr | ip route    Live dual-stack IP, ASN & routing table',
                '  ss -tuln | ping [host]        Listening sockets & Cloudflare edge RTT',
                '  dig <domain> [type] [+short]  DoH lookup with ANSWER & AUTHORITY',
                '  curl [-4|-6] ifconfig.me      Print your public IP address',
                '  whois [domain]                Live RDAP lookup (plus card for rizkyfauzan.id)',
                '  nano [file]                   Editor saving to haste.zxn.my.id',
                '  fastfetch | neofetch          Debian 13 system summary card',
                '  cowsay [text] | fortune       Wrapped ASCII cow or random quote',
                '  theme | echo <text>           Cycle color mode or print text',
                '  history [-c]                  Show or clear saved command history',
                '  open <target> | cd <route>    External links or navigate (.., -, /projects/)',
                '  clear | exit                  Clear screen or close session',
                'Shortcuts: Tab complete · ↑/↓ history · ^R search · ^L clear · ^C cancel · ^U erase',
            ].join('\n'),
        }
    }

    if (lower === 'man' || lower.startsWith('man ')) {
        const cmd = raw.slice(3).trim().toLowerCase()
        if (!cmd) return { output: `What manual page do you want? Try: ${MAN_TARGETS.join(', ')}` }
        return { output: MAN_PAGES[cmd] || `No manual entry for ${cmd} (available: ${MAN_TARGETS.join(', ')})` }
    }

    if (lower === 'whoami') return { output: 'fauzan (Rizky Fauzan Hanif - Network & DevOps Engineer)\nLocation: Sleman, Yogyakarta, Indonesia\nContact : contact@rizkyfauzan.id' }
    if (lower === 'id') return { output: 'uid=1000(fauzan) gid=1000(noc) groups=1000(noc),27(sudo),999(docker),1001(bgp)' }
    if (lower === 'hostname') return { output: 'rizkyfauzan.id' }
    if (lower === 'pwd') return { output: route.path === '/' ? '/home/fauzan' : `/home/fauzan${route.path}` }

    if (lower === 'date') {
        const now = new Date()
        const wib = new Intl.DateTimeFormat('en-GB', {
            timeZone: 'Asia/Jakarta',
            dateStyle: 'full',
            timeStyle: 'medium',
            hour12: false,
        }).format(now)
        return { output: `${wib} WIB (UTC+7)\n${now.toUTCString()}` }
    }

    if (lower === 'uptime') {
        const secs = Math.max(1, Math.floor((Date.now() - sessionStartedAt) / 1000))
        const mins = Math.floor(secs / 60)
        const rem = secs % 60
        const upStr = mins > 0 ? `${mins} min, ${rem} sec` : `${secs} sec`
        return { output: `up ${upStr},  1 user,  load average: 0.01, 0.03, 0.05` }
    }

    if (lower === 'uname' || lower === 'uname -a') {
        return { output: 'Linux rizkyfauzan 6.12.0-trixie-amd64 #1 SMP PREEMPT_DYNAMIC Debian 13 (trixie) x86_64 GNU/Linux' }
    }

    if (lower === 'cat' || lower.startsWith('cat ')) {
        const target = raw.slice(3).trim()
        if (!target) return { output: `usage: cat <file> (try: ${CAT_TARGETS.join(', ')})` }
        const resolver = VIRTUAL_FILES[target]
        if (resolver) return { output: resolver() }
        if (VALID_ROUTES.includes(target.replace(/\/$/, '') || '/') || target === '/etc' || target === '/etc/') {
            return { output: `cat: ${target}: Is a directory` }
        }
        return { output: `cat: ${target}: No such file or directory` }
    }

    if (/^(grep|wc|head|tail)(\s|$)/i.test(raw)) {
        return { output: runStandaloneFilter(raw) }
    }

    if (lower === 'ls' || lower.startsWith('ls ')) {
        return { output: formatLsOutput(raw.split(/\s+/).slice(1)) }
    }

    if (lower === 'ip a' || lower === 'ip addr') {
        const out = await fetchIpAddrOutput('all')
        return out === null ? { aborted: true } : { output: out }
    }
    if (lower === 'ip -4 a' || lower === 'ip -4 addr') {
        const out = await fetchIpAddrOutput('IPv4')
        return out === null ? { aborted: true } : { output: out }
    }
    if (lower === 'ip -6 a' || lower === 'ip -6 addr') {
        const out = await fetchIpAddrOutput('IPv6')
        return out === null ? { aborted: true } : { output: out }
    }
    if (lower === 'ip route' || lower === 'ip r') {
        return { output: VALID_ROUTES.map(r => `${r.padEnd(15)} via rizkyfauzan.id dev eth0 proto static`).join('\n') }
    }
    if (lower === '::1') return { output: 'There is no place like ::1' }

    if (lower === 'ss -tuln' || lower === 'ss') {
        return {
            output: [
                'Netid  State   Local Address:Port   Process',
                'tcp    LISTEN  [::]:443             cloudflare-edge (https)',
                'udp    LISTEN  [::]:443             cloudflare-edge (http3/quic)',
                'tcp    LISTEN  [::]:179             bgpd (simulated)',
                'udp    LISTEN  [::]:51820           wireguard (simulated)',
                'tcp    LISTEN  127.0.0.1:9090       prometheus (simulated)',
            ].join('\n'),
        }
    }

    if (lower === 'ps' || lower === 'ps aux') {
        return {
            output: [
                'USER       PID %CPU %MEM COMMAND',
                'root         1  0.0  0.1 /sbin/init',
                'root       142  0.0  0.2 sshd: fauzan@pts/0',
                'fauzan     301  0.2  1.4 /usr/bin/node /srv/rizkyfauzan.id/worker.mjs',
                'fauzan     412  0.1  0.4 /usr/sbin/bgpd --config /etc/frr/bgpd.conf',
                'fauzan     518  0.0  0.1 -bash',
            ].join('\n'),
        }
    }

    if (lower === 'df' || lower === 'df -h') {
        return {
            output: [
                'Filesystem      Size  Used Avail Use% Mounted on',
                'cloudflare-edge  10G  1.9M   10G   1% /',
                'supabase-pg     500M   12M  488M   3% /srv/guestbook',
                'sharp-avif-cdn    1G  480K  1.0G   1% /var/www/images',
            ].join('\n'),
        }
    }

    if (lower === 'free' || lower === 'free -h') {
        return {
            output: [
                '               total        used        free      available',
                'Mem:           128Mi        18Mi       110Mi          110Mi',
                'Swap:             0B          0B          0B',
            ].join('\n'),
        }
    }

    if (lower === 'dig' || lower.startsWith('dig ')) {
        const out = await fetchDigOutput(raw.split(/\s+/).slice(1))
        return out === null ? { aborted: true } : { output: out }
    }

    if (lower === 'curl' || lower.startsWith('curl ')) {
        const out = await fetchCurlOutput(raw.split(/\s+/).slice(1))
        return out === null ? { aborted: true } : { output: out }
    }

    if (lower === 'whois' || lower.startsWith('whois ')) {
        const out = await fetchWhoisOutput(raw.slice(5).trim())
        return out === null ? { aborted: true } : { output: out }
    }

    if (lower === 'cowsay' || lower.startsWith('cowsay ')) {
        const width = window.innerWidth < 480 ? 32 : 46
        return { output: formatCowsay(raw.slice(6).trim() || getRandomQuote(), width) }
    }

    if (lower === 'fortune') return { output: `"${getRandomQuote()}"` }

    if (lower === 'theme') {
        cycle()
        return { output: `Color mode switched to: ${mode.value}` }
    }

    if (/^history\s+-c$/.test(lower)) {
        history.value = []
        historyIndex.value = 0
        historyDraft.value = ''
        persistHistory()
        return { output: 'Command history cleared.' }
    }

    if (lower === 'history') {
        return { output: history.value.map((cmd, idx) => `${String(idx + 1).padStart(3)}  ${cmd}`).join('\n') }
    }

    if (lower === 'echo' || lower.startsWith('echo ')) return { output: raw.slice(5) }

    if (lower === 'fastfetch' || lower === 'neofetch') {
        return {
            output: [
                '       _,met$$$$$gg.          fauzan@rizkyfauzan',
                '    ,g$$$$$$$$$$$$$$$P.       ──────────────────',
                '  ,g$$P"     """Y$$.".        OS     : Debian GNU/Linux 13 (trixie)',
                ' ,$$P\'              `$$$.     Host   : Cloudflare Pages (Edge SSR)',
                '\',$$P       ,ggs.     `$$b:   Kernel : 6.12.0-trixie-amd64',
                '`d$$\'     ,$P"\'   .    $$$    Shell  : bash 5.2',
                ' $$P      d$\'     ,    $$P    Role   : Network & DevOps Engineer',
                ' $$:      $$.   -    ,d$$\'    Certs  : MTCNA · MTCTCE · IPv6 Sage',
                ' $$;      Y$b._   _,d$P\'      Stack  : Nuxt 4 · Vue 3 · Supabase',
                ' Y$$.    `.`"Y$$$$P"\'         Loc    : Yogyakarta, Indonesia',
                ' `$$b      "-.__              Site   : https://rizkyfauzan.id',
                '  `Y$$',
                '   `Y$$.',
                '     `$$b.',
                '       `Y$$b.',
                '          `"Y$b._',
                '              `"""',
            ].join('\n'),
        }
    }

    if (lower === 'dns') return { output: "It's always DNS." }
    if (lower.startsWith('sudo')) return { output: 'fauzan is not in the sudoers file. This incident will be reported.' }

    return { output: `bash: ${raw.split(/\s+/)[0]}: command not found (type "help")` }
}

const submit = async () => {
    const prompt = promptLabel.value
    const raw = currentInput.value.trim()
    currentInput.value = ''

    if (!raw) {
        await pushEntry('', undefined, prompt)
        return
    }

    if (raw.toLowerCase() !== 'history -c' && history.value[history.value.length - 1] !== raw) {
        history.value.push(raw)
        if (history.value.length > MAX_HISTORY) {
            history.value.splice(0, history.value.length - MAX_HISTORY)
        }
        persistHistory()
    }
    historyIndex.value = history.value.length
    historyDraft.value = ''

    const stages = splitPipeline(raw)
    if (!stages.length) {
        await pushEntry(raw, undefined, prompt)
        return
    }

    const producer = stages[0]!
    const filters = stages.slice(1)
    const result = await executeProducer(producer, prompt, filters.length > 0)
    if ('sideEffect' in result || 'aborted' in result) return

    let output = result.output
    for (const stage of filters) {
        const filtered = applyTextFilter(output, stage)
        if (!filtered.ok) {
            await pushEntry(raw, filtered.error, prompt)
            return
        }
        output = filtered.output
    }

    await pushEntry(raw, output, prompt)
}

const browseHistory = (delta: number) => {
    if (!history.value.length) return
    if (historyIndex.value === history.value.length && delta < 0) {
        historyDraft.value = currentInput.value
    }
    const next = Math.min(Math.max(historyIndex.value + delta, 0), history.value.length)
    historyIndex.value = next
    currentInput.value = next === history.value.length ? historyDraft.value : (history.value[next] ?? '')
}

const applyCompletion = async (raw: string, base: string, arg: string, candidates: string[]) => {
    const matches = candidates.filter(c => c.toLowerCase().startsWith(arg.toLowerCase()))
    if (matches.length === 1) {
        currentInput.value = `${base}${matches[0]}`
    } else if (matches.length > 1) {
        const prefix = commonPrefix(matches.map(m => m.toLowerCase()))
        if (prefix.length > arg.length) {
            currentInput.value = `${base}${matches[0]!.slice(0, prefix.length)}`
        } else {
            await pushEntry(raw, matches.join('   '))
        }
    }
}

const autocomplete = async () => {
    const raw = currentInput.value
    const lower = raw.toLowerCase()

    const navMatch = raw.match(/^cd\s+(.*)$/i)
    if (navMatch) {
        const arg = navMatch[1]!.replace(/\/+$/, '')
        const normalizedArg = arg && !arg.startsWith('/') ? `/${arg}` : arg
        await applyCompletion(raw, 'cd ', normalizedArg, VALID_ROUTES)
        return
    }

    const manMatch = raw.match(/^man\s+(.*)$/i)
    if (manMatch) {
        await applyCompletion(raw, 'man ', manMatch[1]!, MAN_TARGETS)
        return
    }

    const catMatch = raw.match(/^cat\s+(.*)$/i)
    if (catMatch) {
        await applyCompletion(raw, 'cat ', catMatch[1]!, CAT_TARGETS)
        return
    }

    const openMatch = raw.match(/^open\s+(.*)$/i)
    if (openMatch) {
        await applyCompletion(raw, 'open ', openMatch[1]!, OPEN_TARGETS)
        return
    }

    const curlMatch = raw.match(/^curl\s+(.*)$/i)
    if (curlMatch) {
        const tail = curlMatch[1]!
        const lastSpace = tail.lastIndexOf(' ')
        const prefix = lastSpace >= 0 ? `curl ${tail.slice(0, lastSpace + 1)}` : 'curl '
        const token = lastSpace >= 0 ? tail.slice(lastSpace + 1) : tail
        await applyCompletion(raw, prefix, token, CURL_TARGETS)
        return
    }

    const digTypeMatch = raw.match(/^dig\s+(\S+)\s+(\S*)$/i)
    if (digTypeMatch && !digTypeMatch[1]!.startsWith('@')) {
        await applyCompletion(raw, `dig ${digTypeMatch[1]} `, digTypeMatch[2]!, DNS_TYPES)
        return
    }

    const grepFileMatch = raw.match(/^(grep\s+)(.*)$/i)
    if (grepFileMatch) {
        const tokens = tokenizeArgs(grepFileMatch[2]!)
        const trailingSpace = /\s$/.test(raw)
        const nonFlagCount = tokens.filter(t => !(t.startsWith('-') && t.length > 1)).length
        const completingFile = (nonFlagCount >= 1 && trailingSpace) || nonFlagCount >= 2
        if (completingFile) {
            const lastSpace = raw.lastIndexOf(' ')
            await applyCompletion(raw, raw.slice(0, lastSpace + 1), raw.slice(lastSpace + 1), CAT_TARGETS)
        }
        return
    }

    const fileFilterMatch = raw.match(/^((?:wc|head|tail)\s+(?:.*\s+)?)(\S*)$/i)
    if (fileFilterMatch) {
        await applyCompletion(raw, fileFilterMatch[1]!, fileFilterMatch[2]!, CAT_TARGETS)
        return
    }

    const matches = COMMANDS.filter(cmd => cmd.startsWith(lower))
    if (matches.length === 1) {
        currentInput.value = matches[0]!
    } else if (matches.length > 1) {
        const prefix = commonPrefix(matches)
        if (prefix.length > lower.length) {
            currentInput.value = prefix
        } else {
            await pushEntry(raw, matches.map(m => m.trim()).join('   '))
        }
    }
}

watch(isOpen, async (opened) => {
    if (!opened) {
        detachViewport()
        unlockBodyScroll()
        return
    }
    if (!previousFocus) {
        previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null
    }
    lockBodyScroll()
    attachViewport()
    await nextTick()
    inputEl.value?.focus()
    await scrollToBottom()
})

const onKeydown = (e: KeyboardEvent) => {
    if (isOpen.value && ctrlArmed.value && !e.ctrlKey && !e.metaKey && !e.altKey) {
        const target = e.target
        if (target === inputEl.value || target === searchEl.value || target === nanoEl.value) {
            if (!['Shift', 'Control', 'Alt', 'Meta', 'CapsLock', 'Unidentified', 'Process'].includes(e.key)) {
                if (e.key.length === 1) {
                    e.preventDefault()
                    e.stopPropagation()
                    ctrlArmed.value = false
                    const scope = target === nanoEl.value ? 'nano' : (target === searchEl.value ? 'search' : 'prompt')
                    runCtrlShortcut(e.key.toLowerCase(), scope)
                    return
                }
                if (e.key === 'Escape') {
                    ctrlArmed.value = false
                }
            }
        }
    }
    if (e.key === 'Escape' && isOpen.value) {
        e.preventDefault()
        e.stopPropagation()
        if (searchMode.value) cancelSearch()
        else if (nanoOpen.value) exitNano()
        else close()
        return
    }
    const target = e.target as HTMLElement | null
    const isEditable = target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)
    if (e.key === '`' && !e.ctrlKey && !e.metaKey && !e.altKey && !isEditable) {
        e.preventDefault()
        if (isOpen.value) close()
        else open()
    }
}

onMounted(() => {
    try {
        const saved = localStorage.getItem(HISTORY_STORAGE_KEY)
        if (saved) {
            const parsed = JSON.parse(saved)
            if (Array.isArray(parsed)) {
                history.value = parsed.filter((item): item is string => typeof item === 'string').slice(-MAX_HISTORY)
                historyIndex.value = history.value.length
            }
        }
    } catch {
        // Ignore malformed or blocked localStorage.
    }
    document.addEventListener('keydown', onKeydown, true)
})

onUnmounted(() => {
    abortActiveCommand()
    detachViewport()
    unlockBodyScroll()
    document.removeEventListener('keydown', onKeydown, true)
})
</script>

<style scoped>
.terminal-scroll {
    scrollbar-width: thin;
    scrollbar-color: var(--color-border) transparent;
}

.terminal-pre,
.quick-keys {
    -ms-overflow-style: none;
    scrollbar-width: none;
}

.terminal-pre::-webkit-scrollbar,
.quick-keys::-webkit-scrollbar {
    display: none;
}
</style>
