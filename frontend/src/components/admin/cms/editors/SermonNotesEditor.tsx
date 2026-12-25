import React from 'react'
import type { SermonNotesData } from '@/lib/sundayBlocks'

interface Props { data: SermonNotesData; onChange: (d: SermonNotesData) => void }

export default function SermonNotesEditor({ data, onChange }: Props) {
    const inp = "w-full border border-gray-200 rounded-lg px-2.5 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#140152]/30"
    const lbl = "block text-xs font-semibold text-gray-500 mb-1"

    return (
        <div className="space-y-4">
            <label className="block"><span className={lbl}>Heading</span><input value={data.title || ''} onChange={e => onChange({ ...data, title: e.target.value })} className={inp} /></label>
            <label className="block"><span className={lbl}>Words under it</span><textarea value={data.text || ''} onChange={e => onChange({ ...data, text: e.target.value })} rows={3} className={inp} /></label>
            <p className="text-xs text-gray-500">The card people write on is always beside this. To change its questions, go to All Pages and press Change words. Their notes stay on their own phone, so they never appear here.</p>
        </div>
    )
}
