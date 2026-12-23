'use client'

import { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import { AlertCircle, Check, Loader2, MailOpen, Reply, RotateCcw, Trash2 } from 'lucide-react'
import { contactApi, type ContactMessage, type ContactStatus } from '@/lib/api'
import { longDate } from '@/lib/sundays'

const TABS: { status: ContactStatus; label: string; empty: string }[] = [
    { status: 'new', label: 'New', empty: 'No new messages. Anything sent from the Contact and Prayer Request pages appears here.' },
    { status: 'answered', label: 'Answered', empty: 'Messages you mark as answered are kept here.' },
    { status: 'spam', label: 'Spam', empty: 'Nothing here. Messages from robots are held here and never emailed to you.' },
]

const button = 'inline-flex items-center gap-1.5 rounded-lg border px-3.5 py-2 text-sm font-bold'

export default function ContactMessagesPage() {
    const [status, setStatus] = useState<ContactStatus>('new')
    const [data, setData] = useState<{ status: ContactStatus; items: ContactMessage[]; counts: Partial<Record<ContactStatus, number>> } | null>(null)
    const [error, setError] = useState('')

    const load = useCallback(() => contactApi.adminList(status)
        .then(r => { setData({ status, ...r }); setError('') })
        .catch(e => setError((e as Error).message)), [status])

    useEffect(() => { load() }, [load])

    const act = (work: Promise<unknown>) => work.then(load).catch(e => setError((e as Error).message))

    const remove = (m: ContactMessage) => {
        if (confirm(`Delete the message from ${m.name}? This cannot be undone.`)) act(contactApi.adminDelete(m.id))
    }

    const tab = TABS.find(t => t.status === status)!
    const loading = !error && data?.status !== status

    return (
        <div className="mx-auto max-w-4xl p-4 pb-20 sm:p-6">
            <h1 className="text-3xl font-black text-[#140152]">Contact messages</h1>
            <p className="mt-1 text-sm text-gray-600">Messages, visits and prayer requests from the website. A copy goes to the church email, and prayer requests also go to everyone in the <Link href="/admin/intercessors" className="font-bold text-[#140152] underline underline-offset-4">Live Prayer Center</Link>.</p>

            <div className="mt-6 flex gap-2">
                {TABS.map(t => (
                    <button key={t.status} onClick={() => setStatus(t.status)} aria-pressed={t.status === status}
                        className={`rounded-full px-4 py-2 text-sm font-bold ${t.status === status ? 'bg-[#140152] text-white' : 'bg-white text-[#140152] shadow-sm hover:bg-gray-50'}`}>
                        {t.label}{data?.counts[t.status] ? ` (${data.counts[t.status]})` : ''}
                    </button>
                ))}
            </div>

            {error && (
                <p role="alert" className="mt-4 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800">
                    <AlertCircle className="h-5 w-5 shrink-0" /> {error}
                </p>
            )}

            {loading ? <Loader2 className="mx-auto mt-20 h-10 w-10 animate-spin text-[#140152]" /> : (
                <ul className="mt-5 space-y-4">
                    {data?.items.length === 0 && (
                        <li className="rounded-2xl border border-gray-200 bg-white px-6 py-14 text-center text-gray-600">
                            <MailOpen className="mx-auto mb-3 h-8 w-8 text-gray-400" />{tab.empty}
                        </li>
                    )}
                    {data?.items.map(m => {
                        const topic = m.kind === 'visit' ? 'Your visit to Light Encounter Tabernacle'
                            : m.kind === 'prayer' ? 'Your prayer request' : `Re: ${m.subject || 'Your message'}`
                        return (
                            <li key={m.id} className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
                                <div className="flex flex-wrap items-baseline justify-between gap-x-4">
                                    <p className="text-lg font-black text-[#140152]">{m.name}</p>
                                    <time className="text-sm text-gray-600">
                                        {new Date(`${m.created_at}Z`).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' })}
                                    </time>
                                </div>
                                <p className="break-all text-sm text-gray-600">{m.email}</p>
                                <p className="mt-3 font-bold text-[#140152]">
                                    {m.kind === 'visit' && m.visit_date
                                        ? `Coming on ${longDate(m.visit_date)}, ${m.party_size && m.party_size > 1 ? `${m.party_size} people` : '1 person'}`
                                        : m.kind === 'prayer' ? 'Prayer request' : m.subject}
                                </p>
                                {m.message && <p className="mt-1 whitespace-pre-wrap break-words leading-relaxed text-gray-800">{m.message}</p>}
                                {!m.emailed && m.status === 'new' && (
                                    <p className="mt-3 text-sm font-medium text-amber-800">The email copy of this did not go out, so it is only here.</p>
                                )}
                                <div className="mt-4 flex flex-wrap gap-2">
                                    <a href={`mailto:${m.email}?subject=${encodeURIComponent(topic)}`} className={`${button} border-[#140152] bg-[#140152] text-white hover:bg-[#2a0f8f]`}>
                                        <Reply className="h-4 w-4" /> Reply
                                    </a>
                                    {m.status === 'new' ? (
                                        <button onClick={() => act(contactApi.adminSetStatus(m.id, 'answered'))} className={`${button} border-gray-300 text-[#140152] hover:bg-gray-50`}>
                                            <Check className="h-4 w-4" /> Mark as answered
                                        </button>
                                    ) : (
                                        <button onClick={() => act(contactApi.adminSetStatus(m.id, 'new'))} className={`${button} border-gray-300 text-[#140152] hover:bg-gray-50`}>
                                            <RotateCcw className="h-4 w-4" /> {m.status === 'spam' ? 'Not spam' : 'Move back to New'}
                                        </button>
                                    )}
                                    <button onClick={() => remove(m)} className={`${button} border-red-200 text-red-700 hover:bg-red-50`}>
                                        <Trash2 className="h-4 w-4" /> Delete
                                    </button>
                                </div>
                            </li>
                        )
                    })}
                </ul>
            )}
        </div>
    )
}
