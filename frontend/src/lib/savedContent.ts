import type { MinistryContentKey } from '@/lib/api'

const API = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000/api'
const BUILDING = process.env.NEXT_PHASE === 'phase-production-build'

/** What the dashboard saved for a page, read on our own server so that visitors
 *  never see the first words and photos flash by. Saving refreshes it at once
 *  (see refreshPage); otherwise it is looked at again every five minutes. */
export async function savedContent(key: MinistryContentKey): Promise<Record<string, unknown>> {
    try {
        // The church's server sleeps when nobody needs it. While the site is being
        // built there is time to wait for it to wake up.
        const res = await fetch(`${API}/ministry-content/${key}`, { next: { revalidate: 300 }, signal: AbortSignal.timeout(BUILDING ? 50_000 : 10_000) })
        if (res.status === 400) return {} // a server that has not heard of this page yet
        if (!res.ok) throw new Error(`${key}: ${res.status}`)
        return (await res.json()).content ?? {}
    } catch (err) {
        if (BUILDING || process.env.NODE_ENV !== 'production') return {}
        throw err // the last good page stays up
    }
}
