'use client'

import { useEffect, useState } from 'react'
import { X } from 'lucide-react'
import { cookiesSeen } from '@/components/CookieConsent'
import { notice, noticeButton, noticeClose } from '@/components/layout/noticeStyle'

interface InstallEvent extends Event {
    prompt: () => Promise<void>
    userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

const CLOSED = 'letw-install-dismissed-v1'
const QUIET_DAYS = 30
const WAIT = 15_000

const closedLately = () => {
    try { return Date.now() - Number(localStorage.getItem(CLOSED)) < QUIET_DAYS * 24 * 3600 * 1000 } catch { return true }
}

/** Offers to put the site on the phone like an app. Never on a first visit, and
 *  not again for a month once it is closed. Safari on iPhones cannot offer it
 *  itself, so there it says how. */
export default function InstallPrompt() {
    const [offer, setOffer] = useState<InstallEvent | 'iphone' | null>(null)

    useEffect(() => {
        const first = !cookiesSeen()
        const iphone = navigator as Navigator & { standalone?: boolean }
        const installed = window.matchMedia('(display-mode: standalone)').matches || iphone.standalone
        let wait: ReturnType<typeof setTimeout>
        const later = (o: InstallEvent | 'iphone') => { wait = setTimeout(() => setOffer(o), WAIT) }
        const onOffer = (e: Event) => {
            e.preventDefault()
            if (!first && !installed && !closedLately()) later(e as InstallEvent)
        }
        window.addEventListener('beforeinstallprompt', onOffer)
        const safari = /iPad|iPhone|iPod/.test(navigator.userAgent) && !/CriOS|FxiOS/.test(navigator.userAgent)
        if (safari && !first && !installed && !closedLately()) later('iphone')
        return () => {
            clearTimeout(wait)
            window.removeEventListener('beforeinstallprompt', onOffer)
        }
    }, [])

    if (!offer) return null

    const close = () => {
        setOffer(null)
        try { localStorage.setItem(CLOSED, String(Date.now())) } catch { /* noop */ }
    }
    const install = async () => {
        if (offer === 'iphone') return
        try { await offer.prompt(); await offer.userChoice } catch { /* they can use the browser's own menu */ }
        close()
    }

    return (
        <section aria-label="Put LETW on your phone" className={`${notice} flex items-center gap-3`}>
            <p className="flex-1 text-[0.9375rem] leading-snug">
                <strong className="block">Put LETW on your {offer === 'iphone' ? 'phone' : 'home screen'}</strong>
                {offer === 'iphone' ? 'Tap Share, then Add to Home Screen.' : 'It opens like an app.'}
            </p>
            {offer !== 'iphone' && <button type="button" onClick={install} className={noticeButton}>Add it</button>}
            <button type="button" onClick={close} aria-label="Close" className={noticeClose}><X className="h-5 w-5" /></button>
        </section>
    )
}
