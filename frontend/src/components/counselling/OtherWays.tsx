'use client'

import React, { useEffect, useState } from 'react'
import Link from 'next/link'
import { counsellingApi } from '@/lib/api'
import css from './counselling.module.css'

const WAYS = [
    { name: 'Ask us to pray', text: 'Tell us what you are facing and we will pray with you.', href: '/prayer' },
    { name: 'Prepare for marriage', text: 'A course for couples getting ready to marry.', href: '/marriage-prep' },
    { name: 'Reach the office', text: 'A question about anything else in the church.', href: '/contact' },
]
const BOOK = { name: 'Pick your own time', text: 'See when a counsellor is free and choose a day.', href: '/counselling/book' }

/** Choosing a time is only offered while there are times to choose. */
export default function OtherWays() {
    const [open, setOpen] = useState(false)

    useEffect(() => {
        counsellingApi.slots(21).then(slots => setOpen(slots.length > 0)).catch(() => { /* leave it out */ })
    }, [])

    return (
        <ul>
            {(open ? [BOOK, ...WAYS] : WAYS).map(way => (
                <li key={way.href}>
                    <Link href={way.href} className={css.way}>
                        <strong>{way.name}</strong>
                        <span>{way.text}</span>
                    </Link>
                </li>
            ))}
        </ul>
    )
}
