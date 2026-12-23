import React from 'react'
import ImagePicker from '../ImagePicker'
import type { StatementData } from '@/lib/cmsUpgrade'

interface Props { data: StatementData; onChange: (d: StatementData) => void }

export default function StatementEditor({ data, onChange }: Props) {
    const update = (f: keyof StatementData, v: string) => onChange({ ...data, [f]: v })

    const inp = "w-full border border-gray-200 rounded-lg px-2.5 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#140152]/30"
    const lbl = "block text-xs font-semibold text-gray-500 mb-1"

    return (
        <div className="space-y-4">
            <label className="block"><span className={lbl}>First sentence (shown very large, 4 to 8 words looks best)</span><input value={data.lead || ''} onChange={e => update('lead', e.target.value)} className={inp} /></label>
            <label className="block"><span className={lbl}>Rest of the paragraph (up to about 35 words looks best)</span><textarea value={data.text || ''} onChange={e => update('text', e.target.value)} rows={4} className={inp} /></label>
            <div>
                <span className={lbl}>Photo (optional). Leave this empty to keep the moving light behind the words.</span>
                <ImagePicker value={data.image || ''} onChange={v => update('image', v)} />
            </div>
            {data.image && (
                <label className="block"><span className={lbl}>Describe the photo, for visitors who can&apos;t see it</span><input value={data.image_alt || ''} onChange={e => update('image_alt', e.target.value)} className={inp} /></label>
            )}
        </div>
    )
}
