'use client'

import { useState, useEffect } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import PremiumButton from '@/components/ui/PremiumButton'
import SearchButton from '@/components/SearchButton'
import { useT } from '@/lib/i18n'
import { Menu, X, ChevronDown, GraduationCap, ArrowRight } from 'lucide-react'
import { cn } from '@/lib/utils'
import { motion, AnimatePresence } from 'framer-motion'
import { ministryContentApi } from '@/lib/api'

type NavLink = { name: string; href: string }

const DEFAULT_NAV: NavLink[] = [
  { name: 'Home', href: '/' },
  { name: 'About', href: '/about' },
  { name: 'Services', href: '/services' },
  { name: 'Events', href: '/events' },
  { name: 'Sermons', href: '/sermons' },
  { name: 'Impact', href: '/impact' },
  { name: 'Give', href: '/giving' },
]

const DEFAULT_MINISTRIES: NavLink[] = [
  { name: 'Youth Ministry',     href: '/youth' },
  { name: "Children's Ministry", href: '/children' },
  { name: "Men's Ministry",      href: '/men' },
  { name: "Women's Ministry",    href: '/women' },
]

const DEFAULT_EDUCATION: NavLink[] = [
  { name: 'Overview', href: '/education' },
  { name: 'Primary School', href: '/education/primary-school' },
  { name: 'Secondary School', href: '/education/secondary-school' },
  { name: 'University', href: '/education/university' },
  { name: 'Theology School', href: '/education/theology-school' },
  { name: 'Apply — Theology School', href: '/theology-school/apply' },
  { name: 'Student Portal', href: '/portal' },
]

// Connect entries (Small Groups / Family / Grow / Tour / Voice / Downloads)
// now live in the homepage <ConnectAndGrow /> section, the footer Connect
// column, and the /apps hub instead of crowding the top navbar.

