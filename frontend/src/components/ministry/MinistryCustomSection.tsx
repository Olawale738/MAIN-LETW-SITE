import React from 'react'
import css from './ministry.module.css'

/** Where a section added in Admin goes on /men and /women. The other names are
 *  from the first version of those pages; anything saved with them still shows. */
export type CustomSectionPosition = 'after_hero' | 'after_join' | 'before_footer'
    | 'after_carousel' | 'after_pillars' | 'after_programs' | 'after_scripture'

export type CustomSectionKind = 'text' | 'scripture' | 'cards' | 'cta'

export interface CustomSection {
    id?: string
    position: CustomSectionPosition
    kind: CustomSectionKind
    bg?: 'white' | 'tint' | 'dark'
    eyebrow?: string
    heading?: string
    subtitle?: string
    body?: string
    /** For a verse. */
    reference?: string
    /** For a button. */
    button_text?: string
    button_link?: string
    /** For cards. */
    items?: { icon?: string; title?: string; desc?: string }[]
}

export const SPOTS = {
    after_hero: 'Under the photo at the top',
    after_join: 'After the form',
    before_footer: 'At the bottom of the page',
} as const
export type Spot = keyof typeof SPOTS

const OLD: Partial<Record<CustomSectionPosition, Spot>> = { after_carousel: 'after_hero', after_programs: 'after_join', after_pillars: 'before_footer', after_scripture: 'before_footer' }
export const spotFor = (position: CustomSectionPosition): Spot => OLD[position] ?? (position as Spot)

function Section({ section: s }: { section: CustomSection }) {
    const cards = (s.items ?? []).filter(i => i.title || i.desc)
    if (![s.heading, s.subtitle, s.body, s.button_link && s.button_text].some(Boolean) && !cards.length) return null
    return (
        <section className={`${css.wrap} ${css.extra}`}>
            <div data-bg={s.bg ?? 'white'}>
                {s.heading && <h2>{s.heading}</h2>}
                {s.subtitle && <p>{s.subtitle}</p>}
                {s.body && <p data-verse={s.kind === 'scripture' || undefined}>{s.body}</p>}
                {s.kind === 'scripture' && s.reference && <cite>{s.reference}</cite>}
                {s.kind === 'cards' && cards.length > 0 && (
                    <ul>{cards.map((c, i) => <li key={i}>{c.title && <h3>{c.title}</h3>}{c.desc && <p>{c.desc}</p>}</li>)}</ul>
                )}
                {s.kind === 'cta' && s.button_text && s.button_link && <a href={s.button_link}>{s.button_text}</a>}
            </div>
        </section>
    )
}

export function CustomSectionsAt({ sections, spot }: { sections: unknown; spot: Spot }) {
    if (!Array.isArray(sections)) return null
    return <>{(sections as CustomSection[]).filter(s => s && spotFor(s.position) === spot).map((s, i) => <Section key={s.id || i} section={s} />)}</>
}
