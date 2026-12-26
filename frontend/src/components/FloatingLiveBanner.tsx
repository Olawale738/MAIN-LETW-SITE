'use client'
import { useEffect, useState } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { X } from 'lucide-react'
import { notice, noticeButton, noticeClose } from '@/components/layout/noticeStyle'
import { onlineCampusApi } from '@/lib/api'

const CLOSED = 'live-banner-dismissed'
const closedBefore = () => { try { return sessionStorage.getItem(CLOSED) === '1' } catch { return false } }

/** "We are live now", on every page while a service is on. Closing it lasts for
 *  the visit. Not on /live itself, nor in Admin or on the sign-in pages. */
export default function FloatingLiveBanner() {
    const path = usePathname() || ''
    const away = path.startsWith('/admin') || path === '/live' || path.startsWith('/auth')
    const [show, setShow] = useState(false)
    const [title, setTitle] = useState('')
    const [dismissed, setDismissed] = useState(false)

    useEffect(() => {
        if (away || dismissed || closedBefore()) return
        const load = async () => {
            try {
                const c = await onlineCampusApi.current()
                if (c.status === 'live') { setShow(true); setTitle(c.title || 'Service is live now') }
                else setShow(false)
            } catch { setShow(false) }
        }
        load()
        const id = setInterval(load, 30000)
        return () => clearInterval(id)
    }, [away, dismissed])

    if (!show || dismissed || away) return null

    const dismiss = () => {
        setDismissed(true)
        try { sessionStorage.setItem(CLOSED, '1') } catch { /* noop */ }
    }

    return (
        <section aria-label="Live now" className={`${notice} flex items-center gap-3`}>
            <p className="min-w-0 flex-1 text-[0.9375rem] leading-snug">
                <strong className="flex items-center gap-2"><span aria-hidden="true" className="h-2.5 w-2.5 rounded-full bg-red-600 motion-safe:animate-pulse" />We are live now</strong>
                <span className="line-clamp-2">{title}</span>
            </p>
            <Link href="/live" className={noticeButton}>Watch</Link>
            <button type="button" onClick={dismiss} aria-label="Close" className={noticeClose}><X className="h-5 w-5" /></button>
        </section>
    )
}