export default function Navbar() {
  const pathname = usePathname()
  const [isOpen, setIsOpen] = useState(false)
  const [isEducationHovered, setIsEducationHovered] = useState(false)
  const [isMinistriesHovered, setIsMinistriesHovered] = useState(false)
  const [scrolled, setScrolled] = useState(false)
  const { t } = useT()
  // Map default href → existing dictionary key. CMS-saved nav links get
  // their stored name (admin-controlled translations layered via i18n
  // overrides). Anything not in this map falls through to the raw name.
  const navKey = (href: string): string => {
    switch (href) {
      case '/':         return 'nav.home'
      case '/about':    return 'nav.about'
      case '/sermons':  return 'nav.sermons'
      case '/events':   return 'nav.events'
      case '/prayer':   return 'nav.prayer'
      case '/blog':     return 'nav.blog'
      case '/live':     return 'nav.live'
      case '/giving':
      case '/give':     return 'nav.give'
      case '/impact':   return 'nav.outcomes'
      default:          return ''
    }
  }
  const navName = (link: NavLink): string => {
    const k = navKey(link.href)
    return k ? t(k, link.name) : link.name
  }
  const [isLoggedIn, setIsLoggedIn] = useState(false)

  // Admin-managed nav config. Falls through to defaults if nothing saved.
  const [navLinks, setNavLinks]               = useState<NavLink[]>(DEFAULT_NAV)
  const [ministriesLinks, setMinistriesLinks] = useState<NavLink[]>(DEFAULT_MINISTRIES)
  const [educationLinks, setEducationLinks]   = useState<NavLink[]>(DEFAULT_EDUCATION)
  const [ctaLabel, setCtaLabel] = useState('Join Us')
  const [ctaHref, setCtaHref]   = useState('/join')
  // Admin can now define arbitrary dropdowns from /admin/site-content →
  // Navbar → Custom dropdowns. Each entry: { label, items: NavLink[] }.
  const [customDropdowns, setCustomDropdowns] = useState<{ label: string; items: NavLink[] }[]>([])
  const [hoveredDropdown, setHoveredDropdown] = useState<number | null>(null)

  useEffect(() => {
    const handleScroll = () => setScrolled(window.scrollY > 20)
    window.addEventListener('scroll', handleScroll)
    handleScroll() // the page may open already scrolled down

    const loggedIn = localStorage.getItem('isLoggedIn') === 'true'
    setIsLoggedIn(loggedIn)

    ministryContentApi.get('navbar')
      .then(r => {
        const c = (r.content || {}) as {
          main?: NavLink[]; ministries?: NavLink[]; education?: NavLink[]
          cta_label?: string; cta_href?: string
          dropdowns?: { label?: string; items?: NavLink[] }[]
        }
        if (Array.isArray(c.main)       && c.main.length)       setNavLinks(c.main)
        if (Array.isArray(c.ministries) && c.ministries.length) setMinistriesLinks(c.ministries)
        if (Array.isArray(c.education)  && c.education.length)  {
          // Saved nav content replaces the defaults, so a school that saved its
          // menu before admissions existed would lose the entry points. Append
          // any essential theology links the saved menu doesn't already carry —
          // an admin's own entry for the same href always wins.
          const saved = c.education
          // The portal has been linked by two hrefs over time and /portal now
          // redirects to the other, so treat them as the same destination —
          // otherwise a menu saved earlier gains a second, duplicate entry.
          const SAME_AS: Record<string, string[]> = {
            '/portal': ['/portal', '/education/theology-school/portal', '/theology-school/student'],
            '/theology-school/apply': ['/theology-school/apply'],
          }
          const essential = DEFAULT_EDUCATION.filter(d => {
            const aliases = SAME_AS[d.href]
            return aliases && !saved.some(x => aliases.includes(x.href))
          })
          setEducationLinks([...saved, ...essential])
        }
        if (c.cta_label) setCtaLabel(c.cta_label)
        if (c.cta_href)  setCtaHref(c.cta_href)
        // Only accept custom dropdowns that have BOTH a label and at least
        // one non-empty item — silently drop half-empty rows so a stray
        // save can never leave a bare chevron in the navbar.
        if (Array.isArray(c.dropdowns)) {
          const cleaned = c.dropdowns
            .map(dd => ({
              label: (dd?.label || '').trim(),
              items: Array.isArray(dd?.items) ? dd.items.filter(i => i && i.name && i.href) : [],
            }))
            .filter(dd => dd.label && dd.items.length > 0)
          setCustomDropdowns(cleaned)
        }
      })
      .catch(() => { /* keep defaults */ })

    return () => window.removeEventListener('scroll', handleScroll)
  }, [])

  // Hide Navbar on Admin pages
  if (pathname?.startsWith('/admin')) return null

  // Animation Variants
  const menuVariants = {
    closed: {
      opacity: 0,
      y: "-100%",
      transition: { duration: 0.5, ease: [0.76, 0, 0.24, 1] as const }
    },
    open: {
      opacity: 1,
      y: "0%",
      transition: { duration: 0.5, ease: [0.76, 0, 0.24, 1] as const }
    }
  }

  const linkVariants = {
    closed: { y: 20, opacity: 0 },
    open: (i: number) => ({
      y: 0,
      opacity: 1,
      transition: { delay: 0.1 + i * 0.1, duration: 0.4, ease: "easeOut" as const }
    })
  }

  const dropdownVariants = {
    closed: { opacity: 0, y: 10, scale: 0.95, display: "none" },
    open: {
      opacity: 1,
      y: 0,
      scale: 1,
      display: "block",
      transition: { type: "spring" as const, stiffness: 400, damping: 25 }
    }
  }

  return (
    <>
      <div
        className={cn(
          "fixed top-0 inset-x-0 z-50 flex justify-center transition-all duration-300 pointer-events-none px-4",
          scrolled ? "pt-2" : "pt-6"
        )}
      >
        <motion.div
          layout
          className={cn(
            "w-full max-w-6xl rounded-full bg-white border border-gray-200/80 shadow-[0_2px_12px_rgba(0,0,0,0.07)] pointer-events-auto px-6 py-3 flex items-center justify-between transition-all duration-300",
            scrolled ? "shadow-[0_6px_24px_rgba(20,1,82,0.16)] py-1.5 md:py-2" : ""
          )}
        >
          {/* LOGO */}
          <Link href="/" className="flex-shrink-0 flex items-center gap-1 group z-50 relative">
            <motion.div whileHover={{ rotate: 10 }} className="w-12 h-12 md:w-10 md:h-10 flex items-center justify-center">
              <img src="/header-logo.webp" alt="LETWlogo" data-branding="logo" className="w-full h-full object-cover" />
            </motion.div>
            <span className="font-black text-sm md:text-xs tracking-tight text-[#140152] leading-tight">
              LETW
            </span>
          </Link>

          {/* DESKTOP NAV */}
          <nav className="hidden xl:flex items-center gap-1">
            {navLinks.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className={cn(
                  "relative px-2.5 py-2 text-sm font-medium whitespace-nowrap rounded-full transition-all duration-300 hover:text-[#140152]",
                  pathname === link.href ? "text-[#140152] bg-[#140152]/5" : "text-gray-600 hover:bg-gray-100/50"
                )}
              >
                {navName(link)}
                {pathname === link.href && (
                  <motion.div
                    layoutId="activeTab"
                    className="absolute inset-0 bg-[#f5bb00]/10 rounded-full -z-10"
                    transition={{ type: "spring", bounce: 0.2, duration: 0.6 }}
                  />
                )}
              </Link>
            ))}

            {/* MINISTRIES DROPDOWN */}
            <div
              className="relative px-1"
              onMouseEnter={() => setIsMinistriesHovered(true)}
              onMouseLeave={() => setIsMinistriesHovered(false)}
            >
              <button className={cn(
                "flex items-center gap-1 px-2.5 py-2 text-sm font-medium whitespace-nowrap rounded-full transition-colors outline-none",
                isMinistriesHovered || ['/youth','/children','/men','/women'].some(p => pathname?.startsWith(p))
                  ? "text-[#140152] bg-[#140152]/5" : "text-gray-600 hover:bg-gray-100/50"
              )}>
                Ministries <ChevronDown className={cn("w-4 h-4 transition-transform duration-300", isMinistriesHovered && "rotate-180")} />
              </button>

              <AnimatePresence>
                {isMinistriesHovered && (
                  <motion.div
                    initial="closed"
                    animate="open"
                    exit="closed"
                    variants={dropdownVariants}
                    className="absolute top-full right-0 mt-2 w-60 bg-white rounded-2xl shadow-xl ring-1 ring-black/5 overflow-hidden p-2"
                    style={{ transformOrigin: "top right" }}
                  >
                    {ministriesLinks.map((item) => (
                      <Link
                        key={item.name}
                        href={item.href}
                        className="flex items-center gap-3 px-4 py-3 text-sm text-gray-600 hover:text-[#140152] hover:bg-gray-50 rounded-xl transition-colors group"
                      >
                        <div className="w-1 h-1 rounded-full bg-gray-300 group-hover:bg-[#f5bb00] transition-colors" />
                        {item.name}
                      </Link>
                    ))}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* EDUCATION DROPDOWN */}
            <div
              className="relative px-1"
              onMouseEnter={() => setIsEducationHovered(true)}
              onMouseLeave={() => setIsEducationHovered(false)}
            >
              <button className={cn(
                "flex items-center gap-1 px-2.5 py-2 text-sm font-medium whitespace-nowrap rounded-full transition-colors outline-none",
                isEducationHovered || pathname?.startsWith('/education') ? "text-[#140152] bg-[#140152]/5" : "text-gray-600 hover:bg-gray-100/50"
              )}>
                Education <ChevronDown className={cn("w-4 h-4 transition-transform duration-300", isEducationHovered && "rotate-180")} />
              </button>

              <AnimatePresence>
                {isEducationHovered && (
                  <motion.div
                    initial="closed"
                    animate="open"
                    exit="closed"
                    variants={dropdownVariants}
                    className="absolute top-full right-0 mt-2 w-56 bg-white rounded-2xl shadow-xl ring-1 ring-black/5 overflow-hidden p-2"
                    style={{ transformOrigin: "top right" }}
                  >
                    {educationLinks.map((item) => (
                      <Link
                        key={item.name}
                        href={item.href}
                        className="flex items-center gap-3 px-4 py-3 text-sm text-gray-600 hover:text-[#140152] hover:bg-gray-50 rounded-xl transition-colors group"
                      >
                        <div className="w-1 h-1 rounded-full bg-gray-300 group-hover:bg-[#f5bb00] transition-colors" />
                        {item.name}
                      </Link>
                    ))}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* CUSTOM ADMIN-DEFINED DROPDOWNS — rendered after the built-in
                  Ministries + Education dropdowns. Any number, any labels. */}
            {customDropdowns.map((dd, di) => {
              const isOpen = hoveredDropdown === di
              const anyChildActive = dd.items.some(i => i.href && pathname === i.href)
              return (
                <div
                  key={`custom-${di}`}
                  className="relative px-1"
                  onMouseEnter={() => setHoveredDropdown(di)}
                  onMouseLeave={() => setHoveredDropdown(null)}
                >
                  <button className={cn(
                    "flex items-center gap-1 px-2.5 py-2 text-sm font-medium whitespace-nowrap rounded-full transition-colors outline-none",
                    isOpen || anyChildActive ? "text-[#140152] bg-[#140152]/5" : "text-gray-600 hover:bg-gray-100/50"
                  )}>
                    {dd.label} <ChevronDown className={cn("w-4 h-4 transition-transform duration-300", isOpen && "rotate-180")} />
                  </button>
                  <AnimatePresence>
                    {isOpen && (
                      <motion.div
                        initial="closed"
                        animate="open"
                        exit="closed"
                        variants={dropdownVariants}
                        className="absolute top-full right-0 mt-2 w-60 bg-white rounded-2xl shadow-xl ring-1 ring-black/5 overflow-hidden p-2"
                        style={{ transformOrigin: "top right" }}
                      >
                        {dd.items.map((item, ii) => (
                          <Link
                            key={`${di}-${ii}`}
                            href={item.href}
                            className="flex items-center gap-3 px-4 py-3 text-sm text-gray-600 hover:text-[#140152] hover:bg-gray-50 rounded-xl transition-colors group"
                          >
                            <div className="w-1 h-1 rounded-full bg-gray-300 group-hover:bg-[#f5bb00] transition-colors" />
                            {item.name}
                          </Link>
                        ))}
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              )
            })}
          </nav>

          {/* ACTIONS & MOBILE TOGGLE */}
          <div className="flex items-center gap-2 lg:gap-3">
            <SearchButton />
            <div className="hidden xl:block">
              {isLoggedIn ? (
                <PremiumButton href="/dashboard" className="text-sm">
                  My Dashboard
                </PremiumButton>
              ) : (
                <PremiumButton href={ctaHref} className="text-sm">{ctaLabel}</PremiumButton>
              )}
            </div>

            <button
              onClick={() => setIsOpen(!isOpen)}
              className="xl:hidden relative z-50 p-1 text-[#140152] hover:opacity-80 transition-opacity"
              aria-label="Toggle Menu"
            >
              {isOpen ? (
                <X className="w-8 h-8" strokeWidth={2.5} />
              ) : (
                <svg width="32" height="32" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                  <path d="M4 7H20" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
                  <path d="M4 12H20" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
                  <path d="M4 17H20" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
                </svg>
              )}
            </button>
          </div>
        </motion.div>
      </div>

      {/* MOBILE MENU FULLSCREEN OVERLAY */}
      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial="closed"
            animate="open"
            exit="closed"
            variants={menuVariants}
            className="fixed top-0 left-0 w-full h-[100dvh] z-40 bg-white xl:hidden flex flex-col pt-32 px-6 pb-8 overflow-y-auto overscroll-contain no-scrollbar border-r border-gray-100"
          >
            <div className="flex flex-col gap-6">
              {navLinks.map((link, i) => (
                <motion.div key={link.href} custom={i} variants={linkVariants}>
                  <Link
                    href={link.href}
                    onClick={() => setIsOpen(false)}
                    className={cn(
                      "block text-3xl font-bold tracking-tight py-2 border-b border-gray-100",
                      pathname === link.href ? "text-[#140152]" : "text-gray-400"
                    )}
                  >
                    {navName(link)}
                  </Link>
                </motion.div>
              ))}

              {/* Mobile Ministries Section */}
              <motion.div custom={navLinks.length} variants={linkVariants} className="pt-4">
                <p className="text-sm font-bold text-gold-ink uppercase tracking-widest mb-4">Ministries</p>
                <div className="grid grid-cols-1 gap-3 pl-4 border-l-2 border-gray-100">
                  {ministriesLinks.map((item) => (
                    <Link
                      key={item.name}
                      href={item.href}
                      onClick={() => setIsOpen(false)}
                      className="text-lg font-medium text-gray-600 hover:text-[#140152]"
                    >
                      {item.name}
                    </Link>
                  ))}
                </div>
              </motion.div>

              {/* Mobile Education Section */}
              <motion.div custom={navLinks.length + 1} variants={linkVariants} className="pt-4">
                <p className="text-sm font-bold text-gold-ink uppercase tracking-widest mb-4">Education</p>
                <div className="grid grid-cols-1 gap-3 pl-4 border-l-2 border-gray-100">
                  {educationLinks.map((item) => (
                    <Link
                      key={item.name}
                      href={item.href}
                      onClick={() => setIsOpen(false)}
                      className="text-lg font-medium text-gray-600 hover:text-[#140152]"
                    >
                      {item.name}
                    </Link>
                  ))}
                </div>
              </motion.div>

              {/* Mobile — Custom admin-defined dropdowns as extra sections */}
              {customDropdowns.map((dd, di) => (
                <motion.div
                  key={`m-custom-${di}`}
                  custom={navLinks.length + 2 + di}
                  variants={linkVariants}
                  className="pt-4"
                >
                  <p className="text-sm font-bold text-gold-ink uppercase tracking-widest mb-4">{dd.label}</p>
                  <div className="grid grid-cols-1 gap-3 pl-4 border-l-2 border-gray-100">
                    {dd.items.map((item, ii) => (
                      <Link
                        key={`${di}-${ii}`}
                        href={item.href}
                        onClick={() => setIsOpen(false)}
                        className="text-lg font-medium text-gray-600 hover:text-[#140152]"
                      >
                        {item.name}
                      </Link>
                    ))}
                  </div>
                </motion.div>
              ))}

              <motion.div custom={navLinks.length + 2 + customDropdowns.length} variants={linkVariants} className="mt-auto">
                {isLoggedIn ? (
                  <PremiumButton href="/dashboard" className="text-center justify-center text-lg mb-4">
                    My Dashboard
                  </PremiumButton>
                ) : (
                  <>
                    <PremiumButton href={ctaHref} className="text-center justify-center text-lg">
                      {ctaLabel}
                    </PremiumButton>
                    <div className="mt-4 text-center">
                      <p className="text-gray-500 text-sm">
                        Already a member? <Link href="/auth/login" className="text-[#140152] hover:underline font-semibold">Click here to login</Link>
                      </p>
                    </div>
                  </>
                )}
              </motion.div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  )
}