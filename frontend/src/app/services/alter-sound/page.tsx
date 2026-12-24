import React from 'react'
import type { Metadata } from 'next'
import Link from 'next/link'
import HearUs from '@/components/alter-sound/HearUs'
import JoinChoir from '@/components/alter-sound/JoinChoir'
import SoundWave from '@/components/alter-sound/SoundWave'
import css from '@/components/alter-sound/alterSound.module.css'
import OwnPhoto from '@/components/shared/OwnPhoto'
import ServiceAnnouncements from '@/components/shared/ServiceAnnouncements'
import { CHOIR_PHOTO, type AlterSoundPhotos } from '@/lib/alterSoundPage'
import { savedContent } from '@/lib/savedContent'

export const revalidate = 300

export const metadata: Metadata = {
    title: 'Alter Sound | Light Encounter Tabernacle',
    description: 'The choir and musicians of Light Encounter Tabernacle. Hear us, see how a singer grows here, and ask to join.',
}

// Each sound has its own shape. x runs from 0 to 1 along the line.
const uneven = (i: number) => 0.82 + 0.18 * Math.sin(i * 2.4)
const peak = (x: number, at: number, width: number) => Math.exp(-(((x - at) / width) ** 2))

const SOUNDS: { name: string; text: string; shape: (x: number, i: number) => number }[] = [
    { name: 'Worship', text: 'We sing to honour God and to welcome His presence among us.', shape: (x, i) => Math.sin(Math.PI * x) ** 1.1 * uneven(i) },
    { name: 'Prophetic', text: 'Songs the Holy Spirit gives us in the moment.', shape: x => 0.9 * peak(x, 0.62, 0.055) + 0.32 * peak(x, 0.74, 0.05) },
    { name: 'Healing', text: 'Songs that bring comfort, freedom and rest.', shape: x => 0.2 + 0.17 * Math.sin(x * Math.PI * 6 - 1.5) },
    { name: 'Missional', text: 'Songs that carry the good news to the nations.', shape: (x, i) => (0.07 + 0.93 * x ** 1.7) * uneven(i) },
]

const BARS = 44
const heights = (shape: (x: number, i: number) => number) =>
    Array.from({ length: BARS }, (_, i) => Math.round(Math.min(1, Math.max(0.06, shape(i / (BARS - 1), i))) * 100))

const STEPS = [
    { name: 'Give your heart', text: 'We begin with prayer and a clean heart before God.' },
    { name: 'Train your voice', text: 'Build your voice, or your skill on your instrument.' },
    { name: 'Learn to listen', text: 'Grow in hearing the Holy Spirit as you sing.' },
    { name: 'Sing as one', text: 'Many voices and instruments, one sound.' },
    { name: 'Release the sound', text: 'Lead the whole church into worship.' },
]

export default async function AlterSoundPage() {
    const photos: AlterSoundPhotos = await savedContent('alter-sound-page')

    return (
        <div className={css.page}>
            <section className={css.hero}>
                <SoundWave photo={photos.hero} />
                <div className={css.inner}>
                    <h1 className={css.title}>Alter<br />Sound</h1>
                    <div className={css.say}>
                        <p>We are the choir and musicians of LETW. We sing to God, and we help the whole church sing with us.</p>
                        <a href="#join" className={css.button}>Join the choir</a>
                    </div>
                </div>
            </section>

            <div className={css.news}><ServiceAnnouncements serviceName="Choir" quiet /></div>

            <section className={css.why}>
                <div className={css.inner}>
                    <h2 className={css.heading}>This is not a performance</h2>
                    <p>We do not sing for applause. Every voice and every instrument is an offering to God, and our work is to make room for people to meet Him.</p>
                </div>
                <OwnPhoto photo={photos.choir} first={CHOIR_PHOTO} className={css.choir} />
            </section>

            <section className={css.sounds}>
                <div className={css.inner}>
                    <h2 className={css.heading}>Four sounds we carry</h2>
                    <ul>
                        {SOUNDS.map(sound => (
                            <li key={sound.name}>
                                <h3>{sound.name}</h3>
                                <div className={css.line} aria-hidden="true">
                                    {heights(sound.shape).map((h, i) => <i key={i} style={{ height: `${h}%` }} />)}
                                </div>
                                <p>{sound.text}</p>
                            </li>
                        ))}
                    </ul>
                </div>
            </section>

            <section className={css.steps}>
                <div className={css.inner}>
                    <div className={css.stepsTop}>
                        <h2 className={css.heading}>How a singer grows here</h2>
                        <p>You will rehearse, pray, go on worship retreats and serve with the team as you grow.</p>
                    </div>
                </div>
                <div className={css.stave}>
                    <ol className={css.inner}>
                        {STEPS.map((step, i) => (
                            <li key={step.name}>
                                <span className={`${css.note} ${i > 1 ? css.stemDown : ''}`} style={{ '--line': i } as React.CSSProperties} aria-hidden="true" />
                                <h3>{step.name}</h3>
                                <p>{step.text}</p>
                            </li>
                        ))}
                    </ol>
                </div>
            </section>

            <HearUs />

            <section className={css.join} id="join">
                <div className={css.inner}>
                    <div>
                        <h2 className={css.heading}>Bring your voice</h2>
                        <p>You do not need to be a professional. Tell us what you sing or play and we will write back to you.</p>
                    </div>
                    <JoinChoir />
                </div>
                <div className={`${css.inner} ${css.also}`}>
                    <p>Already in the choir? <Link href="/services/alter-sound/dashboard">Open the member portal</Link></p>
                    <p>Need prayer? <Link href="/prayer">Ask our prayer team</Link></p>
                </div>
            </section>
        </div>
    )
}
