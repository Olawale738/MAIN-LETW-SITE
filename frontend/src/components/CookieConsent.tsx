'use client'

import { useSyncExternalStore } from 'react'
import Link from 'next/link'
import { notice, noticeButton } from '@/components/layout/noticeStyle'
import { useChangingWords } from '@/components/words/SiteWords'

const KEY = 'letw-cookie-consent-v1'
const SEEN = 'letw-cookie-consent'

const listen = (tell: () => void) => {
    window.addEventListener(SEEN, tell)
    return () => window.removeEventListener(SEEN, tell)
}
/** Also true in a private window that keeps nothing: it would come back on every page. */
export const cookiesSeen = () => { try { return !!localStorage.getItem(KEY) } catch { return true } }

/** Says what the site keeps in the browser. There is nothing to refuse: it holds
 *  only what the site needs. Before adding anything that counts or follows
 *  visitors, this must ask first, and wait for a yes. */
export default function CookieConsent() {
    const seen = useSyncExternalStore(listen, cookiesSeen, () => true)
    const changing = useChangingWords()
    if (seen && !changing) return null

    const ok = () => {
        try { localStorage.setItem(KEY, JSON.stringify({ choice: 'essential', when: new Date().toISOString() })) } catch { /* noop */ }
        window.dispatchEvent(new Event(SEEN))
    }

    return (
        <section aria-label="Cookies" className={`${notice} flex items-center gap-4 ${changing ? 'mb-28' : ''}`}>
            <p className="flex-1 text-[0.9375rem] leading-snug">
                We use cookies only to keep you signed in and to remember your choices. <Link href="/privacy" className="font-bold underline underline-offset-4">Privacy policy</Link>
            </p>
            <button type="button" onClick={ok} className={noticeButton}>OK</button>
        </section>
    )
}
