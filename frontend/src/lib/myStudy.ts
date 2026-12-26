import { useSyncExternalStore } from 'react'
import { FIRST_STUDIES } from '@/lib/bibleStudyPage'

/** What someone keeps for themselves on the Bible study page. It stays on their
 *  own device. Notes and scores are kept under the study's title, so that they
 *  stay with it when Admin changes the studies. */
export interface MyStudy {
    streak: number
    lastStudied: string
    quizScores: Record<string, number>
    journals: Record<string, string>
    attendance: string[]
    memVerses: KeptVerse[]
}

export interface KeptVerse { id: string; ref: string; text: string; status: 'learning' | 'memorized'; addedAt: string }

const KEY = 'letw_bible_study'
const EMPTY: MyStudy = { streak: 0, lastStudied: '', quizScores: {}, journals: {}, attendance: [], memVerses: [] }

export const keyFor = (title: string) => title.trim().toLowerCase()

function open(): MyStudy {
    let kept: Partial<MyStudy> & { discussions?: { topicId: number; text: string }[] } = {}
    try { kept = JSON.parse(localStorage.getItem(KEY) || '{}') ?? {} } catch { /* start again */ }

    // Until 25 Dec 2026 these were kept under the study's number.
    const byTitle = <T,>(old: Record<string, T> = {}) =>
        Object.fromEntries(Object.entries(old).map(([k, v]) => [FIRST_STUDIES[Number(k)] ? keyFor(FIRST_STUDIES[Number(k)].title) : k, v]))
    const journals = byTitle(kept.journals)
    // The old "Community Discussion" never left the device, so those words are notes too.
    for (const { topicId, text } of kept.discussions ?? []) {
        const k = FIRST_STUDIES[topicId] && keyFor(FIRST_STUDIES[topicId].title)
        if (k) journals[k] = [journals[k]?.trim(), text].filter(Boolean).join('\n')
    }

    const today = new Date().toDateString()
    const yesterday = new Date(Date.now() - 864e5).toDateString()
    const streak = kept.lastStudied === today ? kept.streak || 1 : kept.lastStudied === yesterday ? (kept.streak ?? 0) + 1 : 1
    return {
        streak, lastStudied: today, journals, quizScores: byTitle(kept.quizScores),
        attendance: kept.attendance ?? [], memVerses: kept.memVerses ?? [],
    }
}

let mine: MyStudy | null = null
const watching = new Set<() => void>()
const read = () => (mine ??= open())
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(read())) } catch { /* private window: kept until they leave */ } }

function watch(changed: () => void) {
    watching.add(changed)
    save()
    return () => { watching.delete(changed) }
}

export function keep(change: Partial<MyStudy>) {
    mine = { ...read(), ...change }
    save()
    watching.forEach(changed => changed())
}

export const useMyStudy = () => useSyncExternalStore(watch, read, () => EMPTY)
