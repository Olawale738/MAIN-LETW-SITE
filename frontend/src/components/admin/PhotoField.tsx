'use client'

import React, { useRef, useState } from 'react'
import { ImageUp, Loader2, Undo2 } from 'lucide-react'
import { cmsApi } from '@/lib/api'
import { NO_PHOTO, type PagePhoto } from '@/lib/pagePhoto'
import { webPhoto } from '@/lib/webPhoto'

const inp = "w-full border border-gray-200 rounded-lg px-2.5 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#140152]/30"
const lbl = "block text-xs font-semibold text-gray-500 mb-1"

interface Props {
    photo: PagePhoto
    /** Read out to blind admins: which photo this button changes. */
    label: string
    hint: string
    example: string
    /** How the photo will look on the page. */
    preview: React.ReactNode
    previewClass?: string
    onEdit: (change: PagePhoto) => void
}

/** The "Change photo" button, with its preview and sliders. An upload takes a
 *  while, so `onEdit` must add to the newest values and not to old ones. */
export default function PhotoField({ photo, label, hint, example, preview, previewClass = 'w-28', onEdit }: Props) {
    const file = useRef<HTMLInputElement>(null)
    const [busy, setBusy] = useState(false)
    const [note, setNote] = useState<{ ok: boolean; text: string } | null>(null)

    const upload = async (chosen?: File) => {
        if (!chosen) return
        setBusy(true)
        setNote(null)
        try {
            const { id } = await cmsApi.uploadImage(await webPhoto(chosen))
            onEdit({ ...NO_PHOTO, photo: id })
            setNote({ ok: true, text: 'Photo added. Press Save Changes to put it on the website.' })
        } catch (e) {
            const why = e instanceof TypeError ? 'Check your internet and try again.' : e instanceof Error ? e.message : 'Please try again.'
            setNote({ ok: false, text: `The photo was not changed. ${why}` })
        } finally {
            setBusy(false)
        }
    }

    const slide = (name: string, key: 'photo_x' | 'photo_y' | 'photo_zoom', start: number, min: number, max: number, step: number) => (
        <label className="block">
            <span className={lbl}>{name}</span>
            <input type="range" min={min} max={max} step={step} value={photo[key] ?? start} onChange={e => onEdit({ [key]: Number(e.target.value) })} className="w-full accent-[#140152]" />
        </label>
    )

    return (
        <div className="flex flex-wrap gap-4 rounded-xl bg-gray-50 p-3">
            <div className={`${previewClass} max-w-full shrink-0`}>{preview}</div>
            <div className="min-w-48 flex-1 space-y-3">
                <div className="flex flex-wrap gap-2">
                    <button type="button" onClick={() => file.current?.click()} disabled={busy} className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-[#140152] px-4 text-sm font-bold text-white hover:bg-[#1d0175] disabled:opacity-60">
                        {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <ImageUp className="h-4 w-4" />} {busy ? 'Adding the photo…' : 'Change photo'}
                    </button>
                    {photo.photo && !busy && (
                        <button type="button" onClick={() => { onEdit(NO_PHOTO); setNote({ ok: true, text: 'The first photo is back. Press Save Changes to keep it.' }) }} className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-gray-200 bg-white px-4 text-sm font-bold text-gray-700 hover:bg-gray-100">
                            <Undo2 className="h-4 w-4" /> Put the first photo back
                        </button>
                    )}
                </div>
                <input ref={file} type="file" accept="image/*" aria-label={label} className="hidden" onChange={e => { upload(e.target.files?.[0]); e.target.value = '' }} />
                <p role="status" className={`text-xs ${note ? (note.ok ? 'font-semibold text-green-700' : 'font-semibold text-red-700') : 'text-gray-500'}`}>
                    {note?.text ?? hint}
                </p>
                {photo.photo && (
                    <>
                        {slide('Closer', 'photo_zoom', 1, 1, 3, 0.05)}
                        {slide('Left or right', 'photo_x', 50, 0, 100, 1)}
                        {slide('Up or down', 'photo_y', 50, 0, 100, 1)}
                        <label className="block"><span className={lbl}>What the photo shows (read out to blind visitors)</span><input value={photo.photo_alt || ''} onChange={e => onEdit({ photo_alt: e.target.value })} placeholder={example} className={inp} /></label>
                    </>
                )}
            </div>
        </div>
    )
}
