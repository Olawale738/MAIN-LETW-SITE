import React from 'react'
import type { Metadata } from 'next'
import Link from 'next/link'
import FindYourPlace from '@/components/services/FindYourPlace'
import RecentSermons from '@/components/services/RecentSermons'
import WeekTimes from '@/components/services/WeekTimes'
import css from '@/components/services/services.module.css'
import { TEAMS } from '@/lib/services'

export const metadata: Metadata = {
    title: 'Services | Light Encounter Tabernacle',
    description: 'When we meet each week, and every way to worship, grow, be cared for and serve at Light Encounter Tabernacle.',
}

export default function ServicesPage() {
    return (
        <div className={css.page}>
            <section className={css.week}>
                <div className={css.inner}>
                    <div className={css.top}>
                        <h1 className={css.title}>There is room<br />for you</h1>
                        <div className={css.welcome}>
                            <p>Four times a week our doors are open. Choose a day, come as you are, and bring someone with you.</p>
                            <Link href="/contact?visit=1" className={`${css.button} ${css.gold}`}>Tell us you are coming</Link>
                        </div>
                    </div>
                    <WeekTimes />
                </div>
            </section>

            <FindYourPlace />
            <RecentSermons />

            <section className={css.serve}>
                <div className={css.inner}>
                    <div>
                        <h2 className={css.heading}>Your gift<br />belongs here</h2>
                        <p>Every Sunday is made by people who said yes. Tell us what you love doing and we will find your team.</p>
                        <Link href="/volunteer" className={css.button}>Apply to serve</Link>
                    </div>
                    <ul>{TEAMS.map(team => <li key={team}>{team}</li>)}</ul>
                </div>
            </section>
        </div>
    )
}
