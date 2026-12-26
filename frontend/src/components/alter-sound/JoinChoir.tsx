'use client'

import React, { useState } from 'react'
import { NotSent, RobotTrap, showThanks, whyNotSent, type NotSentReason } from '@/components/contact/formHelp'
import { useFormReady } from '@/components/contact/useFormReady'
import { askToJoin } from '@/lib/joinRequest'
import css from './alterSound.module.css'

const OTHER = 'Something else'
const PARTS = ['Soprano', 'Alto', 'Tenor', 'Bass', 'Keyboard', 'Guitar', 'Drums', OTHER, 'Not sure yet']
const EMPTY = { name: '', email: '', other: '', fax_number: '' }

/** Asks to join the choir. It waits in Admin > Pending Approvals. */
export default function JoinChoir() {
    const { form: formRef, buttonType } = useFormReady()
    const [form, setForm] = useState(EMPTY)
    const [parts, setParts] = useState<string[]>([])
    const [sending, setSending] = useState(false)
    const [error, setError] = useState<NotSentReason | ''>('')
    const [sentTo, setSentTo] = useState<{ name: string; email: string } | null>(null)

    const set = (field: keyof typeof EMPTY) => (e: React.ChangeEvent<HTMLInputElement>) =>
        setForm(prev => ({ ...prev, [field]: e.target.value }))
    const toggle = (part: string) => setParts(prev => prev.includes(part) ? prev.filter(p => p !== part) : [...prev, part])

    const other = parts.includes(OTHER) && form.other.trim()
    const chosen = PARTS.filter(p => parts.includes(p)).map(p => (p === OTHER && other) || p)
    const subject = 'Join Alter Sound'
    const message = `I would like to join the choir.\nI sing or play: ${chosen.join(', ') || 'I have not said yet'}`

    const submit = async (e: React.FormEvent) => {
        e.preventDefault()
        if (sending) return
        setSending(true)
        setError('')
        try {
            await askToJoin('Choir', message, form)
            setSentTo({ name: form.name.trim(), email: form.email.trim() })
            setForm(EMPTY)
            setParts([])
        } catch (err) {
            setError(whyNotSent(err))
        } finally {
            setSending(false)
        }
    }

    if (sentTo) return (
        <div role="status" ref={showThanks} tabIndex={-1} className={css.thanks}>
            <h3>Thank you, {sentTo.name}</h3>
            <p>We have your request to join. We will write to you at <strong>{sentTo.email}</strong>.</p>
        </div>
    )

    return (
        <form ref={formRef} onSubmit={submit} className={css.form}>
            <label>
                Your name
                <input name="name" autoComplete="name" required maxLength={120} value={form.name} onChange={set('name')} />
            </label>
            <label>
                Email address
                <input name="email" type="email" autoComplete="email" required maxLength={254} value={form.email} onChange={set('email')} />
            </label>
            <fieldset>
                <legend>What do you sing or play?</legend>
                <div className={css.parts}>
                    {PARTS.map(part => (
                        <label key={part}>
                            <input type="checkbox" name="parts" value={part} checked={parts.includes(part)} onChange={() => toggle(part)} />
                            <span>{part}</span>
                        </label>
                    ))}
                </div>
            </fieldset>
            {parts.includes(OTHER) && (
                <label className={css.wide}>
                    Tell us what
                    <input name="other" maxLength={200} value={form.other} onChange={set('other')} />
                </label>
            )}
            <RobotTrap value={form.fax_number} onChange={set('fax_number')} />
            <div className={css.wide}><NotSent reason={error} subject={subject} lines={[message, form.name]} /></div>
            <button type={buttonType} disabled={sending} className={`${css.button} ${css.navy}`}>
                {sending ? 'Sending…' : error === 'failed' ? 'Try again' : 'Ask to join'}
            </button>
        </form>
    )
}
