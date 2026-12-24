'use client'

import React, { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { ArrowRight } from 'lucide-react'
import ChurchWindow from '@/components/shared/ChurchWindow'
import { GROUPS } from '@/lib/services'
import css from './services.module.css'

/** Every way to take part. On a wide screen one window stays beside the list,
 *  and its photo follows the group being read. */
export default function FindYourPlace() {
    const [reading, setReading] = useState(GROUPS[0].id)
    const list = useRef<HTMLDivElement>(null)

    useEffect(() => {
        // The group crossing a line just above the middle of the screen.
        const seen = new IntersectionObserver(
            entries => entries.forEach(e => e.isIntersecting && setReading(e.target.id)),
            { rootMargin: '-42% 0px -58% 0px' },
        )
        Array.from(list.current!.children).forEach(group => seen.observe(group))
        return () => seen.disconnect()
    }, [])

    return (
        <section className={css.find}>
            <div className={css.inner}>
                <h2 className={css.heading}>Find your place</h2>
                <div className={css.columns}>
                    <nav className={css.jump} aria-label="Jump to a group">
                        {GROUPS.map(g => (
                            <a key={g.id} href={`#${g.id}`} aria-current={g.id === reading ? 'true' : undefined}>{g.name}</a>
                        ))}
                    </nav>

                    <div className={css.side} data-reading={reading}>
                        <ChurchWindow>
                            {GROUPS.map(g => (
                                <img key={g.id} src={`/services/${g.id}.webp`} alt="" loading="lazy" decoding="async" className={css.photo} data-on={g.id === reading || undefined} />
                            ))}
                        </ChurchWindow>
                    </div>

                    <div ref={list}>
                        {GROUPS.map(g => (
                            <section key={g.id} id={g.id} className={css.group} aria-labelledby={`${g.id}-name`}>
                                <div className={css.groupHead}>
                                    <div className={css.small}>
                                        <ChurchWindow><img src={`/services/${g.id}-small.webp`} alt="" loading="lazy" decoding="async" /></ChurchWindow>
                                    </div>
                                    <div>
                                        <h3 id={`${g.id}-name`} className={css.groupName}>{g.name}</h3>
                                        <p className={css.groupText}>{g.text}</p>
                                    </div>
                                </div>
                                <ul className={css.ways}>
                                    {g.ways.map(w => (
                                        <li key={w.name}>
                                            <Link href={w.href} className={css.way}>
                                                <span className={css.wayName}>{w.name}</span>
                                                {w.when && <span className={css.when}>{w.when}</span>}
                                                <span className={css.wayText}>{w.text}</span>
                                                <span className={css.go} aria-hidden="true"><ArrowRight size={18} strokeWidth={2.4} /></span>
                                            </Link>
                                        </li>
                                    ))}
                                </ul>
                            </section>
                        ))}
                    </div>
                </div>
            </div>
        </section>
    )
}
