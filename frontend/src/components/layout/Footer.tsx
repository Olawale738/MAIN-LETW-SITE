'use client'

import { useEffect, useState } from 'react'
import { usePathname } from 'next/navigation'
import Link from 'next/link'
import { Facebook, Twitter, Instagram, Youtube, ExternalLink, ChevronDown, type LucideIcon } from 'lucide-react'
import { ministryContentApi } from '@/lib/api'
import css from './Footer.module.css'

type LinkItem = { name: string; href: string }
type SvcTime  = { day: string; time: string }
type FooterCfg = {
  brand_blurb: string;
  socials: LinkItem[]; connect_primary: LinkItem[]; connect_more: LinkItem[]; ministries: LinkItem[];
  address: string; phone: string; email: string; service_times: SvcTime[]; copyright: string;
}

const DEFAULT_FOOTER: FooterCfg = {
  brand_blurb: 'A bible believing church where the word of God is taught with simplicity and clarity. Experience the divine presence.',
  socials: [
    { name: 'Facebook',  href: 'https://facebook.com/LightEncounterTabernacle' },
    { name: 'Twitter',   href: 'https://twitter.com/LightEncounterTabernacle' },
    { name: 'Instagram', href: 'https://instagram.com/LightEncounterTabernacle' },
    { name: 'YouTube',   href: 'https://www.youtube.com/@LightEncounterTabernacle' },
  ],
  connect_primary: [
    { name: "Pastor's Blog", href: '/blog' },
    { name: 'Church Apps', href: '/apps' },
    { name: 'Give', href: '/giving' },
    { name: 'Volunteer', href: '/volunteer' },
    { name: 'Contact', href: '/contact' },
  ],
  connect_more: [
    { name: 'New here? Start here', href: '/onboarding' },
    { name: 'Free Resources & Downloads', href: '/download' },
    { name: 'Small Groups', href: '/groups' },
    { name: 'Member Directory', href: '/family' },
    { name: 'Grow — Verses & Habits', href: '/grow' },
    { name: 'Virtual Church Tour', href: '/tour' },
    { name: 'Voice & Smart Speakers', href: '/voice' },
    { name: 'Sermon Podcast (RSS)', href: '/sermons/podcast.xml' },
    { name: 'Sanctuary & Hall Booking', href: '/sanctuary' },
    { name: 'Marriage Prep Course', href: '/marriage-prep' },
    { name: 'Fasting Calendar', href: '/fasting' },
  ],
  ministries: [
    { name: 'Alter Sound', href: '/services/alter-sound' },
    { name: 'Counselling', href: '/services/counselling' },
    { name: 'Bible Study', href: '/bible-study' },
    { name: 'Prayer', href: '/prayer' },
    { name: 'Weddings · Baptism · Dedication', href: '/life-events' },
  ],
  address: 'Abuja, FCT, Nigeria',
  phone: '+234 123 456 7890',
  email: 'info@letw.org',
  service_times: [
    { day: 'Sunday',  time: '9:00 AM' },
    { day: 'Tuesday', time: '6:00 PM' },
    { day: 'Friday',  time: '8:00 PM' },
  ],
  copyright: '© {year} Light Encounter Tabernacle Worldwide. All rights reserved.',
}

const SOCIAL_ICON: Record<string, LucideIcon> = { Facebook, Twitter, Instagram, YouTube: Youtube }

const LISTEN: LinkItem[] = [
  { name: 'Devotion App', href: 'https://devotion.letw.org' },
  { name: 'Listen Live', href: 'https://radio.letw.org/listen' },
  { name: 'Stream', href: 'https://radio.letw.org/stream' },
]

const Links = ({ of }: { of: LinkItem[] }) => of.map(({ name, href }) => (
  <li key={name}>
    <Link href={href} {...(href.startsWith('http') && { target: '_blank', rel: 'noopener noreferrer' })}>{name}</Link>
  </li>
))

export default function Footer() {
  const pathname = usePathname()
  const [moreOpen, setMoreOpen] = useState(false)
  const [cfg, setCfg] = useState<FooterCfg>(DEFAULT_FOOTER)

  useEffect(() => {
    ministryContentApi.get('footer')
      .then(r => {
        const c = (r.content || {}) as Partial<FooterCfg>
        setCfg({ ...DEFAULT_FOOTER, ...c })
      })
      .catch(() => { /* keep defaults */ })
  }, [])

  if (pathname?.startsWith('/admin')) return null

  return (
    <footer className={css.footer}>
      <div className={css.inner}>
        <div className={css.top}>
          <div className={css.brand}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/church-mark.png" alt="" width={288} height={245} loading="lazy" />
            <div>
              <Link href="/" className={css.name}>Light Encounter Tabernacle Worldwide</Link>
              {cfg.brand_blurb && <p className={css.blurb}>{cfg.brand_blurb}</p>}
            </div>
          </div>
          <div className={css.act}>
            <div className={css.socials}>
              {cfg.socials.map(({ name, href }) => {
                const Icon = SOCIAL_ICON[name] || ExternalLink
                return <a key={name} href={href} target="_blank" rel="noopener noreferrer" aria-label={name}><Icon aria-hidden /></a>
              })}
            </div>
            <Link href="/join" className={css.join}>Join Our Family</Link>
          </div>
        </div>

        <div className={css.lists}>
          <div>
            <h2>Connect</h2>
            <ul>
              <Links of={cfg.connect_primary} />
              {cfg.connect_more.length > 0 && (
                <li>
                  <button type="button" aria-expanded={moreOpen} aria-controls="footer-more" onClick={() => setMoreOpen(o => !o)}>
                    More ways to engage <ChevronDown aria-hidden />
                  </button>
                </li>
              )}
            </ul>
          </div>
          <div>
            <h2>Ministries</h2>
            <ul><Links of={cfg.ministries} /></ul>
          </div>
          <ul id="footer-more" className={css.more} hidden={!moreOpen}><Links of={cfg.connect_more} /></ul>
          <div>
            <h2>Radio &amp; Devotion</h2>
            <ul><Links of={LISTEN} /></ul>
          </div>
          <div>
            <h2>Service Times</h2>
            <ul className={css.times}>
              {cfg.service_times.map((s, i) => <li key={i}><span>{s.day}</span> <span>{s.time}</span></li>)}
            </ul>
          </div>
          <div className={css.contact}>
            <h2>Contact Us</h2>
            <ul>
              {cfg.address && <li><span>{cfg.address}</span></li>}
              {cfg.phone && <li><a href={`tel:${cfg.phone.replace(/[^+\d]/g, '')}`}>{cfg.phone}</a></li>}
              {cfg.email && <li><a href={`mailto:${cfg.email}`}>{cfg.email}</a></li>}
            </ul>
          </div>
        </div>

        <div className={css.last}>
          <p>{cfg.copyright.replace('{year}', String(new Date().getFullYear()))}</p>
          <div>
            <Link href="/privacy">Privacy Policy</Link>
            <Link href="/terms">Terms of Service</Link>
          </div>
        </div>
      </div>
    </footer>
  )
}
