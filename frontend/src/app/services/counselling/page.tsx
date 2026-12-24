import React from 'react'
import type { Metadata } from 'next'
import Letter from '@/components/counselling/Letter'
import OtherWays from '@/components/counselling/OtherWays'
import ServiceAnnouncements from '@/components/shared/ServiceAnnouncements'
import css from '@/components/counselling/counselling.module.css'

export const metadata: Metadata = {
    title: 'Counselling | Light Encounter Tabernacle',
    description: 'Write to Light Encounter Tabernacle in private. Counselling for you, your marriage or your family.',
}

const NEXT = [
    { when: 'Today', text: 'Your letter reaches the church office, and it stays there.' },
    { when: 'Within 48 hours', text: 'We write back to your email and agree a day with you, on a weekday or at the weekend.' },
    { when: 'On your day', text: 'You talk with someone who listens first, then prays and opens the Bible with you.' },
]

export default function CounsellingPage() {
    return (
        <div className={css.page}>
            <section className={css.hero}>
                <div className={css.inner}>
                    <div className={css.words}>
                        <h1>Someone will listen.</h1>
                        <p>Write to us in private about you, your marriage or your family. You do not have to carry it alone.</p>
                        <p className={css.danger}>
                            <strong>Are you in danger right now?</strong> Please do not wait for our reply. Call <a href="tel:112">112</a> in Nigeria, or the emergency number where you live.
                        </p>
                    </div>
                    <Letter />
                </div>
            </section>

            <div className={css.news}><ServiceAnnouncements serviceName="Counselling" quiet /></div>

            <section className={css.next}>
                <div className={css.inner}>
                    <picture>
                        <source media="(max-width: 760px)" srcSet="/counselling/listen-small.webp" />
                        <img src="/counselling/listen.webp" alt="Two women sitting under a tree, talking and smiling" width={1300} height={1394} loading="lazy" />
                    </picture>
                    <div>
                        <h2>After you write</h2>
                        <ol>
                            {NEXT.map(step => (
                                <li key={step.when}>
                                    <h3>{step.when}</h3>
                                    <p>{step.text}</p>
                                </li>
                            ))}
                        </ol>
                    </div>
                </div>
            </section>

            <section className={css.promise}>
                <div className={css.inner}>
                    <h2><span>It stays private.</span> <span>No one judges you.</span> <span>God is with you.</span></h2>
                </div>
            </section>

            <section className={css.ways}>
                <div className={css.inner}>
                    <h2>Other ways we can help</h2>
                    <OtherWays />
                </div>
            </section>
        </div>
    )
}
