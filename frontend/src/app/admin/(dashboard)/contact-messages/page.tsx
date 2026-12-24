'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { AlertCircle, Check, Loader2, MailOpen, Reply, RotateCcw, Send, Trash2 } from 'lucide-react'
import { CHURCH_EMAIL } from '@/components/contact/ContactForm'
import { ApiError, contactApi, type ContactMessage, type ContactStatus } from '@/lib/api'
import { longDate } from '@/lib/sundays'

const TABS: { status: ContactStatus; label: string; empty: string }[] = [
    { status: 'new', label: 'New', empty: 'No new messages. Anything sent from the Contact, Prayer Request, Volunteer and Alter Sound pages appears here.' },
    { status: 'answered', label: 'Answered', empty: 'Messages you have replied to or marked as answered are kept here.' },
    { status: 'spam', label: 'Spam', empty: 'Nothing here. Messages from robots are held here and never emailed to you.' },
]

const button = 'inline-flex items-center gap-1.5 rounded-lg border px-3.5 py-2 text-sm font-bold disabled:opacity-50'
const primary = `${button} border-[#140152] bg-[#140152] text-white hover:bg-[#2a0f8f]`
const plain = `${button} border-gray-300 text-[#140152] hover:bg-gray-50`
const field = 'mt-1 block w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-base text-gray-900 md:text-sm'

const when = (utc: string) => new Date(`${utc}Z`).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' })

// Half-written replies, kept while the admin looks at another tab or message.
// The id stays the same for every try, so the server never emails one twice.
const drafts = new Map<string, { id: string; subject: string; body: string }>()

/** Writes an email to the visitor and sends it from the site. */
function ReplyBox({ message: m, onSent, onClose }: { message: ContactMessage; onSent: () => void; onClose: () => void }) {
    const greeting = `Hello ${m.name},\n\n`
    const starter = `${greeting}\n\nGod bless you,\nLight Encounter Tabernacle Worldwide`
    const [draft, setDraft] = useState(() => drafts.get(m.id) ?? {
        id: crypto.randomUUID(),
        subject: m.kind === 'visit' ? 'Your visit to Light Encounter Tabernacle'
            : m.kind === 'prayer' ? 'Your prayer request' : `Re: ${m.subject || 'Your message'}`,
        body: starter,
    })
    const { subject, body } = draft
    const [sending, setSending] = useState(false)
    const [error, setError] = useState('')
    const box = useRef<HTMLTextAreaElement>(null)
    // Stops the second half of a double click, which lands before the button is disabled.
    const busy = useRef(false)

    // Ready to type between the greeting and the closing words.
    useEffect(() => {
        box.current?.focus()
        box.current?.setSelectionRange(greeting.length, greeting.length)
    }, [greeting.length])

    const written = body.trim() !== '' && body !== starter

    const edit = (change: { subject?: string; body?: string }) => {
        const next = { ...draft, ...change }
        drafts.set(m.id, next)
        setDraft(next)
    }

    const send = async (e: React.FormEvent) => {
        e.preventDefault()
        if (busy.current || !written) return
        busy.current = true
        setSending(true)
        setError('')
        try {
            await contactApi.adminReply(m.id, draft)
            drafts.delete(m.id)
            onSent()
        } catch (err) {
            setError(err instanceof ApiError && err.status === 409 ? err.message : 'This has not been sent. Your words are still here, so you can try again.')
            setSending(false)
            busy.current = false
        }
    }

    return (
        <form onSubmit={send} className="mt-4 space-y-4 rounded-xl bg-gray-50 p-4 sm:p-5">
            <p className="break-words text-sm text-gray-700">To <strong className="text-[#140152]">{m.email}</strong>. If they write back, it goes to {CHURCH_EMAIL}.</p>
            <label className="block text-sm font-bold text-[#140152]">Subject
                <input required maxLength={200} value={subject} onChange={e => edit({ subject: e.target.value })} className={`${field} font-normal`} />
            </label>
            <label className="block text-sm font-bold text-[#140152]">Your reply
                <textarea ref={box} required rows={9} maxLength={10000} value={body} onChange={e => edit({ body: e.target.value })} className={`${field} font-normal leading-relaxed`} />
            </label>
            {error && <p role="alert" className="text-sm font-medium text-red-800">{error}</p>}
            <div className="flex flex-wrap items-center gap-2">
                <button type="submit" disabled={sending || !written} className={primary}>
                    {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />} {sending ? 'Sending…' : 'Send reply'}
                </button>
                <button type="button" disabled={sending} onClick={() => { if (!written || confirm('Close without sending? What you wrote will be lost.')) { drafts.delete(m.id); onClose() } }} className={plain}>Cancel</button>
            </div>
        </form>
    )
}

