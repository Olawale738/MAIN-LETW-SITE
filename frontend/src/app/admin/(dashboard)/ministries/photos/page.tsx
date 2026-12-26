'use client'

import React, { useEffect, useState } from 'react'
import Link from 'next/link'
import { ExternalLink, Loader2 } from 'lucide-react'
import PhotoField from '@/components/admin/PhotoField'
import { SaveBar, type Note } from '@/components/admin/WordFields'
import OwnPhoto from '@/components/shared/OwnPhoto'
import { ApiError, ministryContentApi } from '@/lib/api'
import { MINISTRY_PHOTOS, type Ministry, type MinistryPhotos } from '@/lib/ministryPages'
import type { PagePhoto } from '@/lib/pagePhoto'
import { refreshPage } from '@/lib/refreshPage'

const NOT_READY = 'The church server needs its newest update first. On Render, open letw-backend, choose Manual Deploy, then Deploy latest commit.'
const notReady = (e: unknown) => e instanceof ApiError && e.status === 400

const PAGES: { id: Ministry; name: string }[] = [
    { id: 'youth', name: 'Youth Ministry' },
    { id: 'children', name: 'Children’s Ministry' },
    { id: 'men', name: 'Men’s Ministry' },
    { id: 'women', name: 'Women’s Ministry' },
]

/** The photo at the top of each of the four ministry pages. */
export default function MinistryPhotosPage() {
    const [photos, setPhotos] = useState<MinistryPhotos | null>(null)
    const [problem, setProblem] = useState('')
    const [saving, setSaving] = useState(false)
    const [msg, setMsg] = useState<Note | null>(null)

    useEffect(() => {
        ministryContentApi.get('ministry-photos')
            .then(r => setPhotos(r.content || {}))
            .catch(e => setProblem(notReady(e) ? NOT_READY : 'The photos could not be loaded. Check your internet, then open this page again.'))
    }, [])

    const edit = (id: Ministry) => (change: PagePhoto) => {
        setMsg(null)
        setPhotos(prev => ({ ...prev, [id]: { ...prev?.[id], ...change } }))
    }

    const save = async () => {
        setSaving(true)
        try {
            await ministryContentApi.update('ministry-photos', photos as Record<string, unknown>)
            await Promise.all(PAGES.map(p => refreshPage(`/${p.id}`))).catch(() => { /* they refresh by themselves within five minutes */ })
            setMsg({ ok: true, text: 'Saved. Open the page to see the change.' })
        } catch (e) {
            setMsg({ ok: false, text: `Not saved. ${notReady(e) ? NOT_READY : (e as Error).message}` })
        } finally {
            setSaving(false)
        }
    }

    return (
        <div className="mx-auto max-w-4xl p-4 pb-32 sm:p-8">
            <h1 className="text-3xl font-black text-[#140152]">Ministry page photos</h1>
            <p className="mt-1 text-gray-600">The photo at the top of each ministry’s page. A wide photo fits best, with the people in the middle.</p>

            {problem ? <p role="alert" className="mt-8 rounded-2xl border border-amber-200 bg-amber-50 p-5 text-amber-900">{problem}</p>
                : !photos ? <Loader2 className="mx-auto mt-20 h-10 w-10 animate-spin text-[#140152]" />
                : (
                    <>
                        {PAGES.map(({ id, name }) => (
                            <section key={id} className="mt-5 rounded-2xl border border-gray-100 bg-white p-5 shadow-sm">
                                <h2 className="mb-4 flex flex-wrap items-center justify-between gap-2 font-black text-[#140152]">
                                    {name}
                                    <Link href={`/${id}`} target="_blank" className="inline-flex items-center gap-1 text-sm font-bold hover:underline">Open the page <ExternalLink className="h-3.5 w-3.5" /></Link>
                                </h2>
                                <PhotoField
                                    photo={photos[id] ?? {}} label={`Photo at the top of ${name}`} hint="A wide photo with the people in the middle fits best."
                                    example="Our members together after church" previewClass="w-[26rem]" onEdit={edit(id)}
                                    preview={<OwnPhoto photo={photos[id]} first={MINISTRY_PHOTOS[id]} width={640} className="block aspect-[2/1] overflow-hidden rounded-xl bg-[#140152] [&_img]:h-full [&_img]:w-full [&_img]:object-cover [&_img]:object-top" />}
                                />
                            </section>
                        ))}
                        <SaveBar msg={msg} saving={saving} onSave={save} />
                    </>
                )}
        </div>
    )
}
