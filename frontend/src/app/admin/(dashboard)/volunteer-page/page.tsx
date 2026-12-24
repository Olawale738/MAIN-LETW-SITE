'use client'
/**
 * /admin/volunteer-page — the words and photos on letw.org/volunteer.
 * Saves to ministry-content key 'volunteer-page'. The first words live in
 * lib/volunteerPage.ts, which the public page uses too.
 */
import { useEffect, useState } from 'react'
import Link from 'next/link'
import { AlertCircle, ArrowDown, ArrowUp, CheckCircle, ExternalLink, Heart, Loader2, Plus, RotateCcw, Save, Trash2 } from 'lucide-react'
import PhotoField from '@/components/admin/PhotoField'
import OwnPhoto from '@/components/shared/OwnPhoto'
import PhotoBadge from '@/components/volunteer/PhotoBadge'
import { TEAM_ICONS } from '@/components/volunteer/teamIcons'
import volunteerCss from '@/components/volunteer/volunteer.module.css'
import { ministryContentApi } from '@/lib/api'
import type { PagePhoto } from '@/lib/pagePhoto'
import { refreshPage } from '@/lib/refreshPage'
import { VOLUNTEER_PAGE, VOLUNTEER_WHY_PHOTO, volunteerPage, type VolunteerConfig } from '@/lib/volunteerPage'

function move<T>(arr: T[], i: number, dir: 'up' | 'down'): T[] {
    const j = dir === 'up' ? i - 1 : i + 1
    if (j < 0 || j >= arr.length) return arr
    const next = arr.slice()
    ;[next[i], next[j]] = [next[j], next[i]]
    return next
}

const changed = <T,>(arr: T[], i: number, change: Partial<T>) => arr.map((x, j) => (j === i ? { ...x, ...change } : x))
const without = <T,>(arr: T[], i: number) => arr.filter((_, j) => j !== i)

