import React from 'react'
import type { Metadata } from 'next'
import Link from 'next/link'
import OwnPhoto from '@/components/shared/OwnPhoto'
import ApplyForm from '@/components/volunteer/ApplyForm'
import Lanyard from '@/components/volunteer/Lanyard'
import PhotoBadge from '@/components/volunteer/PhotoBadge'
import css from '@/components/volunteer/volunteer.module.css'
import { savedContent } from '@/lib/savedContent'
import { VOLUNTEER_WHY_PHOTO, volunteerPage } from '@/lib/volunteerPage'

export const revalidate = 300

export const metadata: Metadata = {
    title: 'Volunteer | Light Encounter Tabernacle',
    description: 'Find your team at Light Encounter Tabernacle. Choose where you would like to serve and tell us when you are free.',
}

export default async function VolunteerPage() {
    const { hero, why, departments, form, banner } = volunteerPage(await savedContent('volunteer-page'))

    return (
        <div className={css.page}>
            <section className={css.hero}>
                <div className={css.inner}>
                    <h1><span>{hero.title_line_1}</span> <span>{hero.title_line_2}</span></h1>
                    <p>{hero.subtitle}</p>
                    <a href="#apply" className={css.button}>{hero.cta_label}</a>
                </div>
                <div className={css.rail}>
                    {hero.badges.map((badge, i) => (
                        <div key={i} className={css.hang}>
                            <Lanyard />
                            <PhotoBadge badge={badge} place={i} eager />
                        </div>
                    ))}
                </div>
            </section>

            <section className={css.why}>
                <div className={css.whyPhoto}><OwnPhoto photo={why.photo} first={VOLUNTEER_WHY_PHOTO} /></div>
                <div>
                    <h2>{why.heading}</h2>
                    <ul>
                        {why.points.map((point, i) => (
                            <li key={i}>
                                <h3>{point.title}</h3>
                                <p>{point.desc}</p>
                            </li>
                        ))}
                    </ul>
                </div>
            </section>

            <section className={css.apply} id="apply">
                <ApplyForm teams={departments} words={form} />
            </section>

            <section className={css.verse}>
                <div className={css.inner}>
                    <blockquote>{banner.quote}</blockquote>
                    <div>
                        <cite>{banner.ref}</cite>
                        <Link href="/contact" className={css.button}>{banner.ask_label}</Link>
                    </div>
                </div>
            </section>
        </div>
    )
}
