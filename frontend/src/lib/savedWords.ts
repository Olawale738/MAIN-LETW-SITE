import { unstable_cache } from 'next/cache'
import { WORDS_SLUG, type SiteWords } from '@/lib/siteWords'

const API = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000/api'
const BUILDING = process.env.NEXT_PHASE === 'phase-production-build'

/** Kept until the church changes words again (see refreshWords). A build always
 *  asks afresh, because the copy kept from the build before may be old. */
const read = unstable_cache(async (): Promise<SiteWords> => {
    const res = await fetch(`${API}/cms/pages/${WORDS_SLUG}`, { cache: 'no-store', signal: AbortSignal.timeout(BUILDING ? 25_000 : 2_000) })
    if (res.status === 404) return {} // nothing has been changed yet
    if (!res.ok) throw new Error(`${WORDS_SLUG}: ${res.status}`)
    return (await res.json())?.content?.blocks?.[0]?.data ?? {}
}, [WORDS_SLUG, BUILDING ? String(Date.now()) : ''], { tags: [WORDS_SLUG] })

/** Asking for this makes the page being drawn good for one minute only. */
const soonAgain = unstable_cache(async () => true, ['site-words-soon-again'], { revalidate: 60 })

/** The words the church changed. Null when its server could not be asked. Then the
 *  visitor's own browser asks, and the page is drawn again a minute later: without
 *  that it would be kept with the old words until the next change. */
export async function savedWords(): Promise<SiteWords | null> {
    try {
        return await read()
    } catch {
        await soonAgain()
        return null
    }
}
