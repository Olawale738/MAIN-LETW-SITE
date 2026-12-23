import React from 'react'
import Link from 'next/link'
import styles from './NightBanner.module.css'

interface Props {
    title: string
    text: string
    /** Where the text comes from, such as a Bible reference. */
    source?: string
    cta: { href: string; label: string }
    /** A sunrise instead of the Christmas star. */
    dawn?: boolean
}

export default function NightBanner({ title, text, source, cta, dawn }: Props) {
    return (
        <section className={`${styles.banner} ${dawn ? styles.dawn : ''}`}>
            <div className={styles.sky} />
            {!dawn && <ChristmasStar />}
            <div className={styles.inner}>
                <h2 className={styles.title}>{title}</h2>
                <div className={styles.row}>
                    <p className={styles.text}>{text}{source && <> <span className={styles.source}>{source}</span></>}</p>
                    <Link href={cta.href} className={styles.button}>{cta.label}</Link>
                </div>
            </div>
        </section>
    )
}

function ChristmasStar() {
    return (
        <svg className={styles.star} viewBox="0 0 400 400" aria-hidden="true">
            <defs>
                <radialGradient id="star-halo">
                    <stop offset="0" stopColor="#ffe9a8" stopOpacity=".75" />
                    <stop offset=".18" stopColor="#f5bb00" stopOpacity=".26" />
                    <stop offset=".5" stopColor="#7a5cff" stopOpacity=".16" />
                    <stop offset="1" stopColor="#7a5cff" stopOpacity="0" />
                </radialGradient>
                <linearGradient id="star-tall" x1="0" x2="0" y1="0" y2="1">
                    <stop offset="0" stopColor="#fff3c9" stopOpacity="0" />
                    <stop offset=".32" stopColor="#fffdf5" />
                    <stop offset="1" stopColor="#f5bb00" stopOpacity="0" />
                </linearGradient>
                <linearGradient id="star-wide">
                    <stop offset="0" stopColor="#f5bb00" stopOpacity="0" />
                    <stop offset=".5" stopColor="#fffdf5" />
                    <stop offset="1" stopColor="#f5bb00" stopOpacity="0" />
                </linearGradient>
                <linearGradient id="star-beam" x1="0" x2="0" y1="0" y2="1">
                    <stop offset="0" stopColor="#ffe9a8" stopOpacity=".34" />
                    <stop offset="1" stopColor="#8a6cff" stopOpacity="0" />
                </linearGradient>
            </defs>
            <polygon points="200,150 90,420 310,420" fill="url(#star-beam)" opacity=".55" />
            <circle cx="200" cy="150" r="190" fill="url(#star-halo)" />
            <polygon points="200,20 205.5,150 200,420 194.5,150" fill="url(#star-tall)" />
            <polygon points="70,150 200,145.5 330,150 200,154.5" fill="url(#star-wide)" />
            <g transform="rotate(45 200 150)" opacity=".8" fill="url(#star-wide)">
                <polygon points="150,150 200,147 250,150 200,153" />
                <polygon points="200,100 203,150 200,200 197,150" />
            </g>
            <circle cx="200" cy="150" r="7" fill="#fff" />
        </svg>
    )
}
