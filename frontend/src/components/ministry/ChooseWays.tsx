'use client'

import React, { useState } from 'react'
import { Check } from 'lucide-react'
import { useFormReady } from '@/components/contact/useFormReady'
import { JoinSection, type Question } from '@/components/join/JoinForm'
import type { MinistryWords, Way } from '@/lib/ministryPages'
import css from './ministry.module.css'

interface Props {
    /** Men build a wall, stone by stone. Women take their seats at a table. */
    shape: 'wall' | 'table'
    words: MinistryWords
    service: string
    page: string
    questions: Question[]
}

export const inWords = (list: string[]) => list.length < 2 ? list.join('') : `${list.slice(0, -1).join(', ')} and ${list[list.length - 1]}`

/** Choosing what to be part of, and the form that takes the choice with it. */
export default function ChooseWays({ shape, words, service, page, questions }: Props) {
    const [chosen, setChosen] = useState<string[]>([])
    const { form: choices } = useFormReady<HTMLFieldSetElement>()
    const ways = words.programs
    const mine = ways.map(w => w.title).filter(t => chosen.includes(t))

    const box = (way: Way, className: string) => (
        <label key={way.title} className={className}>
            <input
                type="checkbox"
                checked={chosen.includes(way.title)}
                onChange={e => setChosen(prev => e.target.checked ? [...prev, way.title] : prev.filter(t => t !== way.title))}
            />
            <i aria-hidden="true"><Check /></i>
            <strong>{way.title}</strong>
            {way.badge && <b>{way.badge}</b>}
            <span>{way.desc}</span>
        </label>
    )

    const half = Math.ceil(ways.length / 2)

    return (
        <>
            <section className={css.wrap}>
                <fieldset ref={choices} className={css.choose}>
                    <legend><h2>{words.programs_heading}</h2></legend>
                    <p>{words.programs_subtitle}</p>
                    {shape === 'wall'
                        ? <div className={css.wall}>{ways.map(w => box(w, css.stone))}</div>
                        : (
                            <div className={css.table} style={{ '--seats': half } as React.CSSProperties}>
                                {ways.slice(0, half).map(w => box(w, css.above))}
                                <div className={css.cloth}>
                                    <p>{words.verse_text}</p>
                                    <cite>{words.verse_ref}</cite>
                                </div>
                                {ways.slice(half).map(w => box(w, css.below))}
                            </div>
                        )}
                </fieldset>
                <div className={css.chosen}>
                    <p role="status">{mine.length ? <>You chose <strong>{inWords(mine)}</strong>.</> : 'Not sure yet? Ask to join, and choose when you are ready.'}</p>
                    <a href="#join">Ask to join</a>
                </div>
            </section>

            <JoinSection
                service={service}
                to={service}
                page={page}
                heading={words.join_heading}
                lead={words.join_description}
                questions={questions}
                picked={mine}
                chosen={mine.length ? `I would like to be part of: ${inWords(mine)}` : undefined}
            />
        </>
    )
}
