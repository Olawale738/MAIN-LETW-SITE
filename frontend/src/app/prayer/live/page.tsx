'use client'
import Link from 'next/link'
import { useEffect, useState } from 'react'
import { Heart, Send, Loader2, CheckCircle2, ShieldCheck, Users } from 'lucide-react'
import { NotSent, RobotTrap, showThanks, whyNotSent, type NotSentReason } from '@/components/contact/formHelp'
import { useFormReady } from '@/components/contact/useFormReady'
import { intercessionApi } from '@/lib/api'

const CATEGORIES = ['Health', 'Family', 'Finance', 'Salvation', 'Work', 'Relationship', 'Spiritual', 'Other']

export default function LivePrayerPage() {
    const [text, setText] = useState('')
    const [category, setCategory] = useState('')
    const [displayName, setDisplayName] = useState('')
    const [anonymous, setAnonymous] = useState(false)
    const [fax, setFax] = useState('')
    const [online, setOnline] = useState<number | null>(null)
    const [submitting, setSubmitting] = useState(false)
    const [problem, setProblem] = useState<NotSentReason | ''>('')
    // Who has the request, or null when nobody was on the line.
    const [sent, setSent] = useState<{ to: string | null } | null>(null)
    const { form: formRef, buttonType } = useFormReady()

    useEffect(() => {
        const tick = () => intercessionApi.onlineCount().then(r => setOnline(r.online)).catch(() => {})
        tick()
        const id = setInterval(tick, 15000)
        return () => clearInterval(id)
    }, [])

    const submit = async (e: React.FormEvent) => {
        e.preventDefault()
        if (!text.trim()) return
        setSubmitting(true); setProblem('')
        try {
            const r = await intercessionApi.submitRequest({
                text,
                display_name: anonymous ? 'A child of God' : (displayName || 'A child of God'),
                category: category || undefined,
                is_anonymous: anonymous,
                fax_number: fax,
            })
            setSent({ to: r.assigned_intercessor })
            setText(''); setCategory(''); setDisplayName('')
        } catch (err) {
            setProblem(whyNotSent(err))
        } finally {
            setSubmitting(false)
        }
    }

    if (sent) return (
        <main className="min-h-screen bg-gradient-to-b from-[#140152] via-[#1a0270] to-[#140152] text-white flex items-center justify-center p-6">
            <div ref={showThanks} tabIndex={-1} className="bg-white text-gray-800 rounded-3xl shadow-2xl p-8 sm:p-10 max-w-lg w-full text-center outline-none">
                <CheckCircle2 className="w-16 h-16 text-green-500 mx-auto mb-4" />
                <h1 className="text-3xl font-black text-[#140152]">We have your request.</h1>
                <p className="text-gray-600 mt-3 leading-relaxed">
                    {sent.to
                        ? <><strong>{sent.to}</strong> from our prayer team is on the line and will pray for you.</>
                        : 'Nobody is on the line at this moment. Our prayer team will pray for you as soon as they see it.'}
                </p>
                <p className="text-gray-600 mt-3 leading-relaxed">
                    Would you like us to contact you? Leave your details on the <Link href="/prayer" className="font-bold text-[#140152] underline underline-offset-4">prayer page</Link>.
                </p>
                <button onClick={() => setSent(null)} className="mt-6 text-sm font-bold text-[#140152] hover:underline">Submit another request</button>
            </div>
        </main>
    )

    return (
        <main className="min-h-screen bg-gradient-to-b from-[#140152] via-[#1a0270] to-[#140152] text-white">
            <section className="max-w-2xl mx-auto px-4 sm:px-6 pt-32 pb-8 text-center">
                <p className="text-[#f5bb00] font-bold tracking-[0.3em] text-xs uppercase mb-3 inline-flex items-center gap-2"><Heart className="w-3.5 h-3.5" /> Live prayer line</p>
                <h1 className="text-4xl md:text-5xl font-black leading-tight">Tell us. We're praying.</h1>
                <p className="text-white/70 mt-4 text-lg">
                    {online === 0
                        ? 'Nobody is on the line right now. Leave your request, and our prayer team will pray as soon as they see it.'
                        : 'Leave your request, and someone from our prayer team will pray for you.'}
                </p>

                {!!online && (
                    <div className="mt-6 inline-flex items-center gap-2 bg-white/10 backdrop-blur rounded-full px-4 py-2 text-sm">
                        <span className="w-2 h-2 rounded-full bg-green-400 animate-pulse" />
                        <Users className="w-3.5 h-3.5" />
                        <span><strong>{online}</strong> {online === 1 ? 'person is' : 'people are'} on the line now</span>
                    </div>
                )}
            </section>

            <section className="max-w-2xl mx-auto px-4 sm:px-6 pb-24">
                <form ref={formRef} onSubmit={submit} className="relative bg-white text-gray-800 rounded-3xl shadow-2xl p-6 sm:p-8">
                    <RobotTrap value={fax} onChange={e => setFax(e.target.value)} />
                    <label htmlFor="request" className="text-xs font-bold uppercase tracking-wider text-gray-500 block mb-1">What can we pray about?</label>
                    <textarea id="request" required maxLength={5000} value={text} onChange={e => setText(e.target.value)} rows={5} placeholder="Be as honest as you need to be. Only the church office and the prayer team see this."
                        className="w-full border border-gray-200 rounded-xl px-4 py-3 text-sm mb-4" />

                    <label className="text-xs font-bold uppercase tracking-wider text-gray-500 block mb-1">Category (optional)</label>
                    <div className="flex flex-wrap gap-1.5 mb-4">
                        {CATEGORIES.map(c => (
                            <button key={c} type="button" aria-pressed={category === c} onClick={() => setCategory(category === c ? '' : c)}
                                className={`text-xs font-bold px-3 py-1.5 rounded-full border ${category === c ? 'bg-[#140152] text-white border-[#140152]' : 'border-gray-200 hover:bg-gray-50 text-gray-600'}`}>
                                {c}
                            </button>
                        ))}
                    </div>

                    <label className="flex items-center gap-2 text-sm mb-4 cursor-pointer">
                        <input type="checkbox" checked={anonymous} onChange={e => setAnonymous(e.target.checked)} />
                        <ShieldCheck className="w-4 h-4 text-gray-400" />
                        <span>Stay anonymous (we see only "A child of God")</span>
                    </label>

                    {!anonymous && (
                        <>
                            <label htmlFor="first-name" className="text-xs font-bold uppercase tracking-wider text-gray-500 block mb-1">First name (or how we should call you)</label>
                            <input id="first-name" maxLength={200} value={displayName} onChange={e => setDisplayName(e.target.value)} placeholder="e.g. Sarah" className="w-full border border-gray-200 rounded-xl px-4 py-3 text-sm mb-4" />
                        </>
                    )}

                    <div className={problem && 'mb-4'}>
                        <NotSent reason={problem} subject="Prayer request" lines={[!anonymous && displayName, category, text]} />
                    </div>

                    <button type={buttonType} disabled={submitting}
                        className="w-full bg-[#140152] hover:bg-[#1d0175] text-white font-black px-6 py-4 rounded-xl text-lg inline-flex items-center justify-center gap-2 disabled:opacity-50">
                        {submitting ? <Loader2 className="w-5 h-5 animate-spin" /> : <Send className="w-5 h-5" />}
                        Send to a prayer warrior
                    </button>
                    <p className="text-xs text-gray-500 text-center mt-4">"The effectual fervent prayer of a righteous man availeth much." — James 5:16</p>
                </form>
            </section>
        </main>
    )
}
