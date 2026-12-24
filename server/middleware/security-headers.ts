const SECURITY_HEADERS: Record<string, string> = {
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    'Strict-Transport-Security': 'max-age=31536000; includeSubDomains; preload',
    'Permissions-Policy': 'accelerometer=(), camera=(), geolocation=(), gyroscope=(), magnetometer=(), microphone=(), payment=(), usb=()',
    'Content-Security-Policy-Report-Only': "default-src 'self'; script-src 'self' 'unsafe-inline' https://u.zxn.my.id; style-src 'self' 'unsafe-inline'; img-src 'self' data: https://ik.imagekit.io https://*.googleusercontent.com https://avatars.githubusercontent.com https://cdn.discordapp.com; font-src 'self' data:; connect-src 'self' https://u.zxn.my.id https://api.lanyard.rest https://api4.ipify.org https://api6.ipify.org https://ipv4.icanhazip.com https://ipv6.icanhazip.com; frame-ancestors 'none'; base-uri 'self'; form-action 'self'",
}

// Cloudflare Pages _headers only applies to static assets, not Worker SSR responses.
export default defineEventHandler((event) => {
    setResponseHeaders(event, SECURITY_HEADERS)
})
