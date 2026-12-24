import type { H3Event } from 'h3'

export default defineNitroPlugin((nitroApp) => {
  nitroApp.hooks.hook('site-config:init', ({ siteConfig, event }) => {
    const url = getRequestURL(event as H3Event)
    if ((url.pathname === '/resume' || url.pathname === '/resume/') && url.searchParams.get('lang') === 'id') {
      siteConfig.push({
        _context: 'resume-lang-query',
        currentLocale: 'id',
      })
    }
  })
})
