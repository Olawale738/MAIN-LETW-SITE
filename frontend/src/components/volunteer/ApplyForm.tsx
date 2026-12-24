'use client'

import React, { useRef, useState } from 'react'
import { NotSent, RobotTrap, showThanks, whyNotSent, type NotSentReason } from '@/components/contact/formHelp'
import { contactApi, serviceRequestApi } from '@/lib/api'
import type { VolunteerConfig } from '@/lib/volunteerPage'
import Lanyard from './Lanyard'
import { TEAM_ICONS } from './teamIcons'
import css from './volunteer.module.css'

/** Signed in, and still within the week a sign-in lasts. */
function signedIn(): boolean {
    try {
        const [, body] = localStorage.getItem('refresh_token')!.split('.')
        return JSON.parse(atob(body.replace(/-/g, '+').replace(/_/g, '/'))).exp * 1000 > Date.now()
    } catch {
        return false
    }
}

const SWING = [0, 2.6, -1.8, 1, -0.4, 0].map(deg => ({ rotate: `${deg}deg` }))

/** The application, with a name badge beside it that fills in as they answer. */
export default function ApplyForm({ teams, words }: { teams: VolunteerConfig['departments']; words: VolunteerConfig['form'] }) {
    const [form, setForm] = useState({ name: '', email: '', phone: '', department: '', availability: '', experience: '', fax_number: '' })
    const [sending, setSending] = useState(false)
    const [sent, setSent] = useState(false)
    const [error, setError] = useState<NotSentReason | ''>('')
    const badge = useRef<HTMLDivElement>(null)

    const set = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
        setForm(prev => ({ ...prev, [e.target.name]: e.target.value }))
        if (e.target.type === 'radio' && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
            badge.current?.animate(SWING, { duration: 1100, easing: 'ease-in-out' })
        }
    }

    const subject = `Volunteer: ${form.department}`
    const lines = [
        `I would like to serve with: ${form.department}`,
        `When I am free: ${form.availability}`,
        form.phone && `Phone: ${form.phone}`,
        form.experience,
    ]

    const submit = async (e: React.FormEvent) => {
        e.preventDefault()
        if (sending) return
        setSending(true)
        setError('')
        try {
            if (signedIn()) {
                // Members go straight onto the Volunteers list in the dashboard.
                await serviceRequestApi.submitRequests(['Volunteer'],
                    `Name: ${form.name} | Email: ${form.email} | Department: ${form.department} | Availability: ${form.availability} | Phone: ${form.phone} | Experience: ${form.experience}`)
            } else {
                // Everyone else reaches the church inbox, where the office can reply.
                await contactApi.send({
                    kind: 'message', name: form.name, email: form.email.trim(), subject, message: lines.filter(Boolean).join('\n'),
                    fax_number: form.fax_number,
                })
            }
            setSent(true)
        } catch (err) {
            setError(whyNotSent(err))
        } finally {
            setSending(false)
        }
    }

    const name = form.name.trim() || 'Your name'
    const Icon = TEAM_ICONS[teams.items.find(team => team.title === form.department)?.icon ?? 'Sparkles'] ?? TEAM_ICONS.Heart
    // A long name is set smaller, so that it stays whole and on three lines.
    const letters = Math.max(6, Math.ceil(name.length / 2.4), ...name.split(/\s+/).map(word => word.length))

    const myBadge = (
        <div className={css.mine} aria-hidden="true">
            <div className={css.hang} ref={badge}>
                <Lanyard gold />
                <div className={css.badge}>
                    <i className={css.slot} />
                    <p className={css.church}><img src="/volunteer/logo.webp" alt="" width={48} height={48} />Light Encounter Tabernacle</p>
                    <p className={css.name} data-empty={!form.name.trim()} style={{ '--letters': letters } as React.CSSProperties}><span>{name}</span></p>
                    <p className={css.team}>
                        <Icon />
                        <strong>{form.department || 'Your team'}</strong>
                        <span>{form.availability || 'When you are free'}</span>
                    </p>
                </div>
            </div>
        </div>
    )

    if (sent) return (
        <div className={css.form}>
            <div role="status" ref={showThanks} tabIndex={-1} className={`${css.questions} ${css.thanks}`}>
                <h2>{words.success_heading}</h2>
                <p className={css.lead}>{words.success_body}</p>
            </div>
            {myBadge}
        </div>
    )

    return (
        <form onSubmit={submit} className={css.form}>
            <div className={css.questions}>
                <h2>{words.heading}</h2>
                <p className={css.lead}>{words.sub}</p>

                <fieldset>
                    <legend>{teams.heading}</legend>
                    <div className={css.teams}>
                        {teams.items.map((team, i) => {
                            const TeamIcon = TEAM_ICONS[team.icon] ?? TEAM_ICONS.Heart
                            return (
                                <label key={i}>
                                    <input type="radio" name="department" value={team.title} required checked={form.department === team.title} onChange={set} />
                                    <TeamIcon aria-hidden="true" />
                                    <strong>{team.title}</strong>
                                    <span>{team.desc}</span>
                                </label>
                            )
                        })}
                    </div>
                </fieldset>

                <fieldset>
                    <legend>{words.availability_heading}</legend>
                    <div className={css.times}>
                        {words.availability_options.map((time, i) => (
                            <label key={i}>
                                <input type="radio" name="availability" value={time} required checked={form.availability === time} onChange={set} />
                                {time}
                            </label>
                        ))}
                    </div>
                </fieldset>

                <fieldset>
                    <legend>About you</legend>
                    <div className={css.fields}>
                        <label>
                            Your name
                            <input name="name" autoComplete="name" required maxLength={120} value={form.name} onChange={set} />
                        </label>
                        <label>
                            Email address
                            <input name="email" type="email" autoComplete="email" required maxLength={254} value={form.email} onChange={set} />
                        </label>
                        <label className={css.wide}>
                            <span>Phone number <i>(if you like)</i></span>
                            <input name="phone" type="tel" autoComplete="tel" maxLength={40} value={form.phone} onChange={set} />
                        </label>
                        <label className={css.wide}>
                            <span>Tell us about your skills, or why you want to serve <i>(if you like)</i></span>
                            <textarea name="experience" rows={4} maxLength={4000} value={form.experience} onChange={set} />
                        </label>
                    </div>
                </fieldset>
                <RobotTrap value={form.fax_number} onChange={set} />
            </div>
            {myBadge}
            <div className={css.send}>
                <NotSent reason={error} subject={subject} lines={[...lines, form.name]} />
                <button type="submit" disabled={sending} className={css.button}>
                    {sending ? 'Sending…' : error === 'failed' ? 'Try again' : words.submit_label}
                </button>
            </div>
        </form>
    )
}
