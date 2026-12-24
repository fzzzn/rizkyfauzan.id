// https://nuxt.com/docs/api/configuration/nuxt-config
import tailwindcss from "@tailwindcss/vite";
import { definePerson } from "nuxt-schema-org/schema";

export default defineNuxtConfig({
  compatibilityDate: "2025-05-15",
  devtools: { enabled: false },
  pages: true,
  css: ["~/assets/css/main.css"],
  vite: {
    plugins: [tailwindcss()],
    // Pre-bundle gsap and its plugins so they are not discovered at runtime.
    // Without this Vite reloads the page when a route first imports SplitText
    // (or ScrollTrigger), which on mobile kills the About intro and leaves the
    // heading blank until a fallback force-shows it.
    optimizeDeps: {
      include: ["gsap", "gsap/ScrollTrigger", "gsap/SplitText"],
    },
    build: {
      sourcemap: false,
      minify: true,
      cssMinify: true,
      rollupOptions: {
        output: {
          // Vite 8's Rolldown backend only accepts the function form of
          // manualChunks; the object form fails the build.
          // Keep GSAP plugins in their own chunks: a page that only needs the
          // core (or SplitText) should not download ScrollTrigger too.
          manualChunks: (id) => {
            if (!id.includes("node_modules/gsap")) return
            if (id.includes("gsap/ScrollTrigger")) return "gsap-scrolltrigger"
            if (id.includes("gsap/SplitText")) return "gsap-splittext"
            return "gsap"
          },
        },
      },
    },
  },
  experimental: {
    payloadExtraction: true,
    componentIslands: true,
    inlineRouteRules: true,
  },
  features: {
    inlineStyles: true,
  },
  umami: {
    id: "4819c176-2490-4516-88a2-ecbf77ff2ea2",
    host: "https://u.zxn.my.id",
    autoTrack: true,
  },
  fonts: {
    defaults: {
      weights: [400],
      styles: ["normal"],
      subsets: ["latin"],
    },
    families: [
      { name: "Antonio", provider: "google", global: true, preload: true, weights: [700], subsets: ["latin"] },
      { name: "Inter", provider: "google", global: true, preload: true, weights: [400, 600, 700], subsets: ["latin"] },
      { name: "JetBrains Mono", provider: "google", global: true, preload: false, weights: [400], subsets: ["latin"] },
    ],
    // Promoted out of `experimental` in @nuxt/fonts v1.
    processCSSVariables: true,
  },
  runtimeConfig: {
    supabaseUrl: '',
    supabaseKey: '',
    peeringDbApiKey: '',
  },
  nitro: {
    preset: "cloudflare_pages",
    prerender: {
      autoSubfolderIndex: false,
    },
    compressPublicAssets: true,
    minify: true,
    cloudflare: {
      pages: {
        routes: {
          exclude: ["/fonts/*", "/icons/*"],
        },
      },
      wrangler: {
        compatibility_flags: ["nodejs_compat"],
      },
    },
  },
  app: {
    head: {
      // htmlAttrs.lang is managed by nuxt-seo-utils from site.defaultLocale,
      // allowing per-page overrides (e.g. /resume?lang=id) without conflict.
      // viewport and charset are Nuxt defaults, and og:site_name/og:type come
      // from the site config, so repeating them here only duplicates tags.
      meta: [
        { name: "theme-color", content: "#fafafa" },
        { name: "format-detection", content: "telephone=no" },
        { name: "msapplication-TileColor", content: "#fafafa" },
      ],
      link: [
        { rel: "preconnect", href: "https://u.zxn.my.id", crossorigin: "anonymous" },
        { rel: "preconnect", href: "https://ik.imagekit.io", crossorigin: "anonymous" },
        { rel: "icon", type: "image/png", sizes: "96x96", href: "/favicon-96x96.png" },
        { rel: "icon", type: "image/x-icon", href: "/favicon.ico" },
        { rel: "apple-touch-icon", sizes: "180x180", href: "/apple-touch-icon.png" },
        { rel: "manifest", href: "/site.webmanifest" },
      ],
      // main.css hides `[data-reveal]` under `html.reveal-enabled`. Setting that
      // class before paint avoids a flash of fully visible content. It is only
      // set when JS is available and motion is not reduced, so content can
      // never be left invisible.
      //
      // SPA pages only mount their content after this head has run, so the
      // matching elements do not exist yet and the rule never applies to them.
      // This script watches for them and hides each one before its first paint,
      // which is what actually removes the flash on navigation.
      script: [
        {
          // Applies the saved (or system) color mode before first paint so the
          // page never flashes light before useColorMode takes over on mount.
          innerHTML: `(function(){try{var m=localStorage.getItem('color-mode');if(m!=='light'&&m!=='dark'&&m!=='system')m='system';var d=m==='dark'||(m==='system'&&window.matchMedia('(prefers-color-scheme: dark)').matches);document.documentElement.classList.toggle('dark',d);var t=document.querySelector('meta[name="theme-color"]');if(t)t.setAttribute('content',d?'#0c0c0d':'#fafafa')}catch(e){}})()`,
          tagPosition: "head",
          tagPriority: "critical",
        },
        {
          innerHTML: `(function(){try{if(window.matchMedia('(prefers-reduced-motion: reduce)').matches)return;document.documentElement.classList.add('reveal-enabled');var s='[data-reveal],[data-intro]';var h=function(e){if(e.hasAttribute('data-reveal-active'))return;if(e.style.getPropertyValue('opacity')!=='0')e.setAttribute('style','opacity:0 !important;visibility:hidden')};document.querySelectorAll(s).forEach(h);new MutationObserver(function(m){var seen=[];m.forEach(function(r){var tr=r.target;if(tr.nodeType===1&&tr.matches(s))seen.push(tr);r.addedNodes.forEach(function(n){if(n.nodeType!==1)return;if(n.matches(s))seen.push(n);n.querySelectorAll(s).forEach(function(e){seen.push(e)})})});if(!seen.length)return;seen.forEach(h);setTimeout(function(){seen.forEach(h)})}).observe(document.documentElement,{childList:true,subtree:true,attributes:true,attributeFilter:['data-reveal','data-intro']})}catch(e){}})()`,
          tagPosition: "head",
          tagPriority: "critical",
        },
      ],
    },
    pageTransition: { name: "page", mode: "out-in" },
  },
  site: {
    url: "https://rizkyfauzan.id",
    name: "Rizky Fauzan Hanif",
    description: "Network Engineer specializing in MikroTik, networking, and cybersecurity. MTCNA & MTCTCE certified.",
    defaultLocale: "en",
  },
  ogImage: {
    // Per-page OG images are generated at build time by scripts/generate-og-images.mjs
    // into public/og/*.png, keeping the ~2.5 MB runtime renderer out of the worker bundle.
    enabled: false,
  },
  linkChecker: {
    runOnBuild: false,
  },
  aiReady: {
    llmsFullTxt: false,
    agentSkills: false,
    contentSignal: {
      search: true,
      aiInput: true,
      aiTrain: false,
    },
    apiCatalog: false,
    llmsTxt: {
      pages: false,
      notes: [
        "Rizky Fauzan Hanif is a Network & DevOps Engineer based in Sleman, Yogyakarta, Indonesia.",
        "Specializes in MikroTik RouterOS, VyOS 10G routing, IPv6, Proxmox VE, Docker, Kubernetes, CI/CD, and network security. Certified MTCNA, MTCTCE, and Hurricane Electric IPv6 Sage.",
        "Contact: contact@rizkyfauzan.id · GitHub: https://github.com/fzzzn · LinkedIn: https://linkedin.com/in/rizky-fauzan-hanif",
      ],
      sections: [
        {
          title: "Profile & Work",
          links: [
            { title: "Home", href: "/", description: "Landing page and quick introduction to Rizky Fauzan Hanif." },
            { title: "About", href: "/about", description: "Background, current focus (Now), and engineering interests." },
            { title: "Projects", href: "/projects", description: "Production networking, virtualization, DevOps, and web projects." },
            { title: "Resume", href: "/resume", description: "Bilingual (EN/ID) curriculum vitae with experience, skills, education, and certifications." },
          ],
        },
        {
          title: "Credentials & Recognition",
          links: [
            { title: "Certificates", href: "/certificates", description: "Verified MikroTik (MTCNA, MTCTCE), Hurricane Electric IPv6 Sage, Google Cybersecurity, and cloud certifications." },
            { title: "Achievements", href: "/achievements", description: "Competition awards including MikroTik Networking Olympiad, LKS ITNSA, and LKS Cloud Computing." },
          ],
        },
        {
          title: "Connect & Utilities",
          links: [
            { title: "Contact", href: "/contact", description: "Email, LinkedIn, X, Instagram, Telegram, live Discord status, and local Yogyakarta (WIB) time." },
            { title: "Guestbook", href: "/guestbook", description: "Public guestbook with Google, GitHub, and Discord OAuth." },
            { title: "Network Info", href: "/net", description: "Live visitor IPv4/IPv6 dual-stack, ASN, TLS, Cloudflare PoP inspector, and edge RTT test." },
            { title: "Network Tools", href: "/tools", description: "DNS/PTR, RDAP/WHOIS, IP/ASN lookup, IPv4/IPv6 CIDR calculator, IPv6 normalizer, HTTP headers checker, BGP/RPKI lookup, and MAC to EUI-64 converter." },
            { title: "BGP Explorer", href: "/bgp", description: "bgp.tools-style ASN and prefix explorer with PeeringDB IXPs, upstream/downstream neighbours, RPKI ROAs, IRR consistency, and live RIPE RIS AS paths." },
            { title: "Notes", href: "https://notes.rizkyfauzan.id", description: "Technical notes and documentation." },
          ],
        },
        {
          title: "Optional",
          optional: true,
          links: [
            { title: "Credits", href: "/credits", description: "Design inspiration, open-source stack, fonts, icons, and services." },
          ],
        },
      ],
    },
  },
  sitemap: {
    zeroRuntime: true,
    urls: [
      {
        loc: "/resume",
        alternatives: [
          { hreflang: "en", href: "https://rizkyfauzan.id/resume?lang=en" },
          { hreflang: "id", href: "https://rizkyfauzan.id/resume?lang=id" },
          { hreflang: "x-default", href: "https://rizkyfauzan.id/resume" },
        ],
      },
      {
        loc: "/resume?lang=en",
        alternatives: [
          { hreflang: "en", href: "https://rizkyfauzan.id/resume?lang=en" },
          { hreflang: "id", href: "https://rizkyfauzan.id/resume?lang=id" },
          { hreflang: "x-default", href: "https://rizkyfauzan.id/resume" },
        ],
      },
      {
        loc: "/resume?lang=id",
        alternatives: [
          { hreflang: "en", href: "https://rizkyfauzan.id/resume?lang=en" },
          { hreflang: "id", href: "https://rizkyfauzan.id/resume?lang=id" },
          { hreflang: "x-default", href: "https://rizkyfauzan.id/resume" },
        ],
      },
    ],
  },
  robots: {
    allow: "/",
    disallow: ["/api/auth/", "/api/dns", "/api/whois", "/api/ip-info", "/api/network", "/api/headers", "/api/bgp", "/api/haste"],
    // /api/guestbook is public; auth and utility endpoints are excluded from crawling.
    // The page-level robots meta is `seo.meta.robots` below, which
    // nuxt-seo-utils turns into a per-page tag. @nuxtjs/robots also owns the
    // robots tag, and a copy in app.head makes the two fight over it.
    sitemap: "https://rizkyfauzan.id/sitemap.xml",
  },
  seo: {
    // Keep ?lang= on canonical/og:url/WebPage.url so /resume?lang=id is
    // self-canonical and matches its hreflang entry.
    canonicalQueryWhitelist: ["page", "sort", "filter", "search", "q", "category", "tag", "lang"],
    // Validate app.head against the SEO modules, but not for the robots tag.
    // nuxt-seo-utils cannot tell `seo.meta.robots` here from a robots meta in
    // app.head, and flags this one as a conflict it does not actually have.
    validateAppHead: false,
    meta: {
      title: "Rizky Fauzan Hanif - Network Engineer",
      description: "Network Engineer specializing in MikroTik, networking, and cybersecurity. MTCNA & MTCTCE certified professional based in Yogyakarta, Indonesia.",
      twitterCard: "summary_large_image",
      twitterSite: "@rizkyfauzanid",
      twitterCreator: "@rizkyfauzanid",
      author: "Rizky Fauzan Hanif",
      applicationName: "Rizky Fauzan Hanif",
      ogSiteName: "Rizky Fauzan Hanif",
      ogLocale: "en_US",
      ogType: "website",
      ogTitle: "Rizky Fauzan Hanif - Network Engineer",
      ogDescription: "Network Engineer specializing in MikroTik, networking, and cybersecurity. MTCNA & MTCTCE certified professional based in Yogyakarta, Indonesia.",
      // Absolute URL + dimensions so unhead does not warn about a missing
      // og:image size and social platforms can size the preview without fetching.
      ogImage: { url: "https://rizkyfauzan.id/og/index.png", width: 1200, height: 630, type: "image/png", alt: "Rizky Fauzan Hanif - Network Engineer" },
      twitterImage: { url: "https://rizkyfauzan.id/og/index.png", width: 1200, height: 630, alt: "Rizky Fauzan Hanif - Network Engineer" },
    },
  },
  schemaOrg: {
    identity: definePerson({
      name: "Rizky Fauzan Hanif",
      // nuxt-schema-org intersects Person's `string` with Thing's `Arrayable<string>`.
      alternateName: ["Fauzan", "fzzzn", "rizkyfauzan"] as unknown as string,
      givenName: "Rizky",
      familyName: "Hanif",
      additionalName: "Fauzan",
      description: "Network & DevOps Engineer specializing in MikroTik RouterOS, VyOS, IPv6, virtualization, and cybersecurity. MTCNA, MTCTCE, and IPv6 Sage certified.",
      jobTitle: "Network & DevOps Engineer",
      email: "contact@rizkyfauzan.id",
      url: "https://rizkyfauzan.id",
      image: "https://rizkyfauzan.id/avatar-with-bg.webp",
      address: {
        "@type": "PostalAddress",
        addressLocality: "Sleman",
        addressRegion: "Special Region of Yogyakarta",
        addressCountry: "ID",
      },
      affiliation: {
        "@type": "EducationalOrganization",
        name: "SMK Negeri 2 Depok Sleman",
      },
      worksFor: [
        { "@type": "Organization", name: "Raznar Hosting" },
        { "@type": "Organization", name: "PT Solusi Karya Technology Indonesia (SKTECH)" },
      ],
      hasCredential: [
        {
          "@type": "EducationalOccupationalCredential",
          name: "MikroTik Certified Network Associate (MTCNA)",
          credentialCategory: "certification",
          identifier: "2410NA5509",
          recognizedBy: { "@type": "Organization", name: "MikroTik" },
        },
        {
          "@type": "EducationalOccupationalCredential",
          name: "MikroTik Certified Traffic Control Engineer (MTCTCE)",
          credentialCategory: "certification",
          identifier: "2410TCE5618",
          recognizedBy: { "@type": "Organization", name: "MikroTik" },
        },
        {
          "@type": "EducationalOccupationalCredential",
          name: "Hurricane Electric IPv6 Sage",
          credentialCategory: "certification",
          recognizedBy: { "@type": "Organization", name: "Hurricane Electric" },
        },
        {
          "@type": "EducationalOccupationalCredential",
          name: "Google Cybersecurity Professional Certificate V2",
          credentialCategory: "certification",
          recognizedBy: { "@type": "Organization", name: "Google" },
        },
      ],
      knowsLanguage: ["en", "id"],
      award: [
        "1st Place MikroTik Networking Olympiad 2024",
        "3rd Place LKS ITNSA DIY Province 2025",
        "2nd Place LKS Cloud Computing DIY Province 2026",
      ],
      sameAs: [
        "https://x.com/rizkyfauzanid",
        "https://github.com/fzzzn",
        "https://linkedin.com/in/rizky-fauzan-hanif",
        "https://instagram.com/rizkyfauzan.id",
        "https://t.me/rizkyfauzanid",
      ],
      knowsAbout: [
        "MikroTik RouterOS",
        "VyOS",
        "BGP",
        "Network Engineering",
        "Cybersecurity",
        "IPv6",
        "Proxmox VE",
        "Docker",
        "Kubernetes",
        "CI/CD",
        "Prometheus",
        "Grafana",
        "Cloud Computing",
        "Linux Administration",
      ],
    }),
  },
  modules: [
    "@nuxt/fonts",
    "@nuxt/icon",
    "@nuxtjs/seo",
    "@nuxtjs/critters",
    "nuxt-umami",
    "@nuxt/eslint",
  ],
  icon: {
    mode: "css",
    cssLayer: "icons",
  },
  hooks: {
    // Work around @nuxt/vite-builder 4.7.0 still passing Vite 7's deprecated
    // `css.devSourcemap` option to Vite 8.4+.
    "vite:extendConfig"(config) {
      if (config.css && "devSourcemap" in config.css) {
        const enabled = config.css.devSourcemap;
        delete config.css.devSourcemap;
        Object.assign(config, {
          dev: {
            ...config.dev,
            sourcemap: {
              ...(typeof config.dev?.sourcemap === "object" ? config.dev.sourcemap : {}),
              css: enabled,
            },
          },
        });
      }
    },
  },
});
