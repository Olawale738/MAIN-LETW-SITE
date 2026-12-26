'use client'

import React, { useEffect, useState, useSyncExternalStore } from 'react'
import Link from 'next/link'
import { ChevronRight } from 'lucide-react'
import { signedIn } from '@/components/contact/formHelp'
import { serviceRequestApi, type YouthProgram } from '@/lib/api'
import { youthAges, youthWeek, youthWhen } from '@/lib/ministryPages'
import css from './ministry.module.css'

const never = () => () => { }
/** The day it is in church, wherever the visitor is. */
const lagosDay = () => new Date().toLocaleDateString('en-GB', { weekday: 'long', timeZone: 'Africa/Lagos' })

/** The youth week and every program, both as Admin has them. */
export default function YouthPrograms({ programs }: { programs: YouthProgram[] }) {
    const today = useSyncExternalStore(never, lagosDay, () => '')
    const [mine, setMine] = useState<Record<string, 'in' | 'waiting'>>({})

    useEffect(() => {
        if (!signedIn()) return
        let gone = false
        serviceRequestApi.getMyRequests().then(asked => {
            if (gone) return
            setMine(Object.fromEntries(programs.flatMap((p): [string, 'in' | 'waiting'][] => {
                const has = (list: { service_name: string }[]) => list.some(r => r.service_name === (p.service_request_label || `Youth :: ${p.title}`))
                return has(asked.approved) ? [[p.slug, 'in']] : has(asked.pending) ? [[p.slug, 'waiting']] : []
            })))
        }).catch(() => { /* the plain links still work */ })
        return () => { gone = true }
    }, [programs])

    if (!programs.length) return null

    return (
        <>
            <section className={css.wrap}>
                <div className={css.head}>
                    <h2>The youth week</h2>
                    <p>Come to one, or come to them all. Tap a name to read about it and ask to join.</p>
                </div>
                <ol className={css.week}>
                    {youthWeek(programs).map(({ day, meets }) => (
                        <li key={day} data-today={day === today || undefined} data-free={!meets.length || undefined}>
                            <h3>{day}{day === today && <b>Today</b>}</h3>
                            {meets.map(m => (
                                <Link key={m.name + m.time} href={m.href}>
                                    <span>{m.time}</span>
                                    <strong>{m.name}</strong>
                                    {m.note && <em>{m.note} only</em>}
                                </Link>
                            ))}
                        </li>
                    ))}
                </ol>
            </section>

            <section id="programs" className={css.wrap}>
                <div className={css.head}><h2>Find what fits you</h2></div>
                <ul className={css.programs}>
                    {programs.map(p => (
                        <li key={p.slug}>
                            <Link href={mine[p.slug] === 'in' ? `/youth/${p.slug}/dashboard` : `/youth/${p.slug}`}>
                                <h3>{p.title}</h3>
                                <p>{p.short_description}</p>
                                <p className={css.when}>
                                    {youthWhen(p) && <span>{youthWhen(p)}</span>}
                                    {youthAges(p) && <span>{youthAges(p)}</span>}
                                    {mine[p.slug] && <b>{mine[p.slug] === 'in' ? 'You are in' : 'Waiting for an answer'}</b>}
                                </p>
                                <ChevronRight aria-hidden="true" />
                            </Link>
                        </li>
                    ))}
                </ul>
            </section>
        </>
    )
}

