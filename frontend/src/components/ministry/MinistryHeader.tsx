import React from 'react'
import Link from 'next/link'
import OwnPhoto from '@/components/shared/OwnPhoto'
import { MINISTRY_PHOTOS, type Ministry, type MinistryPhotos } from '@/lib/ministryPages'
import css from './ministry.module.css'

interface Props {
    ministry: Ministry
    title: string
    text: string
    button: string
    /** Where the form is on the page. */
    to?: string
    /** Where members go, and what the link says. */
    members: string
    membersText?: string
    photos: MinistryPhotos
}

export default function MinistryHeader({ ministry, title, text, button, to = '#join', members, membersText = 'I am already a member', photos }: Props) {
    return (
        <header className={css.top}>
            <OwnPhoto photo={photos[ministry]} first={MINISTRY_PHOTOS[ministry]} eager className={css.photo} />
            <div className={css.wrap}>
                <h1>{title}</h1>
                <p>{text}</p>
                <div className={css.go}>
                    <a href={to}>{button}</a>
                    <Link href={members}>{membersText}</Link>
                </div>
            </div>
        </header>
    )
}
