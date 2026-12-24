import { featuredProjects, resumeTranslations } from '../data/resume.ts'

export const VALID_ROUTES = ['/', '/about', '/projects', '/achievements', '/certificates', '/contact', '/guestbook', '/resume', '/net', '/tools', '/bgp', '/credits']

export const ETC_FILES = ['/etc/os-release', '/etc/motd', '/etc/hosts']
export const HOME_FILES = ['about.txt', 'projects.txt', 'skills.txt', 'certs.txt', 'contact.txt']

export const MOTD = [
    'Linux rizkyfauzan 6.12.0-trixie-amd64 #1 SMP PREEMPT_DYNAMIC Debian 13 (trixie)',
    '',
    'The programs included with the Debian GNU/Linux system are free software;',
    'the exact distribution terms for each program are described in the',
    'individual files in /usr/share/doc/*/copyright.',
    '',
    'Debian GNU/Linux comes with ABSOLUTELY NO WARRANTY, to the extent',
    'permitted by applicable law.',
    'Type "help" for available commands (Tab autocomplete, Ctrl+R/L/C/U, pipes supported).',
].join('\n')

export const VIRTUAL_FILES: Record<string, () => string> = {
    '/etc/os-release': () => [
        'PRETTY_NAME="Debian GNU/Linux 13 (trixie)"',
        'NAME="Debian GNU/Linux"',
        'VERSION_ID="13"',
        'VERSION="13 (trixie)"',
        'VERSION_CODENAME=trixie',
        'ID=debian',
        'HOME_URL="https://rizkyfauzan.id/"',
    ].join('\n'),
    '/etc/motd': () => MOTD,
    '/etc/hosts': () => [
        '127.0.0.1       localhost',
        '127.0.1.1       rizkyfauzan.id rizkyfauzan',
        '::1             localhost ip6-localhost ip6-loopback',
        'ff02::1         ip6-allnodes',
        'ff02::2         ip6-allrouters',
    ].join('\n'),
    'about.txt': () => resumeTranslations.en.aboutMe.join('\n\n'),
    'projects.txt': () => featuredProjects.map(p => `- ${p.title} (${p.period})\n  ${p.summary}\n  Stack: ${p.stack.join(', ')}`).join('\n\n'),
    'skills.txt': () => resumeTranslations.en.skills.map(s => `- ${s}`).join('\n'),
    'certs.txt': () => resumeTranslations.en.certifications.map(c => `- ${c.name} (${c.issuer}, ${c.date})`).join('\n'),
    'contact.txt': () => [
        'Email    : contact@rizkyfauzan.id',
        'GitHub   : https://github.com/fzzzn',
        'LinkedIn : https://linkedin.com/in/rizky-fauzan-hanif',
        'X        : https://x.com/rizkyfauzanid',
        'Telegram : https://t.me/rizkyfauzanid',
        'Discord  : fzzzn_',
    ].join('\n'),
}

export const CAT_TARGETS = Object.keys(VIRTUAL_FILES)
export const DNS_TYPES = ['A', 'AAAA', 'CNAME', 'MX', 'TXT', 'NS', 'SOA', 'CAA', 'PTR']
export const DNS_TYPE_NAMES: Record<number, string> = {
    1: 'A',
    2: 'NS',
    5: 'CNAME',
    6: 'SOA',
    12: 'PTR',
    15: 'MX',
    16: 'TXT',
    28: 'AAAA',
    33: 'SRV',
    46: 'RRSIG',
    48: 'DNSKEY',
    257: 'CAA',
}

export const OPEN_LINKS: Record<string, string> = {
    notes: 'https://notes.rizkyfauzan.id',
    github: 'https://github.com/fzzzn',
    linkedin: 'https://linkedin.com/in/rizky-fauzan-hanif',
    haste: 'https://haste.zxn.my.id',
    x: 'https://x.com/rizkyfauzanid',
    telegram: 'https://t.me/rizkyfauzanid',
}
export const OPEN_TARGETS = Object.keys(OPEN_LINKS)
export const CURL_TARGETS = ['-4', '-6', 'ifconfig.me', 'icanhazip.com', 'ip.me']

