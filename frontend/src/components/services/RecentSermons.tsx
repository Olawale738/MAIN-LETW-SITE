'use client'

import React, { useEffect, useState } from 'react'
import Link from 'next/link'
import { sermonApi, type Sermon } from '@/lib/api'
import css from './services.module.css'

/** The last three sermons. Shows nothing until the church has added some. */
export default function RecentSermons() {
    const [sermons, setSermons] = useState<Sermon[]>([])

    useEffect(() => {
        sermonApi.getPublicSermons(undefined, 3)
            .then(r => setSermons(r.sermons.slice(0, 3)))
            .catch(() => { /* the rest of the page does not need them */ })
    }, [])

    if (!sermons.length) return null

    return (
        <section className={css.sermons}>
            <div className={css.inner}>
                <h2 className={css.heading}>Recent sermons</h2>
                <ul className={css.sermonList}>
                    {sermons.map(s => {
                        const picture = s.has_thumbnail ? sermonApi.getThumbnailUrl(s.id) : s.video_thumbnail
                        return (
                            <li key={s.id}>
                                <Link href="/sermons" className={css.sermon}>
                                    <span className={css.picture}>{picture && <img src={picture} alt="" loading="lazy" decoding="async" />}</span>
                                    <span className={css.sermonTitle}>{s.title}</span>
                                    <span className={css.preacher}>{s.preacher}</span>
                                </Link>
                            </li>
                        )
                    })}
                </ul>
                <Link href="/sermons" className={css.button}>See all sermons</Link>
            </div>
        </section>
    )
}
