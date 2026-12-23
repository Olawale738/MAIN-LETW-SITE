'use client'
import React, { useEffect, useLayoutEffect, useRef } from 'react'
import { lightBeams } from './lightBeams'
import styles from './LightStatement.module.css'

const SPACING = -0.04 // em, as .words in the stylesheet

/** Roughly how many ems a line takes in Satoshi Black. Refined once measured. */
function guessWidth(line: string): number {
    let em = 0
    for (const c of line) {
        em += SPACING + (c === ' ' ? 0.24 : /[iljI.,:;!|'\u2019]/.test(c) ? 0.29 : /[frt]/.test(c) ? 0.41 : /[mwMW]/.test(c) ? 0.93 : /[A-Z]/.test(c) ? 0.71 : 0.6)
    }
    return em
}

/** Splits words over `count` lines so that the longest line is as short as possible. */
function splitLines(text: string, count: number): string[] {
    const words = text.trim().split(/\s+/)
    const best = (from: number, left: number): string[] => {
        const rest = words.slice(from).join(' ')
        if (left <= 1 || words.length - from <= 1) return [rest]
        let winner = [rest], size = guessWidth(rest)
        for (let to = from + 1; to < words.length; to++) {
            const lines = [words.slice(from, to).join(' '), ...best(to, left - 1)]
            const longest = Math.max(...lines.map(guessWidth))
            if (longest < size) { winner = lines; size = longest }
        }
        return winner
    }
    return best(0, count)
}

/** Works out each line's true width in ems, whatever size it is shown at. */
function measureLines(section: HTMLElement) {
    const pen = document.createElement('canvas').getContext('2d')
    if (!pen) return
    section.querySelectorAll<HTMLElement>('[data-words]').forEach(words => {
        const text = words.firstChild
        if (!words.offsetParent || !(text instanceof Text) || !text.length) return
        const style = getComputedStyle(words)
        const range = document.createRange()
        range.selectNodeContents(text)
        pen.font = `${style.fontWeight} 100px ${style.fontFamily}`
        const first = pen.measureText(text.data[0]), final = pen.measureText(text.data[text.length - 1])
        const before = -first.actualBoundingBoxLeft / 100
        const after = (final.width - final.actualBoundingBoxRight) / 100
        const em = range.getBoundingClientRect().width / parseFloat(style.fontSize) - SPACING - before - after
        if (!(em > 0)) return
        words.parentElement?.style.setProperty('--em', em.toFixed(4))
        words.parentElement?.style.setProperty('--lead', before.toFixed(4))
    })
}

/** Lets the paragraph line up on both sides, but only if that leaves no gaps. */
function alignText(paragraph: HTMLElement) {
    delete paragraph.dataset.flush
    const width = paragraph.clientWidth
    if (width < 800) return
    paragraph.style.textWrap = 'wrap'
    const range = document.createRange()
    range.selectNodeContents(paragraph)
    const rects = [...range.getClientRects()]
    paragraph.style.textWrap = ''
    if (rects.length > 1 && rects[rects.length - 1].width > width * 0.82) paragraph.dataset.flush = ''
}

/** A few big words with light streaming from behind them, and one paragraph. */
export default function LightStatement({ lead = '', text }: { lead?: string; text?: string }) {
    const section = useRef<HTMLElement>(null)
    const canvas = useRef<HTMLCanvasElement>(null)
    const paragraph = useRef<HTMLParagraphElement>(null)

    useLayoutEffect(() => {
        const el = section.current
        if (!el) return
        let current = true
        const fit = () => {
            if (!current) return
            measureLines(el)
            if (paragraph.current) alignText(paragraph.current)
        }
        fit()
        document.fonts.ready.then(fit)
        let width = el.clientWidth
        const resized = new ResizeObserver(() => {
            if (el.clientWidth === width) return
            width = el.clientWidth
            fit()
        })
        resized.observe(el)
        return () => { current = false; resized.disconnect() }
    }, [lead, text])

    useEffect(() => {
        const calm = window.matchMedia('(prefers-reduced-motion: reduce)')
        let stop: (() => void) | undefined
        const start = () => {
            stop?.()
            if (section.current && canvas.current) stop = lightBeams(section.current, canvas.current, calm.matches)
        }
        start()
        calm.addEventListener('change', start)
        return () => { calm.removeEventListener('change', start); stop?.() }
    }, [lead, text])

    const lines = (count: number) => splitLines(lead, count).map((line, i) => (
        <span key={`${i}-${line}`} className={styles.line} style={{ '--em': guessWidth(line).toFixed(3) } as React.CSSProperties}>
            <span data-words="" className={styles.words}>{line}</span>
        </span>
    ))
    const length = lead.trim().length

    return (
        <section ref={section} className={styles.section}>
            <canvas ref={canvas} aria-hidden="true" className={styles.canvas} />
            <div className={styles.inner}>
                <div className={styles.box}>
                    {length > 0 && (
                        <h2 className={styles.heading}>
                            <span className="sr-only">{lead}</span>
                            <span aria-hidden="true" className={styles.wide}>{lines(Math.min(4, Math.max(1, Math.round(length / 13))))}</span>
                            <span aria-hidden="true" className={styles.narrow}>{lines(Math.min(6, Math.max(1, Math.round(length / 8.5))))}</span>
                        </h2>
                    )}
                    {text && <p ref={paragraph} className={styles.text}>{text}</p>}
                </div>
            </div>
        </section>
    )
}
