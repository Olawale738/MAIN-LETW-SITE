import React from 'react'
import { Check } from 'lucide-react'
import css from './ministry.module.css'

interface Props {
    heading: string
    points: { title: string; desc: string }[]
    steps?: boolean
    /** Short things that are true, each with a tick. */
    facts?: string[]
    factsHeading?: string
    verse?: { text: string; ref: string }
}

/** One navy card: a heading, a few short points and, if there is one, a verse. */
export default function OneCard({ heading, points, steps, facts = [], factsHeading, verse }: Props) {
    const List = steps ? 'ol' : 'ul'
    return (
        <section className={css.wrap}>
            <div className={css.card}>
                <h2>{heading}</h2>
                {points.length > 0 && (
                    <List style={{ '--parts': Math.min(points.length, 4) } as React.CSSProperties}>
                        {points.map(p => <li key={p.title}><h3>{p.title}</h3><p>{p.desc}</p></li>)}
                    </List>
                )}
                {facts.length > 0 && (
                    <div className={css.facts}>
                        {factsHeading && <h3>{factsHeading}</h3>}
                        <ul>{facts.map(f => <li key={f}><Check aria-hidden="true" />{f}</li>)}</ul>
                    </div>
                )}
                {verse?.text && <blockquote>{verse.text}<cite>{verse.ref}</cite></blockquote>}
            </div>
        </section>
    )
}
