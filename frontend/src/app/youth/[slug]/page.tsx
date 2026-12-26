'use client'

import { useEffect, useState } from 'react'
import { useParams } from 'next/navigation'
import Link from 'next/link'
import * as LucideIcons from 'lucide-react'
import { ArrowLeft, Check, Loader2 } from 'lucide-react'
import JoinForm from '@/components/join/JoinForm'
import { youthProgramApi, YouthProgram } from '@/lib/api'
import css from './programme.module.css'

const WEEK = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']
const QUESTIONS = [
    { label: 'Phone number', kind: 'tel' as const },
    { label: 'Message', kind: 'area' as const },
]

const iconFor = (name?: string) =>
    (name && (LucideIcons as unknown as Record<string, LucideIcons.LucideIcon>)[name]) || LucideIcons.Sparkles

/** One youth programme. What it is on the left, when it meets and how to join on the right. */
export default function YouthProgrammePage() {
    const { slug } = useParams<{ slug: string }>()
    const [program, setProgram] = useState<YouthProgram | null>(null)
    const [state, setState] = useState<'loading' | 'ready' | 'missing'>('loading')

    useEffect(() => {
        if (!slug) return
        let gone = false
        youthProgramApi.get(slug)
            .then(p => { if (!gone) { setProgram(p); setState('ready') } })
            .catch(() => { if (!gone) setState('missing') })
        return () => { gone = true }
    }, [slug])

    // The page fills in after it opens, so a link to #join has nothing to land on until now.
    useEffect(() => {
        if (program && window.location.hash === '#join') document.getElementById('join')?.scrollIntoView()
    }, [program])

    if (state === 'loading') return (
        <div className={css.empty} role="status">
            <Loader2 className="h-9 w-9 animate-spin" aria-hidden="true" />
            <span className="sr-only">Opening the program</span>
        </div>
    )

    if (!program) return (
        <div className={css.empty}>
            <h1>We could not open this program</h1>
            <p>It may have a new name, or our server may be slow just now.</p>
            <Link href="/youth">See all youth programs</Link>
        </div>
    )

    const activities = program.what_youll_do || []
    const sessions = program.schedule || []
    const audience = program.who_its_for || []
    const outcomes = program.outcomes || []
    // The strip of days is only for programmes that meet every week.
    const days = sessions.map(s => WEEK.find(d => d.toLowerCase() === s.day?.trim().toLowerCase()))
    const weekly = days.length > 0 && days.every(Boolean)
    const Badge = iconFor(program.icon)
    // The pictures that came with the site are posters for other ministries. Show the church's own.
    const photo = /^https?:/.test(program.hero_image_url || '') ? program.hero_image_url : ''

    return (
        <div className={css.page}>
            <header className={css.top}>
                <div className={css.inner}>
                    <Link href="/youth" className={css.back}><ArrowLeft aria-hidden="true" /> All youth programs</Link>
                    <h1>{program.title}</h1>
                    {program.short_description && <p>{program.short_description}</p>}
                    {program.badge && <span className={css.badge}><Badge aria-hidden="true" />{program.badge}</span>}
                    <a href="#join" className={css.jump}>Ask to join</a>
                </div>
            </header>

            <div className={css.body}>
                <section className={css.facts}>
                    {sessions.length > 0 && (
                        <>
                            <h2>When we meet</h2>
                            {weekly && (
                                <div className={css.week} aria-hidden="true">
                                    {WEEK.map(day => <span key={day} data-on={days.includes(day)}>{day[0]}</span>)}
                                </div>
                            )}
                            <ul className={css.sessions}>
                                {sessions.map((s, i) => (
                                    <li key={i}>
                                        <strong>{[s.day, s.time].filter(Boolean).join(', ')}</strong>
                                        {s.title && <span>{s.title}</span>}
                                        {s.description && <p>{s.description}</p>}
                                    </li>
                                ))}
                            </ul>
                        </>
                    )}
                    {audience.length > 0 && (
                        <>
                            <h2>Who can come</h2>
                            <ul className={css.ticks}>
                                {audience.map((a, i) => <li key={i}><Check aria-hidden="true" />{a}</li>)}
                            </ul>
                        </>
                    )}
                </section>

                <div className={css.story}>
                    {photo && <img src={photo} alt="" className={css.photo} />}
                    {program.long_description && <p className={css.about}>{program.long_description}</p>}

                    {activities.length > 0 && (
                        <section>
                            <h2>What you will do</h2>
                            <ul className={css.activities}>
                                {activities.map((it, i) => {
                                    const Icon = iconFor(it.icon)
                                    return (
                                        <li key={i}>
                                            <Icon aria-hidden="true" />
                                            <h3>{it.title}</h3>
                                            {it.description && <p>{it.description}</p>}
                                        </li>
                                    )
                                })}
                            </ul>
                        </section>
                    )}

                    {outcomes.length > 0 && (
                        <section>
                            <h2>What you will leave with</h2>
                            <ul className={css.ticks}>
                                {outcomes.map((o, i) => <li key={i}><Check aria-hidden="true" />{o}</li>)}
                            </ul>
                        </section>
                    )}

                    {(program.leader_name || program.leader_bio) && (
                        <section>
                            <h2>Who leads it</h2>
                            <div className={css.leader}>
                                {program.leader_photo_url && <img src={program.leader_photo_url} alt="" />}
                                <div>
                                    {program.leader_name && <h3>{program.leader_name}</h3>}
                                    {program.leader_role && <p>{program.leader_role}</p>}
                                    {program.leader_bio && <p>{program.leader_bio}</p>}
                                </div>
                            </div>
                        </section>
                    )}
                </div>

                <div className={css.join} id="join">
                    <JoinForm
                        service={program.service_request_label || `Youth :: ${program.title}`}
                        to={program.title}
                        page={`/youth/${program.slug}/dashboard`}
                        heading={program.join_cta_text || 'Ask to join'}
                        questions={QUESTIONS}
                        closed={!program.registration_open}
                    />
                </div>
            </div>
        </div>
    )
}
