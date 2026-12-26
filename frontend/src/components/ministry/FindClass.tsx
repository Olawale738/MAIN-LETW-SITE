'use client'

import React, { useMemo, useState } from 'react'
import Link from 'next/link'
import { useFormReady } from '@/components/contact/useFormReady'
import { JoinSection } from '@/components/join/JoinForm'
import type { ChildClass } from '@/lib/ministryPages'
import css from './ministry.module.css'

const TONES = ['#ffdcd3', '#d5eeda', '#cfe5fc', '#ddd4fb']
const say = (age: number) => age === 0 ? 'under 1 year old' : `${age} ${age === 1 ? 'year' : 'years'} old`

interface Props {
    classes: ChildClass[]
    programs: string[]
    heading: string
    hint: string
    /** Shown until they tap an age. */
    before: string
    joinHeading: string
    joinLead: string
}

/** A growth chart: tap an age to see the child's class, and enrol with it filled in. */
export default function FindClass({ classes: rows, programs, heading, hint, before, joinHeading, joinLead }: Props) {
    const classes = useMemo(() => rows.map((c, i) => ({ ...c, from: i ? rows[i - 1].to + 1 : 0, tone: TONES[i % TONES.length] })), [rows])
    const oldest = classes[classes.length - 1].to
    const [age, setAge] = useState<number | null>(null)
    const { form: choices } = useFormReady<HTMLFieldSetElement>()
    const mine = age === null ? undefined : classes.find(c => age >= c.from && age <= c.to)
    const filled = useMemo(() => age === null ? undefined : { "Child's age": String(age) }, [age])

    return (
        <>
            <section className={css.wrap}>
                <fieldset ref={choices} className={css.choose}>
                    <legend><h2>{heading}</h2></legend>
                    <p>{hint}</p>
                    <div className={css.grow}>
                        <div className={css.chart} style={{ '--count': oldest + 1, '--last': Math.max(1, oldest) } as React.CSSProperties}>
                            <div className={css.ages}>
                                {Array.from({ length: oldest + 1 }, (_, n) => {
                                    const its = classes.find(c => n >= c.from && n <= c.to)!
                                    return (
                                        <label key={n} style={{ '--n': n, '--tone': its.tone } as React.CSSProperties} data-near={its === mine || undefined}>
                                            <input type="radio" name="child-age" value={n} aria-label={say(n)} checked={age === n} onChange={() => setAge(n)} />
                                            <span aria-hidden="true">{n}</span>
                                        </label>
                                    )
                                })}
                            </div>
                            <ul className={css.names}>
                                {classes.map(c => (
                                    <li key={c.name} style={{ '--ages': c.to - c.from + 1 } as React.CSSProperties} data-on={c === mine || undefined}>{c.name}</li>
                                ))}
                            </ul>
                        </div>
                        <div className={css.found} role="status">
                            {mine && age !== null ? (
                                <>
                                    <p>Your child is {say(age)}</p>
                                    <h3>{mine.name}</h3>
                                    <p>{mine.from === mine.to ? `Age ${mine.to}` : `Ages ${mine.from} to ${mine.to}`}. {mine.text}</p>
                                    <a href="#register">Enrol my child</a>
                                </>
                            ) : (
                                <>
                                    <h3>A class for every age</h3>
                                    <p>{before} If your child is {oldest + 1} or older, see the <Link href="/youth">youth ministry</Link>.</p>
                                </>
                            )}
                        </div>
                    </div>
                </fieldset>
            </section>

            <JoinSection
                id="register"
                service="Children Ministry"
                to="Children Ministry"
                page="/children/dashboard"
                heading={joinHeading}
                lead={joinLead}
                button="Enrol my child"
                filled={filled}
                questions={[
                    { label: 'Phone number', kind: 'tel', required: true },
                    { label: "Child's name", required: true },
                    { label: "Child's age", kind: 'number', required: true },
                    { label: 'Program', options: programs },
                ]}
            />
        </>
    )
}