export default function ContactMessagesPage() {
    const [status, setStatus] = useState<ContactStatus>('new')
    const [data, setData] = useState<{ status: ContactStatus; items: ContactMessage[]; counts: Partial<Record<ContactStatus, number>> } | null>(null)
    const [error, setError] = useState('')
    const [replyingTo, setReplyingTo] = useState('')
    const [sentTo, setSentTo] = useState('')

    const load = useCallback(() => contactApi.adminList(status)
        .then(r => { setData({ status, ...r }); setError('') })
        .catch(e => setError((e as Error).message)), [status])

    useEffect(() => { load() }, [load])
    useEffect(() => { if (sentTo) { const t = setTimeout(() => setSentTo(''), 7000); return () => clearTimeout(t) } }, [sentTo])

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
                    {data?.items.map(m => (
                        <li key={m.id} className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
                            <div className="flex flex-wrap items-baseline justify-between gap-x-4">
                                <p className="text-lg font-black text-[#140152]">{m.name}</p>
                                <time className="text-sm text-gray-600">
                                    {when(m.created_at)}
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
                            {m.replies.map(r => (
                                <div key={r.id} className="mt-4 rounded-xl bg-gray-50 p-4">
                                    <p className="text-sm font-bold text-[#140152]">{r.sent ? `${r.sent_by} replied` : `${r.sent_by}’s reply is still being sent`}<span className="font-normal text-gray-600">, {when(r.created_at)}</span></p>
                                    <p className="mt-1 whitespace-pre-wrap break-words text-sm leading-relaxed text-gray-800">{r.body}</p>
                                </div>
                            ))}
                            {replyingTo === m.id ? (
                                <ReplyBox message={m} onClose={() => setReplyingTo('')}
                                    onSent={() => { setReplyingTo(''); setSentTo(m.email); load() }} />
                            ) : <div className="mt-4 flex flex-wrap gap-2">
                                <button onClick={() => setReplyingTo(m.id)} className={primary}>
                                    <Reply className="h-4 w-4" /> {m.replies.length ? 'Reply again' : 'Reply'}
                                </button>
                                {m.status === 'new' ? (
                                    <button onClick={() => act(contactApi.adminSetStatus(m.id, 'answered'))} className={plain}>
                                        <Check className="h-4 w-4" /> Mark as answered
                                    </button>
                                ) : (
                                    <button onClick={() => act(contactApi.adminSetStatus(m.id, 'new'))} className={plain}>
                                        <RotateCcw className="h-4 w-4" /> {m.status === 'spam' ? 'Not spam' : 'Move back to New'}
                                    </button>
                                )}
                                <button onClick={() => remove(m)} className={`${button} border-red-200 text-red-700 hover:bg-red-50`}>
                                    <Trash2 className="h-4 w-4" /> Delete
                                </button>
                            </div>}
                        </li>
                    ))}
                </ul>
            )}

            <div role="status">
                {sentTo && (
                    <p className="fixed inset-x-4 bottom-6 z-[70] mx-auto flex w-fit max-w-full items-center gap-2 rounded-xl bg-[#140152] px-5 py-3 text-sm font-medium text-white shadow-xl">
                        <Check className="h-5 w-5 shrink-0 text-[#f5bb00]" /> <span className="min-w-0 break-words">Sent to {sentTo}. The message is now under Answered.</span>
                    </p>
                )}
            </div>
        </div>
    )
}
