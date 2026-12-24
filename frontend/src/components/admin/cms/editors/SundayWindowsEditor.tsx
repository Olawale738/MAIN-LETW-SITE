import React, { useEffect, useRef, useState } from 'react'
import { ImageUp, Loader2, Undo2 } from 'lucide-react'
import WindowPhoto from '@/components/cms/blocks/WindowPhoto'
import { cmsApi } from '@/lib/api'
import { webPhoto } from '@/lib/webPhoto'
import { SUNDAY_WINDOWS, type SundayWindow, type SundayWindowsData } from '@/lib/sundayBlocks'

interface Props { data: SundayWindowsData; onChange: (d: SundayWindowsData) => void }

const PLACES = ['Left window', 'Middle window (the tall one)', 'Right window']
const FIRST_PHOTO: Partial<SundayWindow> = { photo: undefined, photo_alt: undefined, photo_x: undefined, photo_y: undefined, photo_zoom: undefined }

const inp = "w-full border border-gray-200 rounded-lg px-2.5 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#140152]/30"
const lbl = "block text-xs font-semibold text-gray-500 mb-1"

export default function SundayWindowsEditor({ data, onChange }: Props) {
    // An upload takes a while. What was typed meanwhile must not be lost.
    const latest = useRef({ data, onChange })
    useEffect(() => { latest.current = { data, onChange } })

    const all = (d: SundayWindowsData) => SUNDAY_WINDOWS.windows!.map((w, i) => d.windows?.[i] ?? w)
    const edit = (i: number, change: Partial<SundayWindow>) => {
        const now = latest.current
        const next = { ...now.data, windows: all(now.data).map((w, j) => (j === i ? { ...w, ...change } : w)) }
        latest.current = { ...now, data: next }
        now.onChange(next)
    }

    return (
        <div className="space-y-4">
            <label className="block"><span className={lbl}>Heading (press Enter to start a second line)</span><textarea value={data.title || ''} onChange={e => onChange({ ...data, title: e.target.value })} rows={2} className={inp} /></label>
            <label className="block"><span className={lbl}>Short sentence beside it</span><textarea value={data.text || ''} onChange={e => onChange({ ...data, text: e.target.value })} rows={2} className={inp} /></label>
            {all(data).map((w, i) => (
                <fieldset key={PLACES[i]} className="space-y-3 border-t border-gray-100 pt-4">
                    <legend className="text-sm font-bold text-[#140152]">{PLACES[i]}</legend>
                    <PhotoField window={w} place={i} onEdit={change => edit(i, change)} />
                    <label className="block"><span className={lbl}>Title</span><input value={w.title} onChange={e => edit(i, { title: e.target.value })} className={inp} /></label>
                    <label className="block"><span className={lbl}>Words (up to about 20 looks best)</span><textarea value={w.text} onChange={e => edit(i, { text: e.target.value })} rows={2} className={inp} /></label>
                    <div className="grid grid-cols-2 gap-3">
                        <label className="block"><span className={lbl}>Link words (optional)</span><input value={w.link_text || ''} onChange={e => edit(i, { link_text: e.target.value })} className={inp} /></label>
                        <label className="block"><span className={lbl}>Link goes to</span><input value={w.link || ''} onChange={e => edit(i, { link: e.target.value })} placeholder="/children" className={inp} /></label>
                    </div>
                </fieldset>
            ))}
        </div>
    )
}

function PhotoField({ window: w, place, onEdit }: { window: SundayWindow; place: number; onEdit: (change: Partial<SundayWindow>) => void }) {
    const file = useRef<HTMLInputElement>(null)
    const [busy, setBusy] = useState(false)
    const [note, setNote] = useState<{ ok: boolean; text: string } | null>(null)

    const upload = async (chosen?: File) => {
        if (!chosen) return
        setBusy(true)
        setNote(null)
        try {
            const { id } = await cmsApi.uploadImage(await webPhoto(chosen))
            onEdit({ ...FIRST_PHOTO, photo: id })
            setNote({ ok: true, text: 'Photo added. Press Save Changes to put it on the website.' })
        } catch (e) {
            const why = e instanceof TypeError ? 'Check your internet and try again.' : e instanceof Error ? e.message : 'Please try again.'
            setNote({ ok: false, text: `The photo was not changed. ${why}` })
        } finally {
            setBusy(false)
        }
    }

    const slide = (label: string, key: 'photo_x' | 'photo_y' | 'photo_zoom', start: number, min: number, max: number, step: number) => (
        <label className="block">
            <span className={lbl}>{label}</span>
            <input type="range" min={min} max={max} step={step} value={w[key] ?? start} onChange={e => onEdit({ [key]: Number(e.target.value) })} className="w-full accent-[#140152]" />
        </label>
    )

    return (
        <div className="flex flex-wrap gap-4 rounded-xl bg-gray-50 p-3">
            <div className="w-28 shrink-0"><WindowPhoto photo={w} place={place} /></div>
            <div className="min-w-48 flex-1 space-y-3">
                <div className="flex flex-wrap gap-2">
                    <button type="button" onClick={() => file.current?.click()} disabled={busy} className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-[#140152] px-4 text-sm font-bold text-white hover:bg-[#1d0175] disabled:opacity-60">
                        {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <ImageUp className="h-4 w-4" />} {busy ? 'Adding the photo…' : 'Change photo'}
                    </button>
                    {w.photo && !busy && (
                        <button type="button" onClick={() => { onEdit(FIRST_PHOTO); setNote({ ok: true, text: 'The first photo is back. Press Save Changes to keep it.' }) }} className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-gray-200 bg-white px-4 text-sm font-bold text-gray-700 hover:bg-gray-100">
                            <Undo2 className="h-4 w-4" /> Put the first photo back
                        </button>
                    )}
                </div>
                <input ref={file} type="file" accept="image/*" aria-label={`Photo for the ${PLACES[place].toLowerCase()}`} className="hidden" onChange={e => { upload(e.target.files?.[0]); e.target.value = '' }} />
                <p role="status" className={`text-xs ${note ? (note.ok ? 'font-semibold text-green-700' : 'font-semibold text-red-700') : 'text-gray-500'}`}>
                    {note?.text ?? 'A tall photo with the people in the middle fits best.'}
                </p>
                {w.photo && (
                    <>
                        {slide('Closer', 'photo_zoom', 1, 1, 3, 0.05)}
                        {slide('Left or right', 'photo_x', 50, 0, 100, 1)}
                        {slide('Up or down', 'photo_y', 50, 0, 100, 1)}
                        <label className="block"><span className={lbl}>What the photo shows (read out to blind visitors)</span><input value={w.photo_alt || ''} onChange={e => onEdit({ photo_alt: e.target.value })} placeholder="Our choir singing on Sunday" className={inp} /></label>
                    </>
                )}
            </div>
        </div>
    )
}
