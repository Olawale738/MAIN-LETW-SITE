import React, { useEffect, useRef } from 'react'
import { Plus, Trash2 } from 'lucide-react'
import PhotoField from '@/components/admin/PhotoField'
import OwnPhoto from '@/components/shared/OwnPhoto'
import { ABOUT, FOUNDER_PHOTO, TOGETHER_PHOTO, type AboutType } from '@/lib/aboutPage'
import type { FirstPhoto, PagePhoto } from '@/lib/pagePhoto'

interface Field { key: string; label: string; rows?: number }
interface Form {
    fields: Field[]
    photo?: { first: FirstPhoto; label: string; hint: string; example: string }
    /** `most` lets the church add and remove; without it the number stays as designed. */
    list?: { key: string; one: string; fields: Field[]; most?: number }
}

const title: Field = { key: 'title', label: 'Heading' }
const button = (key: string, name: string): Field[] => [
    { key: `${key}_text`, label: `${name}: words` },
    { key: `${key}_link`, label: `${name}: page it opens` },
]

const FORMS: Record<AboutType, Form> = {
    'about-town': {
        fields: [
            { key: 'title_1', label: 'Heading, white line' }, { key: 'title_2', label: 'Heading, gold line' },
            { key: 'text', label: 'Short sentence', rows: 2 }, ...button('button', 'Gold button'), { key: 'story_text', label: 'Second button: words' },
        ],
        list: {
            key: 'chapters', one: 'Chapter', most: 7,
            fields: [title, { key: 'when', label: 'Year and place (optional), like: 2015, Abuja' }, { key: 'text', label: 'Words (up to about 30 looks best)', rows: 3 }],
        },
    },
    'about-founder': {
        fields: [
            { key: 'quote', label: 'His own words', rows: 3 }, { key: 'name', label: 'Name' },
            { key: 'role', label: 'Role' }, { key: 'bio', label: 'About him', rows: 3 },
        ],
        photo: { first: FOUNDER_PHOTO, label: 'Photo of the founder', hint: 'A plain, light background fits best.', example: 'Apostle Olawale N. Sanni' },
    },
    'about-why': {
        fields: [title, { key: 'closing', label: 'Last sentence', rows: 2 }],
        list: { key: 'rows', one: 'Line', fields: [{ key: 'word', label: 'Big word' }, { key: 'text', label: 'The words after it' }] },
    },
    'about-window': {
        fields: [title],
        list: { key: 'panes', one: 'Window pane', fields: [title, { key: 'text', label: 'Words (up to about 12 looks best)', rows: 2 }] },
    },
    'about-beliefs': {
        fields: [title, { key: 'text', label: 'Short sentence (optional)', rows: 2 }],
        list: { key: 'points', one: 'Belief', most: 20, fields: [title, { key: 'text', label: 'Words', rows: 3 }, { key: 'verse', label: 'Bible verse, like: Acts 1:8' }] },
    },
    'about-together': {
        fields: [{ key: 'verse', label: 'Bible verse', rows: 2 }, { key: 'reference', label: 'Where it is found' }],
        photo: { first: TOGETHER_PHOTO, label: 'Photo of the congregation', hint: 'A wide photo with faces on the left fits best.', example: 'Our church singing on Sunday' },
    },
    'about-come': {
        fields: [title, { key: 'text', label: 'Words', rows: 3 }, ...button('button', 'First button'), ...button('button2', 'Second button')],
    },
}

type Words = Record<string, string | undefined>
type Data = PagePhoto & Record<string, unknown>
interface Props { type: AboutType; data: Data; onChange: (data: Data) => void }

const inp = "w-full border border-gray-200 rounded-lg px-2.5 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#140152]/30"
const lbl = "block text-xs font-semibold text-gray-500 mb-1"

function Fields({ fields, values, onEdit }: { fields: Field[]; values: Words; onEdit: (change: Words) => void }) {
    return fields.map(({ key, label, rows }) => (
        <label key={key} className="block">
            <span className={lbl}>{label}</span>
            {rows
                ? <textarea value={values[key] ?? ''} rows={rows} onChange={e => onEdit({ [key]: e.target.value })} className={inp} />
                : <input value={values[key] ?? ''} onChange={e => onEdit({ [key]: e.target.value })} className={inp} />}
        </label>
    ))
}

/** Edits any section of the About page. */
export default function AboutEditor({ type, data, onChange }: Props) {
    const { fields, photo, list } = FORMS[type]
    const all = { ...ABOUT[type], ...data } as Data

    // A photo takes a while to upload. What was typed meanwhile must not be lost.
    const latest = useRef({ all, onChange })
    useEffect(() => { latest.current = { all, onChange } })
    const edit = (change: object) => {
        const now = latest.current
        latest.current = { ...now, all: { ...now.all, ...change } as Data }
        now.onChange(latest.current.all)
    }

    const items = (list ? all[list.key] ?? [] : []) as Words[]

    return (
        <div className="space-y-4">
            <Fields fields={fields} values={all as Words} onEdit={edit} />
            {photo && (
                <PhotoField
                    photo={all} label={photo.label} hint={photo.hint} example={photo.example} onEdit={edit} previewClass="w-44"
                    preview={<OwnPhoto photo={all} first={photo.first} width={640} className="block aspect-4/3 overflow-hidden rounded-lg [&_img]:h-full [&_img]:w-full [&_img]:object-cover" />}
                />
            )}
            {type === 'about-beliefs' && (
                <p className="rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-900">When your full Statement of Faith is switched on in Admin, Statement of Faith, the website shows it here instead of these.</p>
            )}
            {list && items.map((item, i) => (
                <fieldset key={i} className="space-y-3 border-t border-gray-100 pt-4">
                    <legend className="text-sm font-bold text-[#140152]">{list.one} {i + 1}</legend>
                    <Fields fields={list.fields} values={item} onEdit={change => edit({ [list.key]: items.map((old, j) => (j === i ? { ...old, ...change } : old)) })} />
                    {list.most && items.length > 1 && (
                        <button type="button" onClick={() => edit({ [list.key]: items.filter((_, j) => j !== i) })} className="inline-flex min-h-11 items-center gap-2 text-sm font-bold text-red-700">
                            <Trash2 className="h-4 w-4" /> Remove this {list.one.toLowerCase()}
                        </button>
                    )}
                </fieldset>
            ))}
            {list?.most && items.length < list.most && (
                <button type="button" onClick={() => edit({ [list.key]: [...items, {}] })} className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-gray-200 bg-white px-4 text-sm font-bold text-gray-700 hover:bg-gray-100">
                    <Plus className="h-4 w-4" /> Add a {list.one.toLowerCase()}
                </button>
            )}
        </div>
    )
}
