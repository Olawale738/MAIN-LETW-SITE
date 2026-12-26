'use client'

import React, { useEffect, useState } from 'react'
import Link from 'next/link'
import { ExternalLink, Loader2, Plus, Trash2 } from 'lucide-react'
import { add, box, inp, Rows, SaveBar, Text, type Note } from '@/components/admin/WordFields'
import { ApiError, ministryContentApi } from '@/lib/api'
import { childrenWords, goodClasses, OLDEST, type ChildClass, type ChildrenWords, type SafetyFact } from '@/lib/ministryPages'
import { refreshPage } from '@/lib/refreshPage'

const NOT_READY = 'The church server needs its newest update first. On Render, open letw-backend, choose Manual Deploy, then Deploy latest commit.'
const notReady = (e: unknown) => e instanceof ApiError && e.status === 400

const tick = 'flex min-h-11 items-center gap-3 font-semibold text-gray-800'

/** Everything on /children: words, classes, the pick-up code and what keeps children safe. */
export default function ChildrenPageEditor() {
    const [words, setWords] = useState<ChildrenWords | null>(null)
    const [problem, setProblem] = useState('')
    const [saving, setSaving] = useState(false)
    const [msg, setMsg] = useState<Note | null>(null)

    useEffect(() => {
        ministryContentApi.get('children')
            .then(r => setWords(childrenWords(r.content || {})))
            .catch(e => setProblem(notReady(e) ? NOT_READY : 'The page could not be loaded. Check your internet, then open this page again.'))
    }, [])

    const set = <K extends keyof ChildrenWords>(key: K, value: ChildrenWords[K]) => {
        setMsg(null)
        setWords(prev => prev && { ...prev, [key]: value })
    }

    const save = async () => {
        if (!words) return
        const named = words.classes.filter(c => c.name.trim())
        if (!named.length || goodClasses(named).length !== named.length) {
            setMsg({ ok: false, text: 'Not saved. Each class needs a name, and must go up to an older age than the class before it.' })
            return
        }
        setSaving(true)
        try {
            const titled = <T extends { title: string }>(rows: T[]) => rows.filter(r => r.title.trim())
            const clean = { ...words, classes: named, programs: titled(words.programs), pickup_steps: titled(words.pickup_steps), safety: words.safety.filter(f => f.text.trim()) }
            await ministryContentApi.update('children', clean as unknown as Record<string, unknown>)
            await refreshPage('/children').catch(() => { /* it refreshes by itself within five minutes */ })
            setWords(childrenWords(clean as unknown as Record<string, unknown>))
            setMsg({ ok: true, text: 'Saved. Open the Children’s page to see the change.' })
        } catch (e) {
            setMsg({ ok: false, text: `Not saved. ${notReady(e) ? NOT_READY : (e as Error).message}` })
        } finally {
            setSaving(false)
        }
    }

    if (problem) return <p role="alert" className="mx-auto mt-8 max-w-4xl rounded-2xl border border-amber-200 bg-amber-50 p-5 text-amber-900">{problem}</p>
    if (!words) return <Loader2 className="mx-auto mt-20 h-10 w-10 animate-spin text-[#140152]" />

    type Texts = { [K in keyof ChildrenWords]: ChildrenWords[K] extends string ? K : never }[keyof ChildrenWords]
    const text = (key: Texts, name: string, rows?: number) => <Text label={name} value={words[key]} rows={rows} onChange={v => set(key, v)} />
    const fact = (i: number, change: Partial<SafetyFact>) => set('safety', words.safety.map((f, k) => k === i ? { ...f, ...change } : f))

    return (
        <div className="mx-auto max-w-4xl p-4 pb-32 sm:p-8 sm:pb-32">
            <h1 className="text-3xl font-black text-[#140152]">Children’s page</h1>
            <p className="mt-1 text-gray-600">
                Change <Link href="/children" target="_blank" className="inline-flex items-center gap-1 font-bold text-[#140152] hover:underline">letw.org/children <ExternalLink className="h-3.5 w-3.5" /></Link>. An empty box shows the first words again. To change the photo, open <Link href="/admin/ministries/photos" className="font-bold text-[#140152] hover:underline">Page Photos</Link>.
            </p>

            <section className={box}>
                <h2 className="font-black text-[#140152]">How you keep children safe</h2>
                <p className="mt-1 text-gray-600">Parents trust these words. Tick only what is true today. What is not ticked is not on the page.</p>
                <ul className="mt-3 grid gap-2">
                    {words.safety.map((f, i) => (
                        <li key={i} className="flex items-center gap-3">
                            <label className="grid h-11 w-11 shrink-0 cursor-pointer place-content-center rounded-lg hover:bg-gray-100">
                                <input type="checkbox" aria-label={`Show: ${f.text || `fact ${i + 1}`}`} checked={f.show} onChange={e => fact(i, { show: e.target.checked })} className="h-5 w-5 accent-[#140152]" />
                            </label>
                            <input aria-label={`Safety fact ${i + 1}`} value={f.text} onChange={e => fact(i, { text: e.target.value })} className={`${inp} !mt-0`} />
                            <button type="button" aria-label={`Remove safety fact ${i + 1}`} onClick={() => set('safety', words.safety.filter((_, k) => k !== i))} className="grid h-11 w-11 shrink-0 place-content-center rounded-lg text-red-700 hover:bg-gray-100"><Trash2 className="h-5 w-5" /></button>
                        </li>
                    ))}
                </ul>
                <button type="button" className={add} onClick={() => set('safety', [...words.safety, { text: '', show: true }])}><Plus className="h-4 w-4" /> Add your own</button>
                <div className="mt-4">{text('safety_heading', 'Heading')}</div>
            </section>

            <section className={box}>
                <h2 className="font-black text-[#140152]">The pick-up code</h2>
                <p className="mt-1 text-gray-600">The code is given out in <Link href="/admin/children-checkin" className="font-bold text-[#140152] hover:underline">Children Check-In</Link>. If you do not use it, turn this off.</p>
                <label className={`${tick} mt-2`}>
                    <input type="checkbox" checked={words.pickup} onChange={e => set('pickup', e.target.checked)} className="h-5 w-5 accent-[#140152]" />
                    Tell parents about the pick-up code
                </label>
                {words.pickup && (
                    <>
                        <div className="mt-2">{text('pickup_heading', 'Heading')}</div>
                        <Rows list={words.pickup_steps} name="Step" blank={{ title: '', desc: '' }} onChange={v => set('pickup_steps', v)}>
                            {(p, edit) => (
                                <>
                                    <Text label="Step" value={p.title} onChange={title => edit({ title })} />
                                    <Text label="What happens" rows={2} value={p.desc} onChange={desc => edit({ desc })} />
                                </>
                            )}
                        </Rows>
                    </>
                )}
            </section>

            <section className={box}>
                <h2 className="font-black text-[#140152]">Top of the page</h2>
                <div className="mt-3 grid gap-3">
                    {text('hero_title', 'Heading')}
                    {text('hero_description', 'Sentence under it', 3)}
                    {text('hero_primary_cta', 'Button')}
                </div>
            </section>

            <section className={box}>
                <h2 className="font-black text-[#140152]">Classes</h2>
                <div className="mt-3 grid gap-3">
                    {text('classes_heading', 'Heading')}
                    {text('classes_subtitle', 'Sentence under it')}
                    {text('classes_text', 'What parents see before they tap an age', 2)}
                </div>
                <Rows<ChildClass> list={words.classes} name="Class" blank={{ name: '', to: Math.min(OLDEST, (words.classes.at(-1)?.to ?? -1) + 1), text: '' }} onChange={v => set('classes', v)}>
                    {(c, edit) => (
                        <>
                            <div className="grid gap-3 sm:grid-cols-2">
                                <Text label="Name" value={c.name} onChange={name => edit({ name })} />
                                <label className="block text-sm font-semibold text-gray-700">Up to and including age
                                    <input type="number" min={0} max={OLDEST} value={Number.isNaN(c.to) ? '' : c.to} onChange={e => edit({ to: e.target.valueAsNumber })} className={inp} />
                                </label>
                            </div>
                            <Text label="What the class is like" rows={2} value={c.text} onChange={v => edit({ text: v })} />
                        </>
                    )}
                </Rows>
            </section>

            <section className={box}>
                <h2 className="font-black text-[#140152]">What children can join</h2>
                <div className="mt-3">{text('programs_heading', 'Heading')}</div>
                <Rows list={words.programs} name="Program" blank={{ title: '', badge: '', desc: '' }} onChange={v => set('programs', v)}>
                    {(p, edit) => (
                        <>
                            <div className="grid gap-3 sm:grid-cols-2">
                                <Text label="Name" value={p.title} onChange={title => edit({ title })} />
                                <Text label="When" value={p.badge} onChange={badge => edit({ badge })} />
                            </div>
                            <Text label="What it is" rows={2} value={p.desc} onChange={desc => edit({ desc })} />
                        </>
                    )}
                </Rows>
            </section>

            <section className={box}>
                <h2 className="font-black text-[#140152]">The form</h2>
                <div className="mt-3 grid gap-3">
                    {text('join_heading', 'Heading')}
                    {text('join_description', 'Sentence under it', 2)}
                </div>
            </section>

            <SaveBar msg={msg} saving={saving} onSave={save} />
        </div>
    )
}
