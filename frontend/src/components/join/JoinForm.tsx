'use client'

import React, { useEffect, useState } from 'react'
import Link from 'next/link'
import { Check } from 'lucide-react'
import { NotSent, RobotTrap, showThanks, signedIn, whyNotSent, type NotSentReason } from '@/components/contact/formHelp'
import { useFormReady } from '@/components/contact/useFormReady'
import { serviceRequestApi } from '@/lib/api'
import { askToJoin } from '@/lib/joinRequest'
import css from './join.module.css'

export interface Question {
    label: string
    /** 'area' is a tall box for a few sentences. */
    kind?: 'text' | 'tel' | 'number' | 'area'
    options?: string[]
    required?: boolean
    placeholder?: string
}

interface Props {
    /** The name Admin sees, and what a yes is recorded against. */
    service: string
    /** What they are joining, in a sentence: "Youth Ministry". */
    to: string
    /** Where members go once they are in. */
    page: string
    heading?: string
    button?: string
    questions?: Question[]
    closed?: boolean
    /** What they picked elsewhere on the page. It goes first in their message. */
    chosen?: string
    /** Answers picked elsewhere on the page, by label. They can still change them. */
    filled?: Record<string, string>
}

/** Asking to join a ministry, for members and visitors alike. */
export default function JoinForm({ service, to, page, heading, button = 'Ask to join', questions = [], closed, chosen, filled }: Props) {
    const { form, buttonType } = useFormReady()
    const [who, setWho] = useState({ name: '', email: '', fax_number: '' })
    const [answers, setAnswers] = useState<Record<string, string>>({ ...filled })
    const [filledWith, setFilledWith] = useState(filled)
    if (filled !== filledWith) {
        setFilledWith(filled)
        setAnswers(prev => ({ ...prev, ...filled }))
    }
    const [member, setMember] = useState(false)
    const [place, setPlace] = useState<'out' | 'waiting' | 'in'>('out')
    const [sending, setSending] = useState(false)
    const [sent, setSent] = useState(false)
    const [error, setError] = useState<NotSentReason | ''>('')

    useEffect(() => {
        if (!signedIn()) return
        setMember(true)
        let gone = false
        serviceRequestApi.getMyRequests().then(mine => {
            if (gone) return
            const has = (list: { service_name: string }[]) => list.some(r => r.service_name === service)
            setPlace(has(mine.approved) ? 'in' : has(mine.pending) ? 'waiting' : 'out')
        }).catch(() => { /* they can still ask */ })
        return () => { gone = true }
    }, [service])

    const lines = [chosen, ...questions.map(q => answers[q.label]?.trim() && `${q.label}: ${answers[q.label].trim()}`)].filter(Boolean) as string[]

    const submit = async (e: React.FormEvent) => {
        e.preventDefault()
        if (sending) return
        // Their sign-in ran out while the page was open: ask who they are.
        if (member && !signedIn()) return setMember(false)
        setSending(true)
        setError('')
        try {
            await askToJoin(service, lines.join('\n'), who)
            setSent(true)
        } catch (err) {
            setError(whyNotSent(err))
        } finally {
            setSending(false)
        }
    }

    if (sent) return (
        <div role="status" ref={showThanks} tabIndex={-1} className={css.note}>
            <h2>{member ? 'We have your request' : `Thank you, ${who.name.trim()}`}</h2>
            <p>The church office will read your request. When they say yes, we will email {member ? 'you' : <strong>{who.email.trim()}</strong>} a link that takes you straight in.</p>
        </div>
    )

    if (place === 'in') return (
        <div className={css.note}>
            <h2>You are in</h2>
            <p>You are part of {to}.</p>
            <Link href={page} className={css.button}>Go in</Link>
        </div>
    )

    if (place === 'waiting') return (
        <div className={css.note}>
            <h2>We have your request</h2>
            <p>The church office has not answered yet. When they say yes, we will email you a link that takes you straight in.</p>
        </div>
    )

    if (closed) return (
        <div className={css.note}>
            <h2>Joining is closed for now</h2>
            <p>Please look again soon, or <Link href="/contact">write to the church office</Link>.</p>
        </div>
    )

    const answer = (label: string) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) =>
        setAnswers(prev => ({ ...prev, [label]: e.target.value }))
    const about = (e: React.ChangeEvent<HTMLInputElement>) => setWho(prev => ({ ...prev, [e.target.name]: e.target.value }))

    return (
        <form ref={form} onSubmit={submit} className={css.form}>
            {heading && <h2>{heading}</h2>}
            <p>{member ? '' : 'You do not need an account. '}When the church says yes, we will email you a link that takes you straight in.</p>
            {!member && (
                <>
                    <label>Your name<input name="name" autoComplete="name" required maxLength={120} value={who.name} onChange={about} /></label>
                    <label>Email address<input name="email" type="email" autoComplete="email" required maxLength={254} value={who.email} onChange={about} /></label>
                    <RobotTrap value={who.fax_number} onChange={about} />
                </>
            )}
            {questions.map(({ label, kind = 'text', options, required, placeholder }) => {
                const box = { required, placeholder, value: answers[label] ?? '', onChange: answer(label) }
                return (
                    <label key={label} className={kind === 'area' ? css.wide : undefined}>
                        <span>{label}{!required && <i> (if you like)</i>}</span>
                        {options ? <select {...box}><option value="">Choose one</option>{options.map(o => <option key={o}>{o}</option>)}</select>
                            : kind === 'area' ? <textarea rows={2} maxLength={3000} {...box} />
                                : <input type={kind} autoComplete={kind === 'tel' ? 'tel' : undefined} min={kind === 'number' ? 0 : undefined} maxLength={200} {...box} />}
                    </label>
                )
            })}
            <div className={css.send}>
                <NotSent reason={error} subject={`Join: ${to}`} lines={[`I would like to join ${to}.`, ...lines, who.name, who.email]} />
                <button type={buttonType} disabled={sending} className={css.button}>{sending ? 'Sending…' : error === 'failed' ? 'Try again' : button}</button>
            </div>
        </form>
    )
}

/** The same form as a section of a ministry's page: the invitation on the left, the form on the right. */
export function JoinSection({ id = 'join', heading, lead, picked, ...form }: Props & { id?: string; heading: string; lead: string; picked?: string[] }) {
    return (
        <section id={id} className={css.section}>
            <div className={css.card}>
                <div className={css.invite}>
                    <h2>{heading}</h2>
                    <p>{lead}</p>
                    {picked && picked.length > 0 && <ul aria-label="What you chose">{picked.map(p => <li key={p}><Check aria-hidden="true" />{p}</li>)}</ul>}
                    <ol>
                        <li>Send this form. You do not need an account.</li>
                        <li>The church office reads it.</li>
                        <li>When they say yes, we email you a link that takes you straight in.</li>
                    </ol>
                </div>
                <div className={css.ask}><JoinForm {...form} /></div>
            </div>
        </section>
    )
}
