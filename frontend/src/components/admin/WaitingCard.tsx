'use client'

import Link from 'next/link'
import { useEffect, useState } from 'react'
import { ChevronRight } from 'lucide-react'
import { waitingApi } from '@/lib/api'

/** The lists the church server counts (backend/routers/waiting.py). */
const LISTS: Record<string, string> = {
    '/admin/contact-messages': 'Contact messages and prayer requests',
    '/admin/intercessors': 'Live prayer line',
    '/admin/online-campus': 'Altar calls, raised hands and communion',
    '/admin/counselling': 'Counselling times',
    '/admin/life-events': 'Life events',
    '/admin/evangelism-signups': 'Evangelism sign-ups',
    '/admin/small-groups': 'People asking to join a small group',
    '/admin/decisions': 'Testimonies to read and approve',
    '/admin/theology-admissions': 'Theology School applications',
    '/admin/marriage-prep': 'Couples without a counsellor',
    '/admin/sanctuary': 'Hall bookings',
}

/** Everyone who has asked the church for something and has no answer yet. */
export default function WaitingCard() {
    const [counts, setCounts] = useState<Record<string, number>>({})
    useEffect(() => { waitingApi.counts().then(setCounts).catch(() => { /* the rest of the page still works */ }) }, [])

    const lists = Object.entries(LISTS).filter(([href]) => counts[href])
    if (!lists.length) return null

    return (
        <section aria-labelledby="waiting-title" className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5 sm:p-6">
            <h2 id="waiting-title" className="text-lg font-black text-[#140152]">People waiting for an answer</h2>
            <ul className="mt-4 grid sm:grid-cols-2 xl:grid-cols-3 gap-3">
                {lists.map(([href, title]) => (
                    <li key={href}>
                        <Link href={href} className="flex h-full items-center gap-3 rounded-xl border border-gray-200 px-4 py-3 text-sm font-semibold text-[#140152] transition-colors hover:border-[#140152]/40 hover:bg-gray-50">
                            <span className="grid h-8 min-w-8 shrink-0 place-items-center rounded-full bg-[#140152] px-2 text-sm font-black text-white">{counts[href]}</span>
                            <span className="flex-1">{title}</span>
                            <ChevronRight aria-hidden className="h-4 w-4 shrink-0 text-gray-400" />
                        </Link>
                    </li>
                ))}
            </ul>
        </section>
    )
}
