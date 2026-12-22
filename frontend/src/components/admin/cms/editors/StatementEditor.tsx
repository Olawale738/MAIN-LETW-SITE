import React from 'react'
import { Plus, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import type { StatementData, StatementIcon, StatementPoint } from '@/lib/cmsUpgrade'

interface Props { data: StatementData; onChange: (d: StatementData) => void }

export default function StatementEditor({ data, onChange }: Props) {
    const points = data.points || []
    const update = (f: keyof StatementData, v: string) => onChange({ ...data, [f]: v })
    const updatePoint = (i: number, patch: Partial<StatementPoint>) =>
        onChange({ ...data, points: points.map((p, idx) => idx === i ? { ...p, ...patch } : p) })

    const inp = "w-full border border-gray-200 rounded-lg px-2.5 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#140152]/30"
    const lbl = "block text-xs font-semibold text-gray-500 mb-1"

    return (
        <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <label><span className={lbl}>Small line above</span><input value={data.eyebrow || ''} onChange={e => update('eyebrow', e.target.value)} className={inp} /></label>
                <label><span className={lbl}>Heading</span><input value={data.title || ''} onChange={e => update('title', e.target.value)} className={inp} /></label>
                <label><span className={lbl}>Heading, gold line</span><input value={data.title_highlight || ''} onChange={e => update('title_highlight', e.target.value)} className={inp} /></label>
            </div>
            <label className="block"><span className={lbl}>Opening sentence (one or two lines reads best)</span><textarea value={data.lead || ''} onChange={e => update('lead', e.target.value)} rows={2} className={inp} /></label>

            <div className="flex items-center justify-between border-t pt-3">
                <span className="text-sm font-semibold text-gray-700">Points ({points.length})</span>
                <Button type="button" size="sm" onClick={() => onChange({ ...data, points: [...points, { icon: 'sunrise', title: 'New point', text: '' }] })} className="bg-[#140152] text-white h-8 text-xs"><Plus className="w-3.5 h-3.5 mr-1" />Add point</Button>
            </div>
            {points.map((p, i) => (
                <div key={i} className="bg-gray-50 rounded-xl p-3 space-y-2 border border-gray-100">
                    <div className="flex items-end gap-2">
                        <label className="w-40"><span className={lbl}>Symbol</span>
                            <select value={p.icon || 'sunrise'} onChange={e => updatePoint(i, { icon: e.target.value as StatementIcon })} className={inp}>
                                <option value="sunrise">Sunrise</option>
                                <option value="heart">Caring hands</option>
                                <option value="send">Sending out</option>
                            </select>
                        </label>
                        <label className="flex-1"><span className={lbl}>Title</span><input value={p.title} onChange={e => updatePoint(i, { title: e.target.value })} className={inp} /></label>
                        <button type="button" aria-label={`Remove ${p.title}`} onClick={() => onChange({ ...data, points: points.filter((_, idx) => idx !== i) })} className="text-red-500 hover:text-red-700 p-2 rounded-lg hover:bg-red-50"><Trash2 className="w-4 h-4" /></button>
                    </div>
                    <label className="block"><span className={lbl}>Text</span><textarea value={p.text || ''} onChange={e => updatePoint(i, { text: e.target.value })} rows={2} className={inp} /></label>
                </div>
            ))}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 border-t pt-3">
                <label><span className={lbl}>Closing line</span><input value={data.closing || ''} onChange={e => update('closing', e.target.value)} className={inp} /></label>
                <label><span className={lbl}>Closing, gold line</span><input value={data.closing_highlight || ''} onChange={e => update('closing_highlight', e.target.value)} className={inp} /></label>
            </div>
        </div>
    )
}
