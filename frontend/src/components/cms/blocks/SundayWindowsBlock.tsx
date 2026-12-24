import React from 'react'
import Link from 'next/link'
import { SUNDAY_WINDOWS, type SundayWindowsData } from '@/lib/sundayBlocks'
import WindowPhoto from './WindowPhoto'
import css from './SundayWindowsBlock.module.css'

/** The light around each window, from left to right. */
const LIGHT = [css.sunrise, css.sky, css.violet]

/** What a Sunday is like, told by photos in three church windows. */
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
                    {LIGHT.map((light, i) => windows[i] && (
                        <div key={light} className={`${css.window} ${light}`}>
                            <div className={css.glass}><WindowPhoto photo={windows[i]} place={i} /></div>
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
