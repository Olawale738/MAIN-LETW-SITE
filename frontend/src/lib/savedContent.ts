import type { BibleStudyPageSettings, Block, MinistryContentKey, QuarterlyTheme, TodayVerse, YouthProgram } from '@/lib/api'
import type { MinistryPhotos } from '@/lib/ministryPages'

const API = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000/api'
const BUILDING = process.env.NEXT_PHASE === 'phase-production-build'

/** What the dashboard saved, read on our own server so that visitors never see
 *  the first words and photos flash by. Saving refreshes it at once (see
 *  refreshPage); otherwise it is looked at again every five minutes. Null when
 *  nothing was saved, which the church's server says with `nothing`. */
async function read(path: string, nothing: number) {
    try {
        // The church's server sleeps when nobody needs it. While the site is being
        // built there is time to wait for it to wake up.
        const res = await fetch(`${API}/${path}`, { next: { revalidate: 300 }, signal: AbortSignal.timeout(BUILDING ? 50_000 : 10_000) })
        if (res.status === nothing) return null
        if (!res.ok) throw new Error(`${path}: ${res.status}`)
        return await res.json()
    } catch (err) {
        if (BUILDING || process.env.NODE_ENV !== 'production') return null
        throw err // the last good page stays up
    }
}

/** 400 is a server that has not heard of this page yet. */
export async function savedContent(key: MinistryContentKey): Promise<Record<string, unknown>> {
    return (await read(`ministry-content/${key}`, 400))?.content ?? {}
}

export const savedMinistryPhotos = async () => await savedContent('ministry-photos') as MinistryPhotos

/** The sections saved in the page editor, or none. */
export async function savedPage(slug: string): Promise<Block[]> {
    return (await read(`cms/pages/${slug}`, 404))?.content?.blocks ?? []
}

/** Null while the church's server could not be asked. */
export const savedBibleStudy = (): Promise<BibleStudyPageSettings | null> => read('bible-study/settings', 404)
/** The church's verse for today: the one on the homepage, from Admin, Daily Verse. */
export const savedVerse = (): Promise<TodayVerse | null> => read('daily-verse/today', 404)
export const savedThemes = async (): Promise<QuarterlyTheme[]> => (await read('bible-study/quarterly-themes', 404)) ?? []
export const savedYouthPrograms = async (): Promise<YouthProgram[]> => ((await read('youth/programs', 404)) ?? []).filter((p: YouthProgram) => p.is_active)
