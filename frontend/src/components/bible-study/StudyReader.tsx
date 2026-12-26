'use client'

import React, { useState } from 'react'
import { ArrowUpRight, BookmarkCheck, BookmarkPlus, Check, X } from 'lucide-react'
import type { Study, Verse } from '@/lib/bibleStudyPage'
import type { BibleStudyQuizQuestion } from '@/lib/api'
import { keep, keyFor, useMyStudy } from '@/lib/myStudy'
import css from './bibleStudy.module.css'

/** Ours were written with the right answer second nearly every time. Each
 *  question keeps one mixed order, the same for everyone. */
function mixed({ q, options }: BibleStudyQuizQuestion) {
    const mark = (s: string) => [...s].reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0, 2166136261)
    return options.map((text, i) => ({ text, i })).sort((a, b) => mark(a.text + q) - mark(b.text + q))
}

function Passage({ study: { reference, passage } }: { study: Study }) {
    const [picked, setPicked] = useState<Verse | null>(null)
    const { memVerses } = useMyStudy()
    if (!reference) return null

    const elsewhere = `https://www.biblegateway.com/passage/?search=${encodeURIComponent(reference)}&version=KJV`
    if (!passage) return (
        <p className={css.away}><a href={elsewhere} target="_blank" rel="noopener noreferrer">Read {reference} <ArrowUpRight aria-hidden="true" /></a></p>
    )

    const book = reference.replace(/\s*\d+[\s\d:,;–—-]*$/, '')
    const ref = picked && `${book} ${picked.chapter}:${picked.verse}`
    const kept = memVerses.some(v => v.ref === ref)
    const pick = (v: Verse) => setPicked(p => (p === v ? null : v))

    return (
        <div className={css.passage}>
            <h3>{reference}</h3>
            <p>
                {passage.map((v, i) => (
                    <React.Fragment key={`${v.chapter}:${v.verse}`}>
                        {v.chapter !== passage[i - 1]?.chapter && <b className={css.chapter} aria-label={`Chapter ${v.chapter}`}>{v.chapter}</b>}
                        <span role="button" tabIndex={0} aria-pressed={picked === v} onClick={() => pick(v)}
                            onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(v) } }}>
                            <sup>{v.verse}</sup>{v.text}
                        </span>{' '}
                    </React.Fragment>
                ))}
            </p>
            <div className={css.pick} role="status">
                {!picked ? <span>Tap a verse to learn it by heart. King James Version.</span>
                    : kept ? <span><BookmarkCheck aria-hidden="true" /> {ref} is in the <a href="#progress">verses you are learning</a>.</span>
                        : (
                            <button type="button" onClick={() => keep({ memVerses: [...memVerses, { id: Date.now().toString(36), ref: ref!, text: picked.text, status: 'learning', addedAt: new Date().toISOString() }] })}>
                                <BookmarkPlus aria-hidden="true" /> Learn {ref} by heart
                            </button>
                        )}
            </div>
        </div>
    )
}

function Quiz({ study }: { study: Study }) {
    const { quiz } = study
    const id = keyFor(study.title)
    const { quizScores } = useMyStudy()
    const [at, setAt] = useState<number | null>(null)
    const [answers, setAnswers] = useState<number[]>([])
    const right = answers.filter((a, i) => a === quiz[i].answer).length
    if (!quiz.length) return null

    const begin = () => { setAnswers([]); setAt(0) }
    const best = quizScores[id]

    if (at === null) return (
        <div className={`${css.quiz} ${css.ready}`}>
            <div>
                <h3>What do you remember?</h3>
                <p>{best === undefined ? `${quiz.length} short questions on this study.` : `Your best so far is ${best} of ${quiz.length}.`}</p>
            </div>
            <button type="button" className={css.second} onClick={begin}>{best === undefined ? 'Start the quiz' : 'Take it again'}</button>
        </div>
    )

    if (at === quiz.length) return (
        <div className={css.quiz} role="status">
            <h3>You got {right} of {quiz.length}</h3>
            <p>{right === quiz.length ? 'Every answer was right. Well done.' : 'Read the passage once more, then try again.'}</p>
            <button type="button" className={css.second} onClick={begin}>Take it again</button>
        </div>
    )

    const question = quiz[at]
    const chosen = answers[at]
    const next = () => {
        if (at + 1 === quiz.length) keep({ quizScores: { ...quizScores, [id]: Math.max(right, quizScores[id] ?? 0) } })
        setAt(at + 1)
    }

    return (
        <div className={css.quiz}>
            <p>Question {at + 1} of {quiz.length}</p>
            <h3>{question.q}</h3>
            <ul>
                {mixed(question).map(({ text, i }) => {
                    const mark = chosen === undefined ? undefined : i === question.answer ? 'right' : i === chosen ? 'wrong' : 'other'
                    return (
                        <li key={i}>
                            <button type="button" data-mark={mark} disabled={chosen !== undefined} onClick={() => setAnswers([...answers, i])}>
                                {text}
                                {mark === 'right' && <Check aria-label="The right answer" />}
                                {mark === 'wrong' && <X aria-label="Your answer, not right" />}
                            </button>
                        </li>
                    )
                })}
            </ul>
            <div role="status">
                {chosen !== undefined && (
                    <>
                        <p>{chosen === question.answer ? 'That is right.' : 'Not quite.'} {question.explanation}</p>
                        <button type="button" className={css.second} onClick={next}>{at + 1 === quiz.length ? 'See how I did' : 'Next question'}</button>
                    </>
                )}
            </div>
        </div>
    )
}

/** Choose a study, then read it, think it over and test yourself. */
export default function StudyReader({ studies }: { studies: Study[] }) {
    const [at, setAt] = useState(0)
    const { journals } = useMyStudy()
    const study = studies[at]
    const id = keyFor(study.title)

    return (
        <>
            <h2 className={css.choose}>Choose a study</h2>
            <ol className={css.studies}>
                {studies.map((s, i) => (
                    <li key={s.title}>
                        <button type="button" aria-pressed={i === at} onClick={() => setAt(i)}><b aria-hidden="true">{i + 1}</b>{s.title}</button>
                    </li>
                ))}
            </ol>

            <article className={css.sheet} key={id} aria-label={study.title}>
                <header>
                    <p>{study.where}</p>
                    <h2>{study.title}</h2>
                    {study.focus && <p className={css.focus}>{study.focus}</p>}
                </header>

                <Passage study={study} />

                <section className={css.think}>
                    <div>
                        <h3>Talk it over</h3>
                        <ol className={css.questions}>{study.questions.map(q => <li key={q}>{q}</li>)}</ol>
                    </div>
                    <label>
                        My notes
                        <textarea rows={4} maxLength={5000} value={journals[id] ?? ''} placeholder="What is God showing you here?"
                            onChange={e => keep({ journals: { ...journals, [id]: e.target.value } })} />
                        <small>Only you can see these. They are kept on this device.</small>
                    </label>
                </section>

                {study.links.length > 0 && (
                    <section className={css.more}>
                        {study.links.map(l => <a key={l.url} href={l.url} target="_blank" rel="noopener noreferrer">{l.title}<ArrowUpRight aria-hidden="true" /></a>)}
                    </section>
                )}

                <Quiz study={study} />
            </article>
        </>
    )
}
