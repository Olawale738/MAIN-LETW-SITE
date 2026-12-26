'use client'

import React, { useState } from 'react'
import { X } from 'lucide-react'
import { keep, keyFor, useMyStudy, type KeptVerse } from '@/lib/myStudy'
import css from './bibleStudy.module.css'

const many = (n: number, one: string, more = `${one}s`) => `${n} ${n === 1 ? one : more}`
const showDate = (d: string) => new Date(`${d}T12:00:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })

/** What someone keeps for themselves: verses, meetings, quizzes and notes. */
export default function MyProgress({ today, studies }: { today: { ref: string; text: string }; studies: { title: string; outOf: number }[] }) {
    const { streak, quizScores, journals, attendance, memVerses } = useMyStudy()
    const [ref, setRef] = useState('')
    const [text, setText] = useState('')
    const [date, setDate] = useState('')

    const learn = (ref: string, text: string) =>
        keep({ memVerses: [...memVerses, { id: Date.now().toString(36), ref, text, status: 'learning', addedAt: new Date().toISOString() }] })
    const known = memVerses.filter(v => v.status === 'memorized').length
    const quizzes = studies.filter(s => quizScores[keyFor(s.title)] !== undefined).length
    const notes = Object.values(journals).filter(j => j?.trim()).length

    // Only what they have done. Nobody is shown a row of zeros.
    const done = [
        streak > 1 && `${streak} days in a row`,
        known > 0 && `${many(known, 'verse')} known by heart`,
        attendance.length > 0 && many(attendance.length, 'meeting'),
        quizzes > 0 && many(quizzes, 'quiz', 'quizzes'),
        notes > 0 && `notes on ${many(notes, 'study', 'studies')}`,
    ].filter(Boolean)

    const addVerse = (e: React.FormEvent) => {
        e.preventDefault()
        if (!ref.trim() || !text.trim()) return
        learn(ref.trim(), text.trim())
        setRef('')
        setText('')
    }
    const addMeeting = (e: React.FormEvent) => {
        e.preventDefault()
        if (date && !attendance.includes(date)) keep({ attendance: [...attendance, date].sort() })
        setDate('')
    }
    const turn = (v: KeptVerse) =>
        keep({ memVerses: memVerses.map(o => (o.id === v.id ? { ...o, status: o.status === 'learning' ? 'memorized' : 'learning' } : o)) })

    return (
        <section id="progress" className={css.wide}>
            <h2>My progress</h2>
            <p className={css.lead}>{done.length ? `So far: ${done.join(', ')}.` : 'Keep the verses you are learning and the meetings you came to.'} This is kept on this device, for you alone.</p>

            <div className={css.progress}>
                <div>
                    <h3>Verses I am learning</h3>
                    {!memVerses.some(v => v.ref === today.ref) && (
                        <div className={css.today}>
                            <p><strong>For today, {today.ref}</strong>{today.text}</p>
                            <button type="button" className={css.second} onClick={() => learn(today.ref, today.text)}>Learn it</button>
                        </div>
                    )}
                    <ul className={css.kept}>
                        {memVerses.map(v => (
                            <li key={v.id}>
                                <p><strong>{v.ref}</strong>{v.text}</p>
                                <label><input type="checkbox" checked={v.status === 'memorized'} onChange={() => turn(v)} />I know it by heart</label>
                                <button type="button" aria-label={`Take ${v.ref} off the list`} onClick={() => keep({ memVerses: memVerses.filter(o => o.id !== v.id) })}><X aria-hidden="true" /></button>
                            </li>
                        ))}
                    </ul>
                    <details>
                        <summary>Add another verse</summary>
                        <form onSubmit={addVerse}>
                            <label>Where it is<input required maxLength={60} placeholder="John 3:16" value={ref} onChange={e => setRef(e.target.value)} /></label>
                            <label>The words<textarea required rows={2} maxLength={1000} value={text} onChange={e => setText(e.target.value)} /></label>
                            <button type="submit" className={css.second}>Add the verse</button>
                        </form>
                    </details>
                </div>

                <div>
                    <h3>Meetings I came to</h3>
                    <form onSubmit={addMeeting} className={css.came}>
                        <label>Date<input type="date" required value={date} onChange={e => setDate(e.target.value)} /></label>
                        <button type="submit" className={css.second}>Add</button>
                    </form>
                    <ul className={css.dates}>
                        {[...attendance].reverse().map(d => (
                            <li key={d}>{showDate(d)}<button type="button" aria-label={`Take ${showDate(d)} off the list`} onClick={() => keep({ attendance: attendance.filter(o => o !== d) })}><X aria-hidden="true" /></button></li>
                        ))}
                    </ul>
                </div>
            </div>
        </section>
    )
}
