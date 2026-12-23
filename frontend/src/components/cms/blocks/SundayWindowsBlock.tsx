import React from 'react'
import Link from 'next/link'
import { SUNDAY_WINDOWS, type SundayWindowsData } from '@/lib/sundayBlocks'
import css from './SundayWindowsBlock.module.css'

/** The glass itself, in the order the windows stand. */
const GLASS = [
    { src: '/windows/worship.svg', height: 538, light: css.sunrise },
    { src: '/windows/word.svg', height: 608, light: css.sky },
    { src: '/windows/children.svg', height: 538, light: css.violet },
]

/** What a Sunday is like, told by three church windows with the light coming through. */
export default function SundayWindowsBlock({ data }: { data: SundayWindowsData }) {
    const { title, text, windows = SUNDAY_WINDOWS.windows ?? [] } = data

    return (
        <section className={css.section}>
            <div className={css.inner}>
                <div className={css.head}>
                    {title && <h2 className={css.title}>{title}</h2>}
                    {text && <p className={css.intro}>{text}</p>}
                </div>
                <div className={css.row}>
                    {GLASS.map((glass, i) => windows[i] && (
                        <div key={glass.src} className={`${css.window} ${glass.light}`}>
                            {/* Decoration: the words underneath say what each window means. */}
                            <img src={glass.src} width={316} height={glass.height} alt="" className={css.glass} />
                            <div className={css.words}>
                                <h3 className={css.name}>{windows[i].title}</h3>
                                <p className={css.text}>{windows[i].text}</p>
                                {windows[i].link && windows[i].link_text && (
                                    <Link href={windows[i].link} className={css.link}>{windows[i].link_text}</Link>
                                )}
                            </div>
                        </div>
                    ))}
                </div>
            </div>
        </section>
    )
}