export const MAN_PAGES: Record<string, string> = {
    ip: [
        'NAME',
        '  ip - show live network addresses and routes',
        '',
        'SYNOPSIS',
        '  ip [-4|-6] addr | ip route',
        '',
        'NOTES',
        '  Uses /api/network for primary edge IP and probes the alternate stack',
        '  via icanhazip.com (with ipify.org fallback) and /api/ip-info.',
    ].join('\n'),
    dig: [
        'NAME',
        '  dig - DNS lookup utility (Cloudflare DoH)',
        '',
        'SYNOPSIS',
        '  dig [@resolver] <domain> [type] [+short]',
        '',
        'SUPPORTED TYPES',
        `  ${DNS_TYPES.join(', ')}`,
        '',
        'EXAMPLES',
        '  dig rizkyfauzan.id AAAA',
        '  dig google.com MX +short',
    ].join('\n'),
    curl: [
        'NAME',
        '  curl - print your public IP address',
        '',
        'SYNOPSIS',
        '  curl [-4|-6] <ifconfig.me|icanhazip.com|ip.me>',
        '',
        'EXAMPLES',
        '  curl ifconfig.me',
        '  curl -6 icanhazip.com',
    ].join('\n'),
    whois: [
        'NAME',
        '  whois - live domain registration lookup via RDAP',
        '',
        'SYNOPSIS',
        '  whois [domain]',
        '',
        'EXAMPLES',
        '  whois rizkyfauzan.id',
        '  whois cloudflare.com',
    ].join('\n'),
    ping: [
        'NAME',
        '  ping - measure HTTP RTT to Cloudflare edge',
        '',
        'SYNOPSIS',
        '  ping [rizkyfauzan.id]',
        '',
        'NOTES',
        '  Raw ICMP sockets are not permitted in browsers.',
    ].join('\n'),
    nano: [
        'NAME',
        '  nano - text editor backed by haste.zxn.my.id',
        '',
        'SYNOPSIS',
        '  nano [filename]',
        '',
        'SHORTCUTS',
        '  Ctrl+O / Ctrl+S  Save buffer to Haste and copy URL',
        '  Ctrl+X / ESC     Exit (asks confirmation if unsaved)',
    ].join('\n'),
    cd: [
        'NAME',
        '  cd - navigate to a site route',
        '',
        'SYNOPSIS',
        '  cd [route | ~ | .. | -]',
        '',
        'EXAMPLES',
        '  cd /projects/',
        '  cd -',
    ].join('\n'),
    ls: [
        'NAME',
        '  ls - list virtual files and site routes',
        '',
        'SYNOPSIS',
        '  ls [-l] [path]',
        '',
        'EXAMPLES',
        '  ls -l',
        '  ls /etc',
    ].join('\n'),
    cat: [
        'NAME',
        '  cat - print virtual file contents',
        '',
        'SYNOPSIS',
        '  cat <file>',
        '',
        'FILES',
        `  ${CAT_TARGETS.join(', ')}`,
    ].join('\n'),
    grep: [
        'NAME',
        '  grep - filter lines matching text',
        '',
        'SYNOPSIS',
        '  grep [-i|-v|-c] <pattern> [file]',
        '  <command> | grep [-i|-v|-c] <pattern>',
        '',
        'EXAMPLES',
        '  grep -i bgp projects.txt',
        '  dig rizkyfauzan.id A | grep 104',
    ].join('\n'),
    wc: [
        'NAME',
        '  wc - count lines, words, and bytes',
        '',
        'SYNOPSIS',
        '  wc [-l|-w|-c] [file]',
        '  <command> | wc [-l|-w|-c]',
    ].join('\n'),
    head: [
        'NAME',
        '  head - output first N lines (default 10)',
        '',
        'SYNOPSIS',
        '  head [-n N] [file]',
        '  <command> | head [-n N]',
    ].join('\n'),
    tail: [
        'NAME',
        '  tail - output last N lines (default 10)',
        '',
        'SYNOPSIS',
        '  tail [-n N] [file]',
        '  <command> | tail [-n N]',
    ].join('\n'),
    history: [
        'NAME',
        '  history - show or clear saved command history',
        '',
        'SYNOPSIS',
        '  history [-c]',
    ].join('\n'),
    cowsay: [
        'NAME',
        '  cowsay - wrapped ASCII cow speech bubble',
        '',
        'SYNOPSIS',
        '  cowsay [text]',
    ].join('\n'),
    open: [
        'NAME',
        '  open - open external profile or tool link',
        '',
        'SYNOPSIS',
        `  open <${OPEN_TARGETS.join('|')}>`,
    ].join('\n'),
    theme: [
        'NAME',
        '  theme - cycle light, dark, and system color modes',
        '',
        'SYNOPSIS',
        '  theme',
    ].join('\n'),
}

