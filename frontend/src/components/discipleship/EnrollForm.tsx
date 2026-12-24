'use client'

import React, { useEffect, useState } from 'react'
import { CheckCircle, Loader2 } from 'lucide-react'
import { NotSent, RobotTrap, showThanks, signedIn, whyNotSent, type NotSentReason } from '@/components/contact/formHelp'
import { Button } from '@/components/ui/button'
import { contactApi, serviceRequestApi } from '@/lib/api'

const SUBJECT = 'Discipleship Training: Foundations class'
const WORDS = 'I would like to join the Discipleship Training program and its next Foundations class.'

/** Joining the Foundations class. Members only press the button: the church
 *  knows them. Visitors say who they are, so that the office can write back. */
export default function EnrollForm() {
    const [who, setWho] = useState({ name: '', email: '', fax_number: '' })
    const [member, setMember] = useState(false)
    const [sending, setSending] = useState(false)
    const [sent, setSent] = useState(false)
    const [error, setError] = useState<NotSentReason | ''>('')

    useEffect(() => { setMember(signedIn()) }, [])

    const set = (e: React.ChangeEvent<HTMLInputElement>) => setWho(prev => ({ ...prev, [e.target.name]: e.target.value }))
    const name = who.name.trim()
    const email = who.email.trim()

    const submit = async (e: React.FormEvent) => {
        e.preventDefault()
        if (sending) return
        // Their sign-in ran out while the page was open: ask who they are.
        if (member && !signedIn()) return setMember(false)
        setSending(true)
        setError('')
        try {
            if (member) await serviceRequestApi.submitRequests(['Discipleship Training'], WORDS)
            // Visitors reach the church inbox, where the office can reply.
            else await contactApi.send({ kind: 'message', name, email, subject: SUBJECT, message: WORDS, fax_number: who.fax_number })
            setSent(true)
        } catch (err) {
            setError(whyNotSent(err))
        } finally {
            setSending(false)
        }
    }

    if (sent) return (
        <div role="status" ref={showThanks} tabIndex={-1} className="inline-flex items-center gap-3 rounded-3xl bg-green-100 px-6 py-4 text-left font-semibold text-green-800 outline-none">
            <CheckCircle className="h-5 w-5 shrink-0" aria-hidden="true" />
            Enrollment request sent! We&apos;ll be in touch.
        </div>
    )

    return (
        <form onSubmit={submit} className="mx-auto flex w-full max-w-xl flex-col items-center gap-6">
            {!member && (
                <div className="grid w-full gap-4 text-left sm:grid-cols-2">
                    {([['name', 'Your name', 'text', 120], ['email', 'Your email', 'email', 254]] as const).map(([field, label, type, max]) => (
                        <label key={field} className="block text-base font-bold text-[#140152]">
                            {label}
                            <input name={field} type={type} autoComplete={field} required maxLength={max} value={who[field]} onChange={set}
                                className="mt-2 block h-14 w-full rounded-2xl border border-[#140152]/40 bg-white px-5 text-base font-medium text-[#140152] outline-none focus:border-[#140152] focus:ring-2 focus:ring-[#140152]" />
                        </label>
                    ))}
                    <RobotTrap value={who.fax_number} onChange={set} />
                </div>
            )}
            <div className="w-full text-left"><NotSent reason={error} subject={SUBJECT} lines={[WORDS, name && `Name: ${name}`, email && `Email: ${email}`]} /></div>
            <Button type="submit" disabled={sending} className="h-auto min-h-14 w-full whitespace-normal rounded-full bg-[#f5bb00] px-3 py-4 text-base font-black sm:w-auto sm:px-10 sm:text-lg text-[#140152] hover:bg-[#ffcf33]">
                {sending && <Loader2 className="mr-2 h-5 w-5 animate-spin" aria-hidden="true" />}
                {sending ? 'Sending…' : error === 'failed' ? 'Try again' : 'Enroll in Foundations Class'}
            </Button>
        </form>
    )
}
