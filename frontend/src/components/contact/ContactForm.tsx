'use client'

import { useState } from 'react'
import { useSearchParams } from 'next/navigation'
import { ArrowRight, CheckCircle2, Loader2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { ApiError, contactApi } from '@/lib/api'
import { longDate, sunday } from '@/lib/sundays'

export const CHURCH_EMAIL = 'info@letw.org'

const label = 'text-xs font-bold text-[#140152] uppercase tracking-widest pl-2'
// 16px on phones: iPhones zoom the page when a smaller box is tapped.
const box = 'rounded-xl border-gray-200 h-14 text-base md:text-sm'

const EMPTY = { name: '', email: '', subject: '', message: '', people: '1', fax_number: '' }

// The thank you is shorter than the form it replaces, so on a phone it would
// otherwise land off screen.
const showThanks = (el: HTMLElement | null) => {
  el?.scrollIntoView({ block: 'center' })
  el?.focus({ preventScroll: true })
}

/** The Sundays someone can still choose. This morning's drops off at noon. */
function comingSundays(): string[] {
  const now = new Date()
  const first = now.getDay() === 0 && now.getHours() >= 12 ? 1 : 0
  return [0, 1, 2, 3].map(i => sunday(first + i, now))
}

export default function ContactForm({ visit = false }: { visit?: boolean }) {
  const [form, setForm] = useState(EMPTY)
  const [days] = useState(() => (visit ? comingSundays() : []))
  const [day, setDay] = useState(days[0] ?? '')
  const [sending, setSending] = useState(false)
  const [error, setError] = useState<'' | 'details' | 'wait' | 'failed'>('')
  const [sentTo, setSentTo] = useState<{ name: string; email: string } | null>(null)

  const set = (field: keyof typeof EMPTY) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    setForm(prev => ({ ...prev, [field]: e.target.value }))

  const subject = visit ? `Coming on ${day && longDate(day)}` : form.subject

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (sending) return
    setSending(true)
    setError('')
    try {
      await contactApi.send({
        kind: visit ? 'visit' : 'message',
        name: form.name, email: form.email.trim(), message: form.message, fax_number: form.fax_number,
        ...(visit ? { visit_date: day, party_size: Number(form.people) || 1 } : { subject }),
      })
      // Only a message the church really has gets a thank you.
      setSentTo({ name: form.name.trim(), email: form.email.trim() })
      setForm(EMPTY)
    } catch (err) {
      const status = err instanceof ApiError ? err.status : 0
      setError(status === 429 ? 'wait' : status === 400 || status === 422 ? 'details' : 'failed')
    } finally {
      setSending(false)
    }
  }

  // Everything they typed, ready in their own email app, if our server is down.
  const mailto = `mailto:${CHURCH_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(
    [form.message, visit && `How many of us: ${form.people}`, form.name].filter(Boolean).join('\n\n'))}`

  return (
    <div className="space-y-8">
      <div className="space-y-4 text-center lg:text-left">
        <span className="text-gold-ink font-bold uppercase tracking-[0.2em] text-sm">{visit ? 'Your Visit' : 'Send a Message'}</span>
        <h2 className="text-4xl md:text-5xl font-black text-[#140152]">{visit ? 'Tell us you’re coming' : 'Get in Touch'}</h2>
        {visit && <p className="text-balance text-lg font-medium text-[#140152]/70">We will save you a seat. Service starts at 9:00 AM.</p>}
      </div>

      {sentTo ? (
        <div role="status" ref={showThanks} tabIndex={-1} className="space-y-5 outline-none bg-white p-8 md:p-12 rounded-[2.5rem] shadow-2xl shadow-gray-100 border border-gray-50 text-[#140152]">
          <CheckCircle2 aria-hidden="true" className="w-12 h-12 text-green-600" />
          <h3 className="text-3xl font-black">{visit ? `See you on ${longDate(day)}, ${sentTo.name}` : `Thank you, ${sentTo.name}`}</h3>
          <p className="text-lg leading-relaxed text-[#140152]/70">
            {visit ? 'We have your details and we are looking forward to meeting you. Service starts at 9:00 AM.' : 'We have your message.'}
            {' '}If we need to reply, we will write to <strong className="break-words text-[#140152]">{sentTo.email}</strong>.
          </p>
          <Button type="button" variant="outline" className="rounded-full" onClick={() => setSentTo(null)}>
            {visit ? 'Add someone else' : 'Send another message'}
          </Button>
        </div>
      ) : (
        <form onSubmit={submit} className="space-y-6 bg-white p-8 md:p-12 rounded-[2.5rem] shadow-2xl shadow-gray-100 border border-gray-50">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-2">
              <label htmlFor="name" className={label}>Full Name</label>
              <Input id="name" name="name" autoComplete="name" required maxLength={120} value={form.name} onChange={set('name')} className={box} />
            </div>
            <div className="space-y-2">
              <label htmlFor="email" className={label}>Email Address</label>
              <Input id="email" name="email" type="email" autoComplete="email" required maxLength={254} value={form.email} onChange={set('email')} className={box} />
            </div>
          </div>

          {visit ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-2">
                <label htmlFor="day" className={label}>Which Sunday</label>
                <select id="day" value={day} onChange={e => setDay(e.target.value)}
                  className={`${box} w-full border bg-white px-3 text-[#140152]`}>
                  {days.map(d => <option key={d} value={d}>{longDate(d)}</option>)}
                </select>
              </div>
              <div className="space-y-2">
                <label htmlFor="people" className={label}>How many of you</label>
                <Input id="people" name="people" type="number" inputMode="numeric" min={1} max={99} required value={form.people} onChange={set('people')} className={box} />
              </div>
            </div>
          ) : (
            <div className="space-y-2">
              <label htmlFor="subject" className={label}>Subject</label>
              <Input id="subject" name="subject" required maxLength={200} value={form.subject} onChange={set('subject')} placeholder="How can we help you?" className={box} />
            </div>
          )}

          <div className="space-y-2">
            <label htmlFor="message" className={label}>{visit ? 'Anything we should know (optional)' : 'Message'}</label>
            <Textarea id="message" name="message" required={!visit} maxLength={5000} rows={4} value={form.message} onChange={set('message')}
              placeholder={visit ? 'Children and their ages, a wheelchair, a question…' : 'Tell us what’s on your mind…'} className="rounded-2xl border-gray-200 text-base md:text-sm" />
          </div>

          {/* For robots only. People never see it and screen readers skip it. */}
          <div aria-hidden="true" className="absolute -left-[9999px] h-px w-px overflow-hidden">
            <label htmlFor="fax_number">Leave this empty</label>
            <input id="fax_number" name="fax_number" tabIndex={-1} autoComplete="off" value={form.fax_number} onChange={set('fax_number')} />
          </div>

          <div role="alert" className="empty:hidden">
            {error && (
              <div className="rounded-2xl border border-red-200 bg-red-50 p-5 text-red-900">
                {error === 'details' && <p>Please check your email address and try again.</p>}
                {error === 'wait' && <p>You have sent several messages in a short time. Please wait ten minutes, then try again.</p>}
                {error === 'failed' && (
                  <p>
                    <strong>This has not been sent.</strong> Your words are still here. Try again, or{' '}
                    <a href={mailto} className="font-bold underline underline-offset-4">send it from your own email</a> to {CHURCH_EMAIL}.
                  </p>
                )}
              </div>
            )}
          </div>

          <Button type="submit" variant="primary" disabled={sending} className="group w-full h-14 rounded-full py-0.5 px-1 pl-5 shadow-[0_0_20px_rgba(245,187,0,0.5)] hover:shadow-[0_0_30px_rgba(245,187,0,0.6)] transition-shadow duration-300">
            <span className="flex items-center justify-between w-full px-4">
              <span>{sending ? 'Sending…' : visit ? 'Save my seat' : error === 'failed' ? 'Try again' : 'Send Message'}</span>
              <span aria-hidden="true" className="p-2 bg-white rounded-full transition-transform group-hover:translate-x-1">
                {sending ? <Loader2 className="w-4 h-4 animate-spin text-[#140152]" /> : <ArrowRight className="w-4 h-4 text-[#140152] -rotate-45" />}
              </span>
            </span>
          </Button>
        </form>
      )}
    </div>
  )
}

/** /contact is the message form. /contact?visit=1 is "Tell us you're coming". */
export function ContactFormFromLink() {
  const visit = useSearchParams().has('visit')
  return <ContactForm key={String(visit)} visit={visit} />
}