export const MAN_TARGETS = Object.keys(MAN_PAGES)

export const COMMANDS = [
    'help',
    'man ',
    'whoami',
    'id',
    'hostname',
    'pwd',
    'date',
    'uptime',
    'uname -a',
    'cat ',
    'grep ',
    'wc ',
    'head ',
    'tail ',
    'ls',
    'ls -l',
    'ip addr',
    'ip -4 addr',
    'ip -6 addr',
    'ip route',
    'ss -tuln',
    'ps aux',
    'df -h',
    'free -h',
    'dig ',
    'curl ',
    'whois ',
    'ping',
    'fastfetch',
    'neofetch',
    'cowsay ',
    'fortune',
    'theme',
    'history',
    'history -c',
    'echo ',
    'nano ',
    'open ',
    'cd ',
    'dns',
    'clear',
    'exit',
]

export const commonPrefix = (list: string[]): string => {
    if (!list.length) return ''
    let prefix = list[0]!
    for (let i = 1; i < list.length; i++) {
        while (!list[i]!.startsWith(prefix)) {
            prefix = prefix.slice(0, -1)
            if (!prefix) return ''
        }
    }
    return prefix
}

export const wrapText = (text: string, maxWidth = 46): string[] => {
    const words = text.split(/\s+/).filter(Boolean)
    if (!words.length) return ['']
    const lines: string[] = []
    let line = ''
    for (const word of words) {
        if (!line) {
            if (word.length <= maxWidth) {
                line = word
            } else {
                for (let i = 0; i < word.length; i += maxWidth) {
                    lines.push(word.slice(i, i + maxWidth))
                }
            }
        } else if (line.length + 1 + word.length <= maxWidth) {
            line += ` ${word}`
        } else {
            lines.push(line)
            if (word.length <= maxWidth) {
                line = word
            } else {
                line = ''
                for (let i = 0; i < word.length; i += maxWidth) {
                    lines.push(word.slice(i, i + maxWidth))
                }
            }
        }
    }
    if (line) lines.push(line)
    return lines
}

export const formatCowsay = (text: string, maxWidth = 46): string => {
    const lines = wrapText(text, maxWidth)
    const width = Math.max(...lines.map(l => l.length), 1)
    const top = ` ${'_'.repeat(width + 2)}`
    const bottom = ` ${'-'.repeat(width + 2)}`
    const body = lines.map((line, i) => {
        const padded = line.padEnd(width)
        if (lines.length === 1) return `< ${padded} >`
        if (i === 0) return `/ ${padded} \\`
        if (i === lines.length - 1) return `\\ ${padded} /`
        return `| ${padded} |`
    })
    return [
        top,
        ...body,
        bottom,
        '        \\   ^__^',
        '         \\  (oo)\\_______',
        '            (__)\\       )\\/\\',
        '                ||----w |',
        '                ||     ||',
    ].join('\n')
}

