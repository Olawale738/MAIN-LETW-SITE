'use client'

import React, { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react'
import { createPortal } from 'react-dom'
import { ChevronDown } from 'lucide-react'
import { longDate, sunday } from '@/lib/sundays'
import type { SermonNotesData } from '@/lib/sundayBlocks'
import css from './SermonNotesBlock.module.css'

interface Notes { message: string; scripture: string; heard: string; doing: string }

const BLANK: Notes = { message: '', scripture: '', heard: '', doing: '' }
/** How each part is named when the notes are shared or printed. */
const LABELS: Record<keyof Notes, string> = {
    message: 'Message', scripture: 'Bible verse', heard: 'What God said to me', doing: 'What I will do this week',
}
/** What the card asks, with an example that shows it is a place to write. */
const ASK: Record<keyof Notes, [question: string, example: string]> = {
    message: ['What was the message called?', 'Example: God is faithful'],
    scripture: ['Which Bible verse?', 'Example: Psalm 23:1'],
    heard: ['What did God say to you?', 'Write here while you listen'],
    doing: ['What will you do this week?', 'Example: Call my brother and forgive him'],
}
const FIELDS = Object.keys(LABELS) as (keyof Notes)[]
const KEY = 'letw-sermon-notes:'

const isBlank = (n: Notes) => FIELDS.every(f => !n[f].trim())

// Some private windows refuse storage altogether, so every use is guarded.
function savedDays(): string[] {
    try {
        return Object.keys(localStorage).filter(k => k.startsWith(KEY)).map(k => k.slice(KEY.length))
    } catch { return [] }
}

function read(day: string): Notes {
    try {
        return { ...BLANK, ...JSON.parse(localStorage.getItem(KEY + day) || '{}') }
    } catch { return BLANK }
}

function save(day: string, notes: Notes): boolean {
    try {
        if (isBlank(notes)) localStorage.removeItem(KEY + day)
        else localStorage.setItem(KEY + day, JSON.stringify(notes))
        return true
    } catch { return false }
}

const asText = (day: string, notes: Notes) => [
    longDate(day),
    ...FIELDS.filter(f => notes[f].trim()).map(f => `${LABELS[f]}: ${notes[f].trim()}`),
    'Light Encounter Tabernacle Worldwide',
].join('\n\n')

/** A box that grows as you write, so no line is ever hidden. */
function Lines({ rows, ...props }: { rows: number } & React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
    const ref = useRef<HTMLTextAreaElement>(null)
    useLayoutEffect(() => {
        const fit = () => {
            const el = ref.current
            if (!el) return
            el.style.height = 'auto'
            el.style.height = `${el.scrollHeight + el.offsetHeight - el.clientHeight}px`
        }
        fit()
        window.addEventListener('resize', fit)
        return () => window.removeEventListener('resize', fit)
    }, [props.value])
    return <textarea ref={ref} rows={rows} {...props} />
}

function Sheet() {
    // On a Sunday that is today's sheet. Through the week after, last Sunday's
    // stays open if it was written on, so nobody thinks their notes are gone.
    const [day, setDay] = useState(() => {
        const last = sunday(-1)
        return new Date().getDay() !== 0 && savedDays().includes(last) ? last : sunday()
    })
    const [notes, setNotes] = useState(() => read(day))
    const [days, setDays] = useState(savedDays)
    const [status, setStatus] = useState('')

    useEffect(() => {
        const done = () => { delete document.body.dataset.printing }
        window.addEventListener('afterprint', done)
        return () => { window.removeEventListener('afterprint', done); done() }
    }, [])

    const write = (field: keyof Notes, value: string) => {
        const next = { ...notes, [field]: value }
        setNotes(next)
        const ok = save(day, next)
        setStatus(!ok ? 'This browser will not keep your notes. Share them before you close this page.'
            : isBlank(next) ? '' : 'Saved here. Only you can see it.')
        setDays(savedDays())
    }

    const open = (next: string) => {
        setDay(next)
        setNotes(read(next))
        setStatus('')
    }

    const share = async () => {
        if (isBlank(notes)) { setStatus('Write something first, then share it.'); return }
        const text = asText(day, notes)
        try {
            if (navigator.share) {
                await navigator.share({ title: `Notes from ${longDate(day)}`, text })
                return
            }
            await navigator.clipboard.writeText(text)
            setStatus('Copied. You can paste it into any message.')
        } catch (e) {
            // Closing the phone's share menu lands here too. That is not a fault.
            if ((e as Error).name !== 'AbortError') setStatus('Sharing did not open. Try Print instead.')
        }
    }

    const print = () => {
        document.body.dataset.printing = 'notes'
        window.print()
    }

    const choices = [...new Set([sunday(), day, ...days])].sort().reverse()

    return (
        <>
            <div className={css.sheet}>
                <h3>My notes</h3>
                {choices.length > 1 ? (
                    <div className={css.pick}>
                        <select aria-label="Which Sunday" value={day} onChange={e => open(e.target.value)} className={css.date}>
                            {choices.map(d => <option key={d} value={d}>{longDate(d)}</option>)}
                        </select>
                        <ChevronDown aria-hidden="true" className={css.arrow} />
                    </div>
                ) : <p className={css.date}>{longDate(day)}</p>}

                <div className={css.pair}>
                    {(['message', 'scripture'] as const).map(f => (
                        <label key={f} className={css.field}>
                            <span>{ASK[f][0]}</span>
                            <input value={notes[f]} placeholder={ASK[f][1]} onChange={e => write(f, e.target.value)} />
                        </label>
                    ))}
                </div>
                <label className={css.field}>
                    <span>{ASK.heard[0]}</span>
                    <Lines rows={4} placeholder={ASK.heard[1]} value={notes.heard} onChange={e => write('heard', e.target.value)} />
                </label>
                <label className={css.field}>
                    <span>{ASK.doing[0]}</span>
                    <Lines rows={2} placeholder={ASK.doing[1]} value={notes.doing} onChange={e => write('doing', e.target.value)} />
                </label>
                <div className={css.actions}>
                    <button type="button" onClick={share} className={css.solid}>Share my notes</button>
                    <button type="button" onClick={print} className={css.outline}>Print</button>
                    <p role="status" className={css.status}>{status}</p>
                </div>
            </div>

            {/* What the printer gets: the words alone, at any length. */}
            {createPortal(
                <div className={css.paper}>
                    <h1>{longDate(day)}</h1>
                    {FIELDS.map(f => (
                        <section key={f}>
                            <h2>{LABELS[f]}</h2>
                            <p>{notes[f].trim() || '\u00a0'}</p>
                        </section>
                    ))}
                    <footer>Light Encounter Tabernacle Worldwide</footer>
                </div>,
                document.body,
            )}
        </>
    )
}

const never = () => () => {}

/** Somewhere to write while the message is preached. Nothing leaves the visitor's phone. */
export default function SermonNotesBlock({ data }: { data: SermonNotesData }) {
    // The sheet reads this phone's storage and calendar, which the server cannot see.
    const onPhone = useSyncExternalStore(never, () => true, () => false)

    return (
        <section className={css.section}>
            <div className={css.inner}>
                <div className={css.words}>
                    {data.title && <h2 className={css.title}>{data.title}</h2>}
                    {data.text && <p className={css.intro}>{data.text}</p>}
                </div>
                {onPhone && <Sheet />}
            </div>
        </section>
    )
}
