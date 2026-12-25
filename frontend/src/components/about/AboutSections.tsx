import React from 'react'
import Link from 'next/link'
import OwnPhoto from '@/components/shared/OwnPhoto'
import {
    ABOUT, FOUNDER_PHOTO, TOGETHER_PHOTO,
    type BeliefsData, type ComeData, type FounderData, type TogetherData, type ValuesData, type WhyData,
} from '@/lib/aboutPage'
import css from './about.module.css'

/** The founder's own photo has a sunrise behind him, so the section takes its colours. */
export function AboutFounder({ data }: { data: FounderData }) {
    const { quote, name, role, bio, ...photo } = { ...ABOUT['about-founder'], ...data }
    return (
        <section className={css.founder}>
            <div className={css.inner}>
                <OwnPhoto photo={photo} first={FOUNDER_PHOTO} className={css.portrait} />
                <div className={css.founderText}>
                    <blockquote>{`\u201c${quote}\u201d`}</blockquote>
                    <h2>{name}</h2>
                    <p>{role}</p>
                    <p>{bio}</p>
                </div>
            </div>
        </section>
    )
}

export function AboutWhy({ data }: { data: WhyData }) {
    const { title, rows = [], closing } = { ...ABOUT['about-why'], ...data }
    return (
        <section className={css.why}>
            <div className={css.inner}>
                <h2>{title}</h2>
                <dl>
                    {rows.map((row, i) => <div key={i}><dt>{row.word}</dt> <dd>{row.text}</dd></div>)}
                </dl>
                <p>{closing}</p>
            </div>
        </section>
    )
}

export function AboutValues({ data }: { data: ValuesData }) {
    const { title, panes = [] } = { ...ABOUT['about-window'], ...data }
    return (
        <section className={css.values}>
            <div className={css.inner}>
                <div className={css.card}>
                    <div className={css.cardTop}>
                        <h2>{title}</h2>
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src="/church-mark.png" alt="" width={288} height={245} loading="lazy" />
                    </div>
                    <ul>
                        {panes.map((value, i) => (
                            <li key={i}>
                                <h3>{value.title}</h3>
                                <p>{value.text}</p>
                            </li>
                        ))}
                    </ul>
                </div>
            </div>
        </section>
    )
}

export function AboutBeliefs({ data }: { data: BeliefsData }) {
    const { title, text, points = [] } = { ...ABOUT['about-beliefs'], ...data }
    return (
        <section className={css.faith} id="beliefs">
            <div className={css.inner}>
                <div className={css.faithTitle}>
                    <h2>{title}</h2>
                    {text && <p>{text}</p>}
                </div>
                <dl>
                    {points.map((point, i) => (
                        <div key={i}>
                            <dt>{point.title}</dt>
                            <dd>{point.text}{point.verse && <span>{point.verse}</span>}</dd>
                        </div>
                    ))}
                </dl>
            </div>
        </section>
    )
}

export function AboutTogether({ data }: { data: TogetherData }) {
    const { verse, reference, ...photo } = { ...ABOUT['about-together'], ...data }
    return (
        <section className={css.together}>
            <OwnPhoto photo={photo} first={TOGETHER_PHOTO} className={css.crowd} />
            <div className={css.inner}>
                <blockquote>{verse}<cite>{reference}</cite></blockquote>
            </div>
        </section>
    )
}

export function AboutCome({ data }: { data: ComeData }) {
    const { title, text, button_text, button_link, button2_text, button2_link } = { ...ABOUT['about-come'], ...data }
    return (
        <section className={css.come}>
            <div className={css.inner}>
                <h2>{title}</h2>
                <div>
                    <p>{text}</p>
                    <div className={css.row}>
                        {button_text && button_link && <Link href={button_link} className={css.button}>{button_text}</Link>}
                        {button2_text && button2_link && <Link href={button2_link} className={`${css.button} ${css.line}`}>{button2_text}</Link>}
                    </div>
                </div>
            </div>
        </section>
    )
}