export default function VolunteerPageAdmin() {
    const [cfg, setCfg] = useState<VolunteerConfig>(VOLUNTEER_PAGE)
    const [loading, setLoading] = useState(true)
    const [loadError, setLoadError] = useState(false)
    const [saving, setSaving] = useState(false)
    const [msg, setMsg] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null)

    useEffect(() => {
        ministryContentApi.get('volunteer-page')
            .then(r => setCfg(volunteerPage(r.content || {})))
            .catch(() => setLoadError(true))
            .finally(() => setLoading(false))
    }, [])

    useEffect(() => { if (msg) { const t = setTimeout(() => setMsg(null), 8000); return () => clearTimeout(t) } }, [msg])

    const edit = <K extends keyof VolunteerConfig>(part: K, change: Partial<VolunteerConfig[K]>) =>
        setCfg(prev => ({ ...prev, [part]: { ...prev[part], ...change } }))
    // Photos arrive late, so these add to whatever is on the screen by then.
    const editBadge = (i: number, change: PagePhoto & { title?: string }) =>
        setCfg(prev => ({ ...prev, hero: { ...prev.hero, badges: changed(prev.hero.badges, i, change) } }))
    const editWhyPhoto = (change: PagePhoto) =>
        setCfg(prev => ({ ...prev, why: { ...prev.why, photo: { ...prev.why.photo, ...change } } }))

    const save = async () => {
        setSaving(true)
        try {
            await ministryContentApi.update('volunteer-page', cfg as unknown as Record<string, unknown>)
            await refreshPage('/volunteer').catch(() => { /* it refreshes by itself within five minutes */ })
            setMsg({ kind: 'ok', text: 'Saved. Open letw.org/volunteer to see the change.' })
        } catch (e) {
            setMsg({ kind: 'err', text: `Not saved. ${(e as Error).message}` })
        } finally {
            setSaving(false)
        }
    }

    const reset = () => {
        if (confirm('Put back the first words and photos on the Volunteer page? Nothing changes on the website until you save.')) setCfg(VOLUNTEER_PAGE)
    }

    if (loading) return <div className="flex items-center justify-center min-h-[60vh]"><Loader2 className="w-10 h-10 animate-spin text-[#140152]" /></div>

    // Saving over words that never loaded would lose them.
    if (loadError) return (
        <div className="mx-auto max-w-xl p-8 text-center">
            <p className="text-gray-700">The page&apos;s words could not be loaded. Check your internet, then try again.</p>
            <button onClick={() => location.reload()} className="mt-4 rounded-xl bg-[#140152] px-5 py-3 font-bold text-white hover:bg-[#1d0175]">Try again</button>
        </div>
    )

    const { hero, why, departments, form, banner } = cfg
    const saveButton = (
        <button onClick={save} disabled={saving} className="inline-flex items-center gap-2 bg-[#140152] hover:bg-[#1d0175] text-white font-bold px-5 py-3 rounded-xl disabled:opacity-50">
            {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />} Save changes
        </button>
    )

    return (
        <div className="p-4 sm:p-6 max-w-5xl mx-auto pb-32">
            <div className="flex items-start justify-between flex-wrap gap-4 mb-6">
                <div>
                    <h1 className="text-3xl font-black text-[#140152] flex items-center gap-3"><Heart className="w-7 h-7 text-[#f5bb00]" /> Volunteer Page</h1>
                    <p className="text-gray-500 mt-1 text-sm">Change the words and photos on <Link href="/volunteer" target="_blank" className="text-[#140152] font-bold hover:underline inline-flex items-center gap-1">letw.org/volunteer <ExternalLink className="w-3 h-3" /></Link>.</p>
                </div>
                <div className="flex items-center gap-2">
                    <button onClick={reset} className="px-4 py-3 border border-gray-200 text-gray-600 hover:text-[#140152] hover:border-gray-300 font-bold rounded-xl text-sm inline-flex items-center gap-1.5">
                        <RotateCcw className="w-4 h-4" /> Reset
                    </button>
                    {saveButton}
                </div>
            </div>

            <Card title="1. Top of the page" sub="The gold part with the big title and the two hanging name badges.">
                <div className="grid md:grid-cols-2 gap-3">
                    <Field label="Title, first line" value={hero.title_line_1} onChange={v => edit('hero', { title_line_1: v })} />
                    <Field label="Title, second line" value={hero.title_line_2} onChange={v => edit('hero', { title_line_2: v })} />
                </div>
                <TextArea label="Short sentence" rows={2} value={hero.subtitle} onChange={v => edit('hero', { subtitle: v })} />
                <div className="mt-3"><Field label="Button" value={hero.cta_label} onChange={v => edit('hero', { cta_label: v })} /></div>
                {hero.badges.map((badge, i) => (
                    <fieldset key={i} className="mt-5 space-y-3 border-t border-gray-100 pt-4">
                        <legend className="text-sm font-bold text-[#140152]">{i ? 'Second badge' : 'First badge'}</legend>
                        <PhotoField
                            photo={badge} label={i ? 'Photo for the second badge' : 'Photo for the first badge'} hint="A tall photo of one person, smiling, fits best."
                            example="An usher smiling at the church door" previewClass="w-44" onEdit={change => editBadge(i, change)}
                            preview={<div className={`${volunteerCss.page} rounded-xl p-3`} style={{ background: '#f5bb00', '--ground': '#f5bb00' } as React.CSSProperties}><PhotoBadge badge={badge} place={i} /></div>}
                        />
                        <Field label="Words on the badge" value={badge.title} onChange={v => editBadge(i, { title: v })} />
                    </fieldset>
                ))}
            </Card>

            <Card title="2. Why serve?" sub="The wide photo and the reasons beside it.">
                <PhotoField
                    photo={why.photo} label="Photo beside the reasons" hint="A photo of people serving or worshipping together fits best."
                    example="Our choir laughing after rehearsal" previewClass="w-44" onEdit={editWhyPhoto}
                    preview={<div className={`${volunteerCss.whyPhoto} rounded-xl`} style={{ height: 'auto', aspectRatio: '720 / 820' }}><OwnPhoto photo={why.photo} first={VOLUNTEER_WHY_PHOTO} /></div>}
                />
                <div className="mt-4"><Field label="Heading" value={why.heading} onChange={v => edit('why', { heading: v })} /></div>
                {why.points.map((p, i) => (
                    <ItemFrame key={i} index={i} total={why.points.length} onMove={dir => edit('why', { points: move(why.points, i, dir) })} onDelete={() => edit('why', { points: without(why.points, i) })}>
                        <Field label="Reason" value={p.title} onChange={v => edit('why', { points: changed(why.points, i, { title: v }) })} />
                        <TextArea label="One sentence about it" rows={2} value={p.desc} onChange={v => edit('why', { points: changed(why.points, i, { desc: v }) })} />
                    </ItemFrame>
                ))}
                <AddButton label="Add a reason" onClick={() => edit('why', { points: [...why.points, { title: 'New reason', desc: '' }] })} />
            </Card>

            <Card title="3. Teams" sub="People choose one of these in the form. Give each team its own name.">
                <Field label="Question" value={departments.heading} onChange={v => edit('departments', { heading: v })} />
                {departments.items.map((d, i) => (
                    <ItemFrame key={i} index={i} total={departments.items.length} onMove={dir => edit('departments', { items: move(departments.items, i, dir) })} onDelete={() => edit('departments', { items: without(departments.items, i) })}>
                        <div className="grid md:grid-cols-2 gap-3">
                            <IconPicker value={d.icon} onChange={v => edit('departments', { items: changed(departments.items, i, { icon: v }) })} />
                            <Field label="Team name" value={d.title} onChange={v => edit('departments', { items: changed(departments.items, i, { title: v }) })} />
                        </div>
                        <TextArea label="What the team does" rows={2} value={d.desc} onChange={v => edit('departments', { items: changed(departments.items, i, { desc: v }) })} />
                    </ItemFrame>
                ))}
                <AddButton label="Add a team" onClick={() => edit('departments', { items: [...departments.items, { icon: 'Users', title: 'New team', desc: '' }] })} />
            </Card>

            <Card title="4. The form" sub="The words around the form, and the thank you after someone sends it.">
                <Field label="Heading" value={form.heading} onChange={v => edit('form', { heading: v })} />
                <TextArea label="Short sentence" rows={2} value={form.sub} onChange={v => edit('form', { sub: v })} />
                <div className="mt-3"><Field label="Send button" value={form.submit_label} onChange={v => edit('form', { submit_label: v })} /></div>

                <div className="border-t border-gray-100 mt-4 pt-4">
                    <Field label="Question about time" value={form.availability_heading} onChange={v => edit('form', { availability_heading: v })} />
                    <p className="mb-2 mt-3 text-xs font-semibold text-gray-500">Times to choose from</p>
                    {form.availability_options.map((opt, i) => (
                        <div key={i} className="flex items-center gap-2 mb-2">
                            <input value={opt} aria-label={`Time ${i + 1}`} onChange={e => edit('form', { availability_options: form.availability_options.map((x, j) => (j === i ? e.target.value : x)) })} className={`${inp} flex-1`} />
                            <button onClick={() => edit('form', { availability_options: without(form.availability_options, i) })} aria-label={`Remove ${opt}`} className="p-2 text-red-500 hover:text-red-700"><Trash2 className="w-4 h-4" /></button>
                        </div>
                    ))}
                    <AddButton label="Add a time" onClick={() => edit('form', { availability_options: [...form.availability_options, 'New time'] })} />
                </div>

                <div className="border-t border-gray-100 mt-4 pt-4">
                    <Field label="Thank you heading" value={form.success_heading} onChange={v => edit('form', { success_heading: v })} />
                    <TextArea label="Thank you words" rows={2} value={form.success_body} onChange={v => edit('form', { success_body: v })} />
                </div>
            </Card>

            <Card title="5. The verse" sub="The Bible verse at the bottom of the page.">
                <TextArea label="Verse" rows={2} value={banner.quote} onChange={v => edit('banner', { quote: v })} />
                <div className="grid md:grid-cols-2 gap-3 mt-3">
                    <Field label="Where it is in the Bible" value={banner.ref} onChange={v => edit('banner', { ref: v })} />
                    <Field label="Button to the Contact page" value={banner.ask_label} onChange={v => edit('banner', { ask_label: v })} />
                </div>
            </Card>

            <div className="sticky bottom-4 mt-8 z-30">
                <div className="bg-white border border-gray-200 shadow-lg rounded-2xl p-3 flex flex-wrap items-center justify-end gap-3">
                    <div role="status" className="mr-auto pl-2">
                        {msg && (
                            <p className={`flex items-center gap-2 text-sm font-semibold ${msg.kind === 'ok' ? 'text-green-700' : 'text-red-700'}`}>
                                {msg.kind === 'ok' ? <CheckCircle className="w-5 h-5 shrink-0" /> : <AlertCircle className="w-5 h-5 shrink-0" />}{msg.text}
                            </p>
                        )}
                    </div>
                    {saveButton}
                </div>
            </div>
        </div>
    )
}

