'use client'

import React, { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { ABOUT, type TownData } from '@/lib/aboutPage'
import { makeTown, type Town } from './town'
import css from './about.module.css'

/** How many homes are lit at a chapter. The sun rises on the last one. */
function lightAt(chapter: number, chapters: number): [lit: number, dawn: number] {
    if (!chapter) return [0, 0]
    if (chapter === chapters) return [1, 1]
    return [chapters > 2 ? 0.12 + 0.88 * ((chapter - 1) / (chapters - 2)) ** 1.25 : 0.5, 0]
}

/** The opening of the About page: the church's story, told by a town that lights up as you scroll. */
export default function AboutTown({ data }: { data: TownData }) {
    const words = { ...ABOUT['about-town'], ...data }
    const chapters = words.chapters ?? []
    const section = useRef<HTMLElement>(null)
    const steps = useRef<HTMLDivElement>(null)
    const canvas = useRef<HTMLCanvasElement>(null)
    const town = useRef<Town | null>(null)
    const [at, setAt] = useState(0)
    const count = chapters.length

    useEffect(() => {
        town.current = makeTown(canvas.current!)
        canvas.current!.dataset.ready = 'true'
        return () => town.current?.stop()
    }, [])

    useEffect(() => { town.current?.show(...lightAt(at, count)) }, [at, count])

    useEffect(() => {
        if (!count) return
        const look = () => {
            const passed = -section.current!.getBoundingClientRect().top / (steps.current!.offsetHeight / count)
            setAt(Math.min(count, Math.max(0, Math.floor(passed + 0.62))))
        }
        look()
        addEventListener('scroll', look, { passive: true })
        addEventListener('resize', look)
        return () => { removeEventListener('scroll', look); removeEventListener('resize', look) }
    }, [count])

    const go = (chapter: number) => window.scrollTo({
        top: window.scrollY + section.current!.getBoundingClientRect().top + (chapter ? (steps.current!.offsetHeight / count) * (chapter - 0.35) : 0),
        behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
    })

    return (
        <section ref={section} className={css.night}>
            <div className={css.stage}>
                <canvas ref={canvas} aria-hidden="true" />
                <div className={`${css.inner} ${css.words}`}>
                    {/* A keyboard can still reach these links from further down the story. */}
                    <div className={css.say} data-on={at === 0 || undefined} onFocus={() => { if (at) go(0) }}>
                        <h1>{words.title_1} <span>{words.title_2}</span></h1>
                        <p>{words.text}</p>
                        <div className={css.row}>
                            {words.button_text && words.button_link && <Link href={words.button_link} className={`${css.button} ${css.gold}`}>{words.button_text}</Link>}
                            {words.story_text && count > 0 && <button type="button" onClick={() => go(1)} className={`${css.button} ${css.line}`}>{words.story_text}</button>}
                        </div>
                    </div>
                    {chapters.map((chapter, i) => (
                        <div key={i} className={css.say} data-on={at === i + 1 || undefined}>
                            <h2>{chapter.title}</h2>
                            {chapter.when && <p className={css.when}>{chapter.when}</p>}
                            <p>{chapter.text}</p>
                        </div>
                    ))}
                    <nav className={css.panes} data-on={at > 0 || undefined} aria-label="Our story">
                        {chapters.map((chapter, i) => (
                            <button key={i} type="button" onClick={() => go(i + 1)} aria-label={chapter.title} aria-current={at === i + 1 ? 'step' : undefined} data-lit={i < at || undefined}>
                                <svg viewBox="0 0 24 30" fill="none" strokeWidth="1.6" aria-hidden="true"><rect x="1" y="1" width="22" height="28" rx="1.5" /><path d="M12 1v28M1 13h22" /></svg>
                            </button>
                        ))}
                    </nav>
                </div>
            </div>
            <div ref={steps} style={{ height: `${count * 82}svh` }} aria-hidden="true" />
        </section>
    )
}
