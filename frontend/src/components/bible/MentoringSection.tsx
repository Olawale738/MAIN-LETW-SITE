'use client'

import { useState, useEffect, useRef } from 'react'
import { X } from 'lucide-react'
import { NotSent, RobotTrap, showThanks, signedIn, whyNotSent, type NotSentReason } from '@/components/contact/formHelp'
import { useFormReady } from '@/components/contact/useFormReady'
import { serviceRequestApi, bibleStudyApi, BibleStudyMentor } from '@/lib/api'
import { askToJoin } from '@/lib/joinRequest'
import join from '@/components/join/join.module.css'
import css from './mentoring.module.css'

const MENTORING_KEY = 'bibleMentoringRequest'
const FOCUS_AREAS = [
  'Growing in spiritual maturity',
  'Understanding difficult Scriptures',
  'Building a consistent prayer life',
  'Overcoming a personal struggle',
  'Preparing for ministry / leadership',
  'New believer — foundations of faith',
  "Something else",
]
const MEETING_STYLES = [
  { id: 'in-person', label: 'In person' },
  { id: 'virtual', label: 'Video call' },
  { id: 'phone', label: 'Phone' },
]

// `sent` is only on requests the server accepted. Before 24 Dec 2026 a request was kept here even when it never went.
interface MentoringRequest { focus: string; style: string; availability: string; message: string; status: 'pending' | 'connected'; createdAt: string; sent?: true }

const EVAL_KEY = 'bibleMentoringEvaluations'
const EVAL_AREAS = ['Understanding Scripture', 'Prayer & devotion', 'Applying the Word', 'Consistency'] as const
interface Evaluation { id: string; date: string; ratings: Record<string, number>; note: string }