// ── Local widgets ──────────────────────────────────────────────────────

const lbl = 'mb-1.5 block text-xs font-semibold text-gray-500'
const inp = 'w-full border border-gray-200 rounded-lg px-3 py-2.5 text-sm'

function Card({ title, sub, children }: { title: string; sub: string; children: React.ReactNode }) {
    return (
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5 md:p-6 mb-5">
            <h2 className="font-black text-[#140152] mb-1">{title}</h2>
            <p className="text-xs text-gray-500 mb-4">{sub}</p>
            {children}
        </div>
    )
}

function Field({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
    return (
        <label className="block">
            <span className={lbl}>{label}</span>
            <input value={value} onChange={e => onChange(e.target.value)} className={inp} />
        </label>
    )
}

function TextArea({ label, value, onChange, rows }: { label: string; value: string; onChange: (v: string) => void; rows: number }) {
    return (
        <label className="mt-3 block">
            <span className={lbl}>{label}</span>
            <textarea value={value} onChange={e => onChange(e.target.value)} rows={rows} className={`${inp} resize-y`} />
        </label>
    )
}

function IconPicker({ value, onChange }: { value: string; onChange: (v: string) => void }) {
    return (
        <label className="block">
            <span className={lbl}>Icon</span>
            <select value={value} onChange={e => onChange(e.target.value)} className={inp}>
                {Object.keys(TEAM_ICONS).map(n => <option key={n} value={n}>{n}</option>)}
            </select>
        </label>
    )
}

function ItemFrame({ index, total, onMove, onDelete, children }: { index: number; total: number; onMove: (d: 'up' | 'down') => void; onDelete: () => void; children: React.ReactNode }) {
    return (
        <div className="border border-gray-200 rounded-xl p-3 mt-2">
            <div className="flex items-center justify-between mb-2">
                <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-gray-400">#{index + 1}</span>
                <div className="flex items-center gap-1">
                    <button onClick={() => onMove('up')} disabled={index === 0} aria-label="Move up" className="p-1 text-gray-400 hover:text-[#140152] disabled:opacity-30"><ArrowUp className="w-4 h-4" /></button>
                    <button onClick={() => onMove('down')} disabled={index === total - 1} aria-label="Move down" className="p-1 text-gray-400 hover:text-[#140152] disabled:opacity-30"><ArrowDown className="w-4 h-4" /></button>
                    <button onClick={onDelete} aria-label="Remove" className="p-1 text-red-500 hover:text-red-700"><Trash2 className="w-4 h-4" /></button>
                </div>
            </div>
            {children}
        </div>
    )
}

function AddButton({ label, onClick }: { label: string; onClick: () => void }) {
    return (
        <button onClick={onClick} className="mt-3 inline-flex items-center gap-2 px-4 py-2 border-2 border-dashed border-gray-300 hover:border-[#140152] text-sm font-bold text-gray-600 rounded-lg">
            <Plus className="w-4 h-4" /> {label}
        </button>
    )
}
