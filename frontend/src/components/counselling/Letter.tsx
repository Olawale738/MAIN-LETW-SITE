'use client'

import React, { useState } from 'react'
import { NotSent, RobotTrap, signedIn, whyNotSent, type NotSentReason } from '@/components/contact/formHelp'
import { useFormReady } from '@/components/contact/useFormReady'
import { contactApi, serviceRequestApi } from '@/lib/api'
import css from './counselling.module.css'

// What people read, and what the office reads.
const ABOUT = [['Just me', 'Individual'], ['My marriage', 'Marriage'], ['My family', 'Family'], ['Getting married', 'Pre-Marital'], ['A group', 'Group']] as const
const EMPTY = { name: '', email: '', about: 'Individual', message: '', fax_number: '' }

/** The front of the envelope: two side folds, and the bottom fold over them. */
const Pocket = () => (
    <svg className={css.folds} viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
        <path d="M0 0 51 41V100H0Z M100 0 49 41V100H100Z" />
        <path d="M0 100 47 40Q50 36 53 40L100 100Z" />
    </svg>
)

/** Brings the whole envelope into view, then reads out the thank you. */
const showSealed = (el: HTMLElement | null) => {
    el?.parentElement?.scrollIntoView({ block: 'center' })
    el?.focus({ preventScroll: true })
}

/** Asking for counselling, as a private letter. Once it is sent it slides into
 *  the envelope and is sealed. */
export default function Letter() {
    const { form: formRef, buttonType } = useFormReady()
    const [form, setForm] = useState(EMPTY)
    const [sending, setSending] = useState(false)
    const [error, setError] = useState<NotSentReason | ''>('')
    const [sentTo, setSentTo] = useState('')

    const set = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
        setForm(prev => ({ ...prev, [e.target.name]: e.target.value }))

    const name = form.name.trim()
    const email = form.email.trim()
    const subject = `Counselling: ${form.about}`
    const lines = [`Session type: ${form.about}`, `Message: ${form.message}`]

    const submit = async (e: React.FormEvent) => {
        e.preventDefault()
        if (sending) return
        setSending(true)
        setError('')
        try {
            if (signedIn()) {
                await serviceRequestApi.submitRequests(['Counselling'], [`Name: ${name}`, `Email: ${email}`, ...lines].join('\n'))
            } else {
                // Visitors reach the church inbox, where the office can reply.
                await contactApi.send({ kind: 'message', name, email, subject, message: lines.join('\n'), fax_number: form.fax_number })
            }
            setSentTo(email)
        } catch (err) {
            setError(whyNotSent(err))
        } finally {
            setSending(false)
        }
    }

    if (sentTo) return (
        <div className={css.sent}>
            <div className={css.envelope} aria-hidden="true">
                <i className={css.lining} />
                <i className={css.paper} />
                <Pocket />
                <i className={css.flap} />
                <span className={css.seal}><img src="/counselling/seal.webp" alt="" width={72} height={72} /></span>
            </div>
            <div role="status" ref={showSealed} tabIndex={-1}>
                <h2>Sealed and sent.</h2>
                <p>Thank you for trusting us. We will write back to <strong>{sentTo}</strong> within 48 hours.</p>
            </div>
            <button type="button" onClick={() => { setForm(EMPTY); setSentTo('') }}>Write another letter</button>
        </div>
    )

    return (
        <form ref={formRef} onSubmit={submit} className={css.post}>
            <i className={css.lining} aria-hidden="true" />
            <div className={css.letter}>
                <h2>Dear LETW,</h2>
                <img className={css.head} src="/volunteer/logo.webp" alt="" width={64} height={64} />
                <label className={css.line}>
                    <span>My name is</span>
                    <input name="name" autoComplete="name" required maxLength={120} value={form.name} onChange={set} />
                </label>
                <label className={css.line}>
                    <span>My email is</span>
                    <input name="email" type="email" autoComplete="email" required maxLength={254} value={form.email} onChange={set} />
                </label>
                <fieldset>
                    <legend>This is about</legend>
                    <div className={css.about}>
                        {ABOUT.map(([label, value]) => (
                            <label key={value}>
                                <input type="radio" name="about" value={value} checked={form.about === value} onChange={set} />
                                <span>{label}</span>
                            </label>
                        ))}
                    </div>
                </fieldset>
                <label className={css.mind}>
                    <span>What is on my mind</span>
                    <textarea name="message" required maxLength={4000} rows={4} placeholder="A few words are enough." value={form.message} onChange={set} />
                </label>
                <RobotTrap value={form.fax_number} onChange={set} />
                <NotSent reason={error} subject={subject} lines={[...lines, name && `Name: ${name}`, email && `Email: ${email}`]} />
            </div>
            <div className={css.pocket}>
                <Pocket />
                <button type={buttonType} disabled={sending}>{sending ? 'Sending…' : error === 'failed' ? 'Try again' : 'Send in private'}</button>
                <p>Only the church office reads this.</p>
            </div>
        </form>
    )
}
