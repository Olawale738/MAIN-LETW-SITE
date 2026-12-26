'use client'

import { useCallback, useEffect, useLayoutEffect, useState, useSyncExternalStore } from 'react'
import dynamic from 'next/dynamic'
import { usePathname } from 'next/navigation'
import { ApiError, cmsApi } from '@/lib/api'
import { keepWords, WORDS_SLUG, type SiteWords as Words } from '@/lib/siteWords'

// Only the church's admin ever needs this part.
const WordsEditor = dynamic(() => import('./WordsEditor'), { ssr: false })

const KEY = 'letw-change-words'
const CHANGED = 'letw:change-words'

/** Changing words stays on while the admin moves from page to page. */
const isOn = () => { try { return sessionStorage.getItem(KEY) === '1' } catch { return false } }
const listen = (tell: () => void) => {
    window.addEventListener(CHANGED, tell)
    return () => window.removeEventListener(CHANGED, tell)
}
/** True while the admin is changing words, so that notices they have closed can be changed too. */
export const useChangingWords = () => useSyncExternalStore(listen, isOn, () => false)

function turn(on: boolean) {
    try { if (on) sessionStorage.setItem(KEY, '1'); else sessionStorage.removeItem(KEY) } catch { /* private window */ }
    window.dispatchEvent(new Event(CHANGED))
}

/** What the church has saved, straight from its server. */
export async function latestWords(): Promise<Words> {
    try {
        return (await cmsApi.getPage(WORDS_SLUG)).content.blocks[0]?.data ?? {}
    } catch (e) {
        if (e instanceof ApiError && e.status === 404) return {} // nothing changed yet
        throw e
    }
}

/** Shows the words the church changed, on every page. */
export default function SiteWords({ saved }: { saved: Words | null }) {
    const path = usePathname().replace(/(.)\/$/, '$1')
    const inAdmin = path.startsWith('/admin')
    const [words, setWords] = useState<Words>(saved ?? {})
    const on = useChangingWords()

    useLayoutEffect(() => {
        if (!inAdmin) return keepWords(words, path)
    }, [words, path, inAdmin])

    // The page may have been put together a while ago, or while the church's
    // server was asleep. With nothing changed there is nothing to ask for.
    useEffect(() => {
        if (saved && !Object.keys(saved).length) return
        let gone = false
        latestWords().then(w => { if (!gone) setWords(w) }).catch(() => { /* keep what the page came with */ })
        return () => { gone = true }
    }, [saved])

    useEffect(() => {
        if (new URLSearchParams(window.location.search).get('change') === 'words') turn(true)
    }, [path])

    const done = useCallback(() => {
        turn(false)
        const url = new URL(window.location.href)
        url.searchParams.delete('change')
        window.history.replaceState(window.history.state, '', url)
    }, [])

    return on && !inAdmin ? <WordsEditor key={path} path={path} onSaved={setWords} onDone={done} /> : null
}
