import type { Verse } from '@/lib/bibleStudyPage'
import KEPT from './passages.json'

/** The words of a passage in the King James Version. Those of the first studies
 *  are kept here; any other comes from bible-api.com. The words never change,
 *  so our own server asks for them once a month at most. Null when it does not
 *  know the reference or does not answer. */
export async function passage(reference: string): Promise<Verse[] | null> {
    const asked = reference.trim().replace(/[–—]/g, '-').replace(/\s+/g, ' ')
    if (!asked) return null
    if (asked in KEPT) return KEPT[asked as keyof typeof KEPT]
    try {
        const res = await fetch(`https://bible-api.com/${encodeURIComponent(asked)}?translation=kjv`, {
            next: { revalidate: 60 * 60 * 24 * 30 },
            signal: AbortSignal.timeout(8_000),
        })
        if (!res.ok) return null
        const { verses } = await res.json() as { verses?: Verse[] }
        return verses?.length ? verses.map(({ chapter, verse, text }) => ({ chapter, verse, text: text.trim().replace(/\s+/g, ' ') })) : null
    } catch {
        return null
    }
}