export default function MentoringSection() {
  const { form: formRef, buttonType } = useFormReady()
  const [request, setRequest] = useState<MentoringRequest | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [loggedIn, setLoggedIn] = useState(false)
  const [mentors, setMentors] = useState<BibleStudyMentor[]>([])
  const [form, setForm] = useState({ focus: FOCUS_AREAS[0], style: 'virtual', availability: '', message: '' })
  const [who, setWho] = useState({ name: '', email: '', fax_number: '' })
  const [error, setError] = useState<NotSentReason | ''>('')
  const [neverArrived, setNeverArrived] = useState(false)
  const justSent = useRef(false)
  const [evaluations, setEvaluations] = useState<Evaluation[]>([])
  const [showEval, setShowEval] = useState(false)
  const [evalForm, setEvalForm] = useState<{ ratings: Record<string, number>; note: string }>({ ratings: {}, note: '' })

  useEffect(() => {
    const member = signedIn()
    const askAgain = ({ focus, style, availability, message }: MentoringRequest) => {
      setForm({ focus, style, availability, message })
      setNeverArrived(true)
    }
    try {
      const saved: MentoringRequest | null = JSON.parse(localStorage.getItem(MENTORING_KEY) ?? 'null')
      if (saved && (saved.sent || member)) setRequest(saved)
      else if (saved) askAgain(saved)
      if (saved && !saved.sent && member) {
        serviceRequestApi.getMyRequests().then(mine => {
          if ([...mine.pending, ...mine.approved, ...mine.rejected].some(r => r.service_name === 'Bible Mentoring')) return
          setRequest(null)
          askAgain(saved)
        }).catch(() => { /* cannot tell, so leave it as it is */ })
      }
    } catch { /* ignore */ }
    try { const e = localStorage.getItem(EVAL_KEY); if (e) setEvaluations(JSON.parse(e)) } catch { /* ignore */ }
    setLoggedIn(member)
    bibleStudyApi.getPublicSettings()
      .then(s => { if (s?.mentors?.length) setMentors(s.mentors) })
      .catch(() => { /* fall back to no mentor list */ })
  }, [])

  // The dashboard and our emails link here with ?focus=mentoring.
  useEffect(() => {
    if (new URLSearchParams(window.location.search).get('focus') === 'mentoring') document.getElementById('mentoring')?.scrollIntoView()
  }, [])

  const saveEvaluation = () => {
    const e: Evaluation = { id: Date.now().toString(36), date: new Date().toISOString(), ratings: evalForm.ratings, note: evalForm.note }
    const next = [e, ...evaluations]
    setEvaluations(next)
    localStorage.setItem(EVAL_KEY, JSON.stringify(next))
    setEvalForm({ ratings: {}, note: '' })
    setShowEval(false)
  }
  const removeEvaluation = (id: string) => {
    const next = evaluations.filter(e => e.id !== id)
    setEvaluations(next)
    localStorage.setItem(EVAL_KEY, JSON.stringify(next))
  }

  const subject = 'Bible mentoring request'
  const lines = [
    `Focus: ${form.focus}`,
    `Preferred: ${MEETING_STYLES.find(s => s.id === form.style)?.label}`,
    `Availability: ${form.availability || 'Flexible'}`,
    `Note: ${form.message || '—'}`,
  ]

  // They have seen that the old request never arrived, so do not ask every visit.
  const forget = () => {
    localStorage.removeItem(MENTORING_KEY)
    setNeverArrived(false)
  }

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (submitting) return
    setSubmitting(true)
    setError('')
    try {
      if (!signedIn() && (!who.name.trim() || !who.email.trim())) {
        // Their sign-in ran out while the page was open: ask who they are.
        setLoggedIn(false)
        return
      }
      await askToJoin('Bible Mentoring', lines.join('\n'), who)
      const newReq: MentoringRequest = { ...form, status: 'pending', createdAt: new Date().toISOString(), sent: true }
      localStorage.setItem(MENTORING_KEY, JSON.stringify(newReq))
      justSent.current = true
      setRequest(newReq)
      setNeverArrived(false)
    } catch (err) {
      setError(whyNotSent(err))
    } finally {
      setSubmitting(false)
    }
  }

  const mine = request ? (
    <div className={join.note}>
      <div role="status" ref={el => { if (el && justSent.current) { justSent.current = false; showThanks(el) } }} tabIndex={-1} className="outline-none">
        <h2>We have your request</h2>
        <p>The church will find someone to walk with you, and write to you.</p>
      </div>
      <dl className={css.asked}>
        <div><dt>You want to grow in</dt><dd>{request.focus}</dd></div>
        <div><dt>You would like to meet</dt><dd>{MEETING_STYLES.find(s => s.id === request.style)?.label}</dd></div>
      </dl>
      <button type="button" className={css.plain} onClick={() => { localStorage.removeItem(MENTORING_KEY); setRequest(null) }}>Ask again with other answers</button>

      <section className={css.growth}>
        <h3>How I am growing</h3>
        <p>Mark how it is going from time to time, and talk it over with your mentor. This is kept on this device.</p>
        <ul>
          {evaluations.map(ev => (
            <li key={ev.id}>
              <strong>{new Date(ev.date).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })}</strong>
              <span>{Object.entries(ev.ratings).map(([area, n]) => `${area} ${n} of 5`).join(', ')}</span>
              {ev.note && <span>{ev.note}</span>}
              <button type="button" aria-label="Delete this" onClick={() => removeEvaluation(ev.id)}><X aria-hidden="true" /></button>
            </li>
          ))}
        </ul>
        {!showEval ? <button type="button" className={css.plain} onClick={() => setShowEval(true)}>Mark how it is going now</button> : (
          <div className={css.check}>
            {EVAL_AREAS.map(area => (
              <fieldset key={area}>
                <legend>{area}</legend>
                {[1, 2, 3, 4, 5].map(n => (
                  <label key={n}>
                    <input type="radio" name={area} checked={evalForm.ratings[area] === n} onChange={() => setEvalForm(p => ({ ...p, ratings: { ...p.ratings, [area]: n } }))} />
                    {n}
                  </label>
                ))}
              </fieldset>
            ))}
            <p>1 is just starting, 5 is going well.</p>
            <label>What has God been teaching you?
              <textarea rows={2} maxLength={2000} value={evalForm.note} onChange={e => setEvalForm(p => ({ ...p, note: e.target.value }))} />
            </label>
            <button type="button" className={join.button} disabled={!Object.keys(evalForm.ratings).length} onClick={saveEvaluation}>Save</button>
            <button type="button" className={css.plain} onClick={() => { setShowEval(false); setEvalForm({ ratings: {}, note: '' }) }}>Cancel</button>
          </div>
        )}
      </section>
    </div>
  ) : (
    <form ref={formRef} onSubmit={submit} className={join.form}>
      {neverArrived && (
        <p role="status" className={css.again}>
          Your earlier request may not have reached us. Your answers are still here, so please send it again, or{' '}
          <button type="button" onClick={forget}>let it go</button>.
        </p>
      )}
      {!loggedIn && (
        <>
          <label>Your name<input name="name" autoComplete="name" required maxLength={120} value={who.name} onChange={e => setWho({ ...who, name: e.target.value })} /></label>
          <label>Email address<input name="email" type="email" autoComplete="email" required maxLength={254} value={who.email} onChange={e => setWho({ ...who, email: e.target.value })} /></label>
          <RobotTrap value={who.fax_number} onChange={e => setWho({ ...who, fax_number: e.target.value })} />
        </>
      )}
      <label>What would you like to grow in?
        <select value={form.focus} onChange={e => setForm({ ...form, focus: e.target.value })}>
          {[...new Set([...FOCUS_AREAS, form.focus])].map(f => <option key={f}>{f}</option>)}
        </select>
      </label>
      <label>How would you like to meet?
        <select value={form.style} onChange={e => setForm({ ...form, style: e.target.value })}>
          {MEETING_STYLES.map(s => <option key={s.id} value={s.id}>{s.label}</option>)}
        </select>
      </label>
      <label className={join.wide}><span>When are you free?<i> (if you like)</i></span>
        <input maxLength={300} value={form.availability} placeholder="Weekday evenings, Saturday mornings" onChange={e => setForm({ ...form, availability: e.target.value })} />
      </label>
      <label className={join.wide}><span>Anything your mentor should know?<i> (if you like)</i></span>
        <textarea rows={2} maxLength={4000} value={form.message} onChange={e => setForm({ ...form, message: e.target.value })} />
      </label>
      <div className={join.send}>
        <NotSent reason={error} subject={subject} lines={[...lines, who.name && `Name: ${who.name}`, who.email && `Email: ${who.email}`]} />
        <button type={buttonType} disabled={submitting} className={join.button}>{submitting ? 'Sending…' : error === 'failed' ? 'Try again' : 'Ask for a mentor'}</button>
      </div>
    </form>
  )

  return (
    <div className={`${join.card} ${css.card}`}>
      <div className={join.invite}>
        <h2>Walk with a Bible mentor</h2>
        <p>Someone to study with you, pray with you and answer your questions.</p>
        {mentors.length > 0 && (
          <ul className={css.mentors}>
            {mentors.map(m => (
              <li key={m.id}>
                {m.photo ? <img src={m.photo} alt="" /> : <span aria-hidden="true">{m.name.replace(/^(pastor|pst\.?|rev\.?|dr\.?)\s+/i, '').charAt(0)}</span>}
                <div>
                  <h3>{m.name}</h3>
                  {[m.title, m.focus, m.is_available ? m.availability : 'Not taking new people just now'].filter(Boolean).map(line => <p key={line}>{line}</p>)}
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
      <div className={join.ask}>{mine}</div>
    </div>
  )
}
