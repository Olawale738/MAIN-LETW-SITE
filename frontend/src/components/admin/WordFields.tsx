import React from 'react'
import { ChevronDown, ChevronUp, Loader2, Plus, Save, Trash2 } from 'lucide-react'

/** The boxes and lists of the screens where Admin changes the words of a page. */

export const inp = 'mt-1 block w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-base font-normal text-gray-900 focus:outline-none focus:ring-2 focus:ring-[#140152]/40'
export const lbl = 'block text-sm font-semibold text-gray-700'
export const box = 'mt-5 rounded-2xl border border-gray-100 bg-white p-5 shadow-sm'
export const add = 'mt-4 inline-flex min-h-11 items-center gap-2 rounded-xl border border-gray-300 px-4 text-sm font-bold text-[#140152] hover:bg-gray-50'

export function Text({ label, value, rows, onChange }: { label: string; value: string; rows?: number; onChange: (v: string) => void }) {
    return (
        <label className={lbl}>{label}
            {rows ? <textarea rows={rows} value={value} onChange={e => onChange(e.target.value)} className={inp} />
                : <input value={value} onChange={e => onChange(e.target.value)} className={inp} />}
        </label>
    )
}

/** A list whose rows can be moved, removed and added to. */
export function Rows<T>({ list, name, blank, children, onChange }: { list: T[]; name: string; blank: T; children: (row: T, edit: (change: Partial<T>) => void) => React.ReactNode; onChange: (list: T[]) => void }) {
    const move = (i: number, by: number) => {
        const next = [...list]
        next.splice(i + by, 0, ...next.splice(i, 1))
        onChange(next)
    }
    const tool = 'grid h-10 w-10 place-content-center rounded-lg text-gray-600 hover:bg-gray-200 disabled:opacity-30'
    return (
        <>
            {list.map((row, i) => (
                <div key={i} className="mt-4 rounded-xl border border-gray-200 bg-gray-50 p-4">
                    <div className="-mt-1 flex items-center justify-between">
                        <p className="text-sm font-bold text-gray-600">{name} {i + 1}</p>
                        <div className="flex">
                            <button type="button" className={tool} aria-label={`Move ${name.toLowerCase()} ${i + 1} up`} disabled={!i} onClick={() => move(i, -1)}><ChevronUp className="h-5 w-5" /></button>
                            <button type="button" className={tool} aria-label={`Move ${name.toLowerCase()} ${i + 1} down`} disabled={i === list.length - 1} onClick={() => move(i, 1)}><ChevronDown className="h-5 w-5" /></button>
                            <button type="button" className={`${tool} !text-red-700`} aria-label={`Remove ${name.toLowerCase()} ${i + 1}`} onClick={() => onChange(list.filter((_, k) => k !== i))}><Trash2 className="h-5 w-5" /></button>
                        </div>
                    </div>
                    <div className="mt-2 grid gap-3">{children(row, change => onChange(list.map((r, k) => k === i ? { ...r, ...change } : r)))}</div>
                </div>
            ))}
            <button type="button" className={add} onClick={() => onChange([...list, blank])}><Plus className="h-4 w-4" /> Add {name.toLowerCase()}</button>
        </>
    )
}

export interface Note { ok: boolean; text: string }

/** Stays in sight while they scroll. */
export function SaveBar({ msg, saving, onSave }: { msg: Note | null; saving: boolean; onSave: () => void }) {
    return (
        <div className="sticky bottom-4 z-30 mt-8 flex flex-wrap items-center justify-end gap-3 rounded-2xl border border-gray-200 bg-white p-3 shadow-lg">
            <p role="status" className={`mr-auto pl-2 text-sm font-semibold ${msg?.ok ? 'text-green-700' : 'text-red-700'}`}>{msg?.text}</p>
            <button type="button" onClick={onSave} disabled={saving} className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-[#140152] px-5 font-bold text-white disabled:opacity-60">
                {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />} Save changes
            </button>
        </div>
    )
}
