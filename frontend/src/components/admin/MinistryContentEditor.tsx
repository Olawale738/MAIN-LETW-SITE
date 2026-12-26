'use client'

import React, { useEffect, useState } from 'react'
import Link from 'next/link'
import { ArrowLeft, ExternalLink, Loader2, Plus, Trash2 } from 'lucide-react'
import { SPOTS, spotFor, type CustomSection, type CustomSectionKind, type Spot } from '@/components/ministry/MinistryCustomSection'
import { add, box, inp, lbl, Rows, SaveBar, Text, type Note } from '@/components/admin/WordFields'
import { ministryContentApi } from '@/lib/api'
import { ministryWords, type MinistryWords, type Way } from '@/lib/ministryPages'
import { refreshPage } from '@/lib/refreshPage'

const KINDS: Record<CustomSectionKind, string> = { text: 'Words', scripture: 'Bible verse', cards: 'Short points', cta: 'Button' }

interface Props {
    ministryKey: 'women' | 'men'
    label: string
    livePath: string
    /** The words the page starts with. */
    first: MinistryWords
}

/** Every word on /men or /women, and extra sections of the church's own. */
export default function MinistryContentEditor({ ministryKey, label, livePath, first }: Props) {
    const [words, setWords] = useState<MinistryWords | null>(null)
    const [sections, setSections] = useState<CustomSection[]>([])
    const [problem, setProblem] = useState('')
    const [saving, setSaving] = useState(false)
    const [msg, setMsg] = useState<Note | null>(null)

    useEffect(() => {
        ministryContentApi.get(ministryKey).then(r => {
            const saved = r.content || {}
            setWords(ministryWords(first, saved))
            if (Array.isArray(saved.custom_sections)) setSections(saved.custom_sections)
        }).catch(() => setProblem('The page could not be loaded. Check your internet, then open this page again.'))
    }, [ministryKey, first])

    const set = <K extends keyof MinistryWords>(key: K, value: MinistryWords[K]) => {
        setMsg(null)
        setWords(prev => prev && { ...prev, [key]: value })
    }

    const save = async () => {
        if (!words) return
        setSaving(true)
        try {
            const titled = <T extends { title: string }>(rows: T[]) => rows.filter(r => r.title.trim())
            await ministryContentApi.update(ministryKey, { ...words, programs: titled(words.programs), pillars: titled(words.pillars), custom_sections: sections })
            await refreshPage(livePath).catch(() => { /* it refreshes by itself within five minutes */ })
            setMsg({ ok: true, text: `Saved. Open the ${label} page to see the change.` })
        } catch (e) {
            setMsg({ ok: false, text: `Not saved. ${(e as Error).message}` })
        } finally {
            setSaving(false)
        }
    }

    if (problem) return <p role="alert" className="rounded-2xl border border-amber-200 bg-amber-50 p-5 text-amber-900">{problem}</p>
    if (!words) return <Loader2 className="mx-auto mt-20 h-10 w-10 animate-spin text-[#140152]" />

    const text = (key: Exclude<keyof MinistryWords, 'programs' | 'pillars'>, name: string, rows?: number) =>
        <Text label={name} value={words[key]} rows={rows} onChange={v => set(key, v)} />

    return (
        <div className="mx-auto max-w-4xl pb-32">
            <Link href={`/admin/${ministryKey}`} className="inline-flex min-h-11 items-center gap-2 text-sm font-bold text-[#140152] hover:underline"><ArrowLeft className="h-4 w-4" /> {label}</Link>
            <h1 className="mt-2 text-3xl font-black text-[#140152]">{label} page</h1>
            <p className="mt-1 text-gray-600">
                Change the words on <Link href={livePath} target="_blank" className="inline-flex items-center gap-1 font-bold text-[#140152] hover:underline">letw.org{livePath} <ExternalLink className="h-3.5 w-3.5" /></Link>. An empty box shows the first words again. To change the photo, open <Link href="/admin/ministries/photos" className="font-bold text-[#140152] hover:underline">Page Photos</Link>.
            </p>

            <section className={box}>
                <h2 className="font-black text-[#140152]">Top of the page</h2>
                <div className="mt-3 grid gap-3">
                    {text('hero_title', 'Heading')}
                    {text('hero_description', 'Sentence under it', 3)}
                    {text('hero_primary_cta', 'Button')}
                </div>
            </section>

            <section className={box}>
                <h2 className="font-black text-[#140152]">{ministryKey === 'men' ? 'The wall' : 'The table'}</h2>
                <div className="mt-3 grid gap-3">
                    {text('programs_heading', 'Heading')}
                    {text('programs_subtitle', 'Sentence under it', 2)}
                </div>
                <Rows<Way> list={words.programs} name="Program" blank={{ title: '', badge: '', desc: '' }} onChange={v => set('programs', v)}>
                    {(p, edit) => (
                        <>
                            <div className="grid gap-3 sm:grid-cols-2">
                                <Text label="Name" value={p.title} onChange={title => edit({ title })} />
                                <Text label="When, or who it is for" value={p.badge} onChange={badge => edit({ badge })} />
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

            <section className={box}>
                <h2 className="font-black text-[#140152]">The navy card</h2>
                <div className="mt-3 grid gap-3">{text('pillars_heading', 'Heading')}</div>
                <Rows list={words.pillars} name="Point" blank={{ title: '', desc: '' }} onChange={v => set('pillars', v)}>
                    {(p, edit) => (
                        <>
                            <Text label="Name" value={p.title} onChange={title => edit({ title })} />
                            <Text label="What it means" rows={2} value={p.desc} onChange={desc => edit({ desc })} />
                        </>
                    )}
                </Rows>
            </section>

            <section className={box}>
                <h2 className="font-black text-[#140152]">Bible verse</h2>
                <p className="mt-1 text-gray-600">{ministryKey === 'men' ? 'It is at the bottom of the navy card.' : 'It is on the table, between the seats.'}</p>
                <div className="mt-3 grid gap-3">
                    {text('verse_text', 'Verse', 2)}
                    {text('verse_ref', 'Where it is from')}
                </div>
            </section>

            <section className={box}>
                <h2 className="font-black text-[#140152]">Your own sections</h2>
                <p className="mt-1 text-gray-600">Add something new to the page: an announcement, a verse, a few points or a button.</p>
                {sections.map((s, i) => {
                    const edit = (change: Partial<CustomSection>) => { setMsg(null); setSections(prev => prev.map((x, k) => k === i ? { ...x, ...change } : x)) }
                    return (
                        <div key={s.id || i} className="mt-4 grid gap-3 rounded-xl border border-gray-200 bg-gray-50 p-4">
                            <div className="flex items-center justify-between">
                                <p className="text-sm font-bold text-gray-600">{KINDS[s.kind]}</p>
                                <button type="button" aria-label={`Remove section ${i + 1}`} onClick={() => setSections(prev => prev.filter((_, k) => k !== i))} className="grid h-10 w-10 place-content-center rounded-lg text-red-700 hover:bg-gray-200"><Trash2 className="h-5 w-5" /></button>
                            </div>
                            <div className="grid gap-3 sm:grid-cols-2">
                                <label className={lbl}>Where it goes
                                    <select value={spotFor(s.position)} onChange={e => edit({ position: e.target.value as Spot })} className={inp}>
                                        {Object.entries(SPOTS).map(([k, name]) => <option key={k} value={k}>{name}</option>)}
                                    </select>
                                </label>
                                <label className={lbl}>Color
                                    <select value={s.bg || 'white'} onChange={e => edit({ bg: e.target.value as CustomSection['bg'] })} className={inp}>
                                        <option value="white">White</option><option value="tint">Pale</option><option value="dark">Navy</option>
                                    </select>
                                </label>
                            </div>
                            {s.kind !== 'scripture' && <Text label="Heading" value={s.heading || ''} onChange={heading => edit({ heading })} />}
                            {s.kind !== 'cards' && <Text label={s.kind === 'scripture' ? 'Verse' : 'Words'} rows={3} value={s.body || ''} onChange={body => edit({ body })} />}
                            {s.kind === 'scripture' && <Text label="Where it is from" value={s.reference || ''} onChange={reference => edit({ reference })} />}
                            {s.kind === 'cta' && (
                                <div className="grid gap-3 sm:grid-cols-2">
                                    <Text label="Button" value={s.button_text || ''} onChange={button_text => edit({ button_text })} />
                                    <Text label="Where it goes, like /events" value={s.button_link || ''} onChange={button_link => edit({ button_link })} />
                                </div>
                            )}
                            {s.kind === 'cards' && (
                                <Rows<{ title?: string; desc?: string }> list={s.items ?? []} name="Point" blank={{ title: '', desc: '' }} onChange={items => edit({ items })}>
                                    {(c, change) => (
                                        <>
                                            <Text label="Name" value={c.title || ''} onChange={title => change({ title })} />
                                            <Text label="Words" rows={2} value={c.desc || ''} onChange={desc => change({ desc })} />
                                        </>
                                    )}
                                </Rows>
                            )}
                        </div>
                    )
                })}
                <div className="flex flex-wrap gap-x-3">
                    {(Object.keys(KINDS) as CustomSectionKind[]).map(kind => (
                        <button key={kind} type="button" className={add} onClick={() => setSections(prev => [...prev, { id: crypto.randomUUID(), position: 'after_hero', kind, bg: kind === 'scripture' ? 'dark' : 'tint' }])}><Plus className="h-4 w-4" /> {KINDS[kind]}</button>
                    ))}
                </div>
            </section>

            <SaveBar msg={msg} saving={saving} onSave={save} />
        </div>
    )
}
