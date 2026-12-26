import React from 'react'
import type { Metadata } from 'next'
import Image from 'next/image'
import Link from 'next/link'
import { ArrowUpRight } from 'lucide-react'
import MentoringSection from '@/components/bible/MentoringSection'
import JoinGroup from '@/components/bible-study/JoinGroup'
import MyProgress from '@/components/bible-study/MyProgress'
import StudyReader from '@/components/bible-study/StudyReader'
import css from '@/components/bible-study/bibleStudy.module.css'
import PageCmsOverlay from '@/components/cms/PageCmsOverlay'
import { groupsFrom, libraryFrom, meetsAt, studiesFrom, type LibraryItem } from '@/lib/bibleStudyPage'
import { passage } from '@/lib/passage'
import { verseForToday } from '@/lib/dailyVerses'
import { savedBibleStudy, savedThemes, savedVerse } from '@/lib/savedContent'

export const revalidate = 300

export const metadata: Metadata = {
    title: 'Bible Study | Light Encounter Tabernacle',
    description: 'Read this year\'s studies, answer the questions, and ask to join a Bible study group at Light Encounter Tabernacle.',
}

const WEEK = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']
const DAY = 864e5

function Links({ items }: { items: LibraryItem[] }) {
    return (
        <ul className={css.links}>
            {items.map(item => {
                const inside = <><strong>{item.title}</strong>{item.about && <span>{item.about}</span>}<ArrowUpRight aria-hidden="true" /></>
                return (
                    <li key={item.title + item.url}>
                        {item.url.startsWith('/')
                            ? <Link href={item.url}>{inside}</Link>
                            : <a href={item.url} target="_blank" rel="noopener noreferrer">{inside}</a>}
                    </li>
                )
            })}
        </ul>
    )
}

/** The Bible study page. The passage and its questions on the left; on the
 *  right, when we meet and how to join, rising into the header. */
export default async function BibleStudyPage() {
    const [settings, themes, verse] = await Promise.all([savedBibleStudy(), savedThemes(), savedVerse().catch(() => null)])
    const studies = await Promise.all(studiesFrom(settings).map(async s => ({ ...s, passage: await passage(s.reference) })))
    const groups = settings ? groupsFrom(settings) : []
    const { ours, tools } = libraryFrom(settings)
    const news = (settings?.session_notes ?? []).filter(n => n.title?.trim() || n.body?.trim())
    const figures = (settings?.impact_stats ?? []).filter(s => s.value?.trim() && s.label?.trim())

    const meets = meetsAt(settings)
    const days = WEEK.filter(day => [meets, ...groups.map(g => g.time)].some(t => t?.toLowerCase().includes(day.toLowerCase())))

    const now = new Date()
    const dayOfYear = Math.floor((Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()) - Date.UTC(now.getUTCFullYear(), 0, 1)) / DAY)
    const year = settings?.year_label?.trim() || String(now.getUTCFullYear())
    const week = year === String(now.getUTCFullYear()) ? Math.floor(dayOfYear / 7) + 1 : 0

    return (
        <div className={css.page}>
            <PageCmsOverlay slug="bible-study" position="top" />

            <header className={css.top}>
                <Image src="/services/grow.webp" alt="" width={680} height={1337} priority className={css.photo} />
                <div className={css.inner}>
                    <h1>Dig deeper into God&rsquo;s Word</h1>
                    <p>Every week we read a passage together, talk it over and pray. You are welcome, whether you are new to the Bible or know it well.</p>
                    <a href="#join" className={css.jump}>Join the study</a>
                    {figures.length > 0 && (
                        <dl className={css.figures}>
                            {figures.map(f => <div key={f.label}><dt>{f.label}</dt><dd>{f.value}</dd></div>)}
                        </dl>
                    )}
                </div>
            </header>

            <div className={css.body}>
                <div className={css.study}>
                    {news.length > 0 && (
                        <ul className={css.news}>
                            {news.map(n => <li key={n.id}><h3>{n.title}</h3><p>{n.body}</p></li>)}
                        </ul>
                    )}
                    <StudyReader studies={studies} />
                </div>

                <aside className={css.side}>
                    <section className={css.facts}>
                        <h2>When we meet</h2>
                        {days.length > 0 && (
                            <div className={css.week} aria-hidden="true">
                                {WEEK.map(day => <span key={day} data-on={days.includes(day)}>{day[0]}</span>)}
                            </div>
                        )}
                        <strong className={css.when}>{meets}</strong>
                        {groups.map(g => (
                            <div key={g.id} className={css.group}>
                                <h3>{g.name} group</h3>
                                <p>{[g.leader && `Led by ${g.leader}`, g.time !== meets && g.time, g.level].filter(Boolean).join('. ')}.</p>
                                {g.description && <p>{g.description}</p>}
                            </div>
                        ))}
                    </section>
                    <section id="join" className={css.join}><JoinGroup groups={groups} /></section>
                </aside>
            </div>

            {themes.length > 0 && (
                <section className={css.band}>
                    <div className={css.year}>
                        <h2>What we are studying in {year}</h2>
                        <ol style={{ '--parts': Math.min(themes.length, 4) } as React.CSSProperties}>
                            {themes.map(t => {
                                const here = week >= t.week_start && week <= t.week_end
                                return (
                                    <li key={t.id} aria-current={here || undefined}>
                                        <span>Weeks {t.week_start} to {t.week_end}{here && <b>Now</b>}</span>
                                        <h3>{t.title}</h3>
                                        {t.theme && t.theme !== t.title && <p className={css.ref}>{t.theme}</p>}
                                        {t.scripture && <p>{t.scripture}</p>}
                                        {t.description && <p>{t.description}</p>}
                                    </li>
                                )
                            })}
                        </ol>
                    </div>
                </section>
            )}

            <div id="mentoring" className={css.mentoring}><MentoringSection /></div>

            <section className={css.wide}>
                <h2>For your own study</h2>
                <div className={css.library}>
                    <div>
                        <h3>From the church</h3>
                        <Links items={[{ title: 'Daily reading plans', about: 'Read through the Bible a little each day', url: '/services/bible-reading' }, ...ours]} />
                    </div>
                    <div>
                        <h3>Helpful websites and apps</h3>
                        <Links items={tools} />
                    </div>
                </div>
            </section>

            <MyProgress today={verse ? { ref: verse.reference, text: verse.text } : verseForToday(now)} studies={studies.map(({ title, quiz }) => ({ title, outOf: quiz.length }))} />

            <PageCmsOverlay slug="bible-study" position="bottom" />
        </div>
    )
}
