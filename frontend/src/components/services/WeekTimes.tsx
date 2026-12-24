'use client'

import React, { useSyncExternalStore } from 'react'
import Link from 'next/link'
import { DAYS, WEEK, clock, comingUp } from '@/lib/services'
import css from './services.module.css'

const watchClock = (tell: () => void) => {
    const timer = setInterval(tell, 15_000)
    return () => clearInterval(timer)
}
const minute = () => Math.floor(Date.now() / 60_000)

/** The week's meetings, with the light on whichever one is next. */
export default function WeekTimes() {
    // The page is built ahead of time, so the dates wait for the visitor's clock.
    const now = useSyncExternalStore(watchClock, minute, () => 0)
    const dates = now ? comingUp(now * 60_000) : []

    return (
        <ul className={css.days}>
            {WEEK.map((m, i) => {
                const { time, half } = clock(m.hour)
                return (
                    <li key={m.day} className={dates[i]?.next ? css.next : undefined}>
                        {dates[i]?.next && <span className={css.beam} aria-hidden="true" />}
                        <Link href={m.href} className={css.day}>
                            <strong className={css.dayName}>{DAYS[m.day]}</strong>
                            <span className={css.date}>{dates[i]?.label ?? '\u00a0'}</span>
                            <span className={css.time}>{time}<small>{half}</small></span>
                            <span className={css.meeting}>{m.name}</span>
                        </Link>
                    </li>
                )
            })}
        </ul>
    )
}