export const tokenizeArgs = (input: string): string[] => {
    const tokens: string[] = []
    let current = ''
    let quote: '"' | "'" | null = null
    for (let i = 0; i < input.length; i++) {
        const ch = input[i]!
        if (quote) {
            if (ch === quote) quote = null
            else current += ch
        } else if (ch === '"' || ch === "'") {
            quote = ch
        } else if (/\s/.test(ch)) {
            if (current) {
                tokens.push(current)
                current = ''
            }
        } else {
            current += ch
        }
    }
    if (current) tokens.push(current)
    return tokens
}

export const splitPipeline = (input: string): string[] => {
    const parts: string[] = []
    let current = ''
    let quote: '"' | "'" | null = null
    for (let i = 0; i < input.length; i++) {
        const ch = input[i]!
        if (quote) {
            if (ch === quote) quote = null
            current += ch
        } else if (ch === '"' || ch === "'") {
            quote = ch
            current += ch
        } else if (ch === '|') {
            parts.push(current.trim())
            current = ''
        } else {
            current += ch
        }
    }
    parts.push(current.trim())
    return parts.filter(Boolean)
}

export const applyTextFilter = (
    input: string,
    stage: string,
): { ok: true; output: string } | { ok: false; error: string } => {
    const tokens = tokenizeArgs(stage)
    const cmd = tokens[0]?.toLowerCase()
    const args = tokens.slice(1)
    const lines = input ? input.split('\n') : []

    if (cmd === 'grep') {
        let ignoreCase = false
        let invert = false
        let countOnly = false
        const rest: string[] = []
        for (const arg of args) {
            if (arg.startsWith('-') && arg.length > 1) {
                for (const flag of arg.slice(1)) {
                    if (flag === 'i') ignoreCase = true
                    else if (flag === 'v') invert = true
                    else if (flag === 'c') countOnly = true
                }
            } else {
                rest.push(arg)
            }
        }
        const pattern = rest[0]
        if (!pattern) return { ok: false, error: 'grep: missing pattern (try: man grep)' }
        const needle = ignoreCase ? pattern.toLowerCase() : pattern
        const matched = lines.filter((line) => {
            const haystack = ignoreCase ? line.toLowerCase() : line
            const hit = haystack.includes(needle)
            return invert ? !hit : hit
        })
        return { ok: true, output: countOnly ? String(matched.length) : matched.join('\n') }
    }

    if (cmd === 'wc') {
        const flag = args.find(a => a.startsWith('-'))
        const lineCount = lines.length
        const wordCount = input.trim() ? input.trim().split(/\s+/).length : 0
        const byteCount = input.length
        if (flag === '-l') return { ok: true, output: String(lineCount) }
        if (flag === '-w') return { ok: true, output: String(wordCount) }
        if (flag === '-c') return { ok: true, output: String(byteCount) }
        return { ok: true, output: `${String(lineCount).padStart(4)} ${String(wordCount).padStart(5)} ${String(byteCount).padStart(6)}` }
    }

    if (cmd === 'head' || cmd === 'tail') {
        let count = 10
        const nIdx = args.indexOf('-n')
        if (nIdx >= 0 && args[nIdx + 1]) {
            const parsed = Number.parseInt(args[nIdx + 1]!, 10)
            if (Number.isFinite(parsed) && parsed >= 0) count = parsed
        } else {
            const shortFlag = args.find(a => /^-\d+$/.test(a))
            if (shortFlag) count = Number.parseInt(shortFlag.slice(1), 10)
        }
        const sliced = cmd === 'head' ? lines.slice(0, count) : (count === 0 ? [] : lines.slice(-count))
        return { ok: true, output: sliced.join('\n') }
    }

    return { ok: false, error: `bash: ${cmd || stage}: unsupported pipe command (supported: grep, wc, head, tail)` }
}

export const formatShortDate = (iso: string | null): string => {
    if (!iso) return 'Unknown'
    return iso.slice(0, 10)
}
