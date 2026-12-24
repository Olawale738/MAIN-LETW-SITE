import React, { useEffect, useRef } from 'react'
import PhotoField from '@/components/admin/PhotoField'
import WindowPhoto from '@/components/cms/blocks/WindowPhoto'
import { SUNDAY_WINDOWS, type SundayWindow, type SundayWindowsData } from '@/lib/sundayBlocks'

interface Props { data: SundayWindowsData; onChange: (d: SundayWindowsData) => void }

const PLACES = ['Left window', 'Middle window (the tall one)', 'Right window']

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
                    <PhotoField
                        photo={w} label={`Photo for the ${PLACES[i].toLowerCase()}`} hint="A tall photo with the people in the middle fits best."
                        example="Our choir singing on Sunday" preview={<WindowPhoto photo={w} place={i} />} onEdit={change => edit(i, change)}
                    />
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
