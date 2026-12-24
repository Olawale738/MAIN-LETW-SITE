'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { ArrowLeft, ExternalLink, Loader2, Save } from 'lucide-react'
import PhotoField from '@/components/admin/PhotoField'
import alterCss from '@/components/alter-sound/alterSound.module.css'
import SoundWave from '@/components/alter-sound/SoundWave'
import OwnPhoto from '@/components/shared/OwnPhoto'
import { CHOIR_PHOTO, type AlterSoundPhotos } from '@/lib/alterSoundPage'
import { ApiError, ministryContentApi } from '@/lib/api'
import type { PagePhoto } from '@/lib/pagePhoto'
import { refreshPage } from '@/lib/refreshPage'

const NOT_READY = 'The church server needs its newest update first. On Render, open letw-backend, choose Manual Deploy, then Deploy latest commit.'
const notReady = (e: unknown) => e instanceof ApiError && e.status === 400

/** The two photos on letw.org/services/alter-sound. */
export default function AlterSoundPhotosPage() {
    const [photos, setPhotos] = useState<AlterSoundPhotos | null>(null)
    const [problem, setProblem] = useState('')
    const [saving, setSaving] = useState(false)
    const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)

    useEffect(() => {
        ministryContentApi.get('alter-sound-page')
            .then(r => setPhotos(r.content || {}))
            .catch(e => setProblem(notReady(e) ? NOT_READY : 'The photos could not be loaded. Check your internet, then open this page again.'))
    }, [])

    const edit = (which: keyof AlterSoundPhotos) => (change: PagePhoto) => {
        setMsg(null)
        setPhotos(prev => ({ ...prev, [which]: { ...prev?.[which], ...change } }))
    }

    const save = async () => {
        setSaving(true)
        try {
            await ministryContentApi.update('alter-sound-page', photos as Record<string, unknown>)
            await refreshPage('/services/alter-sound').catch(() => { /* it refreshes by itself within five minutes */ })
            setMsg({ ok: true, text: 'Saved. Open the Alter Sound page to see the change.' })
        } catch (e) {
            setMsg({ ok: false, text: `Not saved. ${notReady(e) ? NOT_READY : (e as Error).message}` })
        } finally {
            setSaving(false)
        }
    }

    return (
        <div className="mx-auto max-w-4xl p-4 pb-32 sm:p-8">
            <Link href="/admin/alter-sound" className="inline-flex min-h-11 items-center gap-2 text-sm font-bold text-[#140152] hover:underline"><ArrowLeft className="h-4 w-4" /> Back to Alter Sound</Link>
            <h1 className="mt-2 text-3xl font-black text-[#140152]">Alter Sound photos</h1>
            <p className="mt-1 text-gray-600">
                Change the photos on <Link href="/services/alter-sound" target="_blank" className="inline-flex items-center gap-1 font-bold text-[#140152] hover:underline">letw.org/services/alter-sound <ExternalLink className="h-3 w-3" /></Link>
            </p>

            {problem ? <p role="alert" className="mt-8 rounded-2xl border border-amber-200 bg-amber-50 p-5 text-amber-900">{problem}</p>
                : !photos ? <Loader2 className="mx-auto mt-20 h-10 w-10 animate-spin text-[#140152]" />
                : (
                    <>
                        <section className="mt-8 rounded-2xl border border-gray-100 bg-white p-5 shadow-sm">
                            <h2 className="mb-4 font-black text-[#140152]">Top of the page</h2>
                            <PhotoField
                                photo={photos.hero ?? {}} label="Photo at the top of the page" hint="It shows through the bars of sound. A wide photo with the singers close up fits best."
                                example="Our choir singing at their microphones" previewClass="w-[26rem]" onEdit={edit('hero')}
                                preview={<div className={alterCss.preview}><SoundWave photo={photos.hero} /></div>}
                            />
                        </section>
                        <section className="mt-5 rounded-2xl border border-gray-100 bg-white p-5 shadow-sm">
                            <h2 className="mb-4 font-black text-[#140152]">Under “This is not a performance”</h2>
                            <PhotoField
                                photo={photos.choir ?? {}} label="Photo under “This is not a performance”" hint="A wide photo of the whole choir fits best."
                                example="Our choir on Easter Sunday" previewClass="w-[26rem]" onEdit={edit('choir')}
                                preview={<OwnPhoto photo={photos.choir} first={CHOIR_PHOTO} className="block aspect-[1440/620] overflow-hidden rounded-xl [&_img]:h-full [&_img]:w-full [&_img]:object-cover [&_img]:object-[50%_68%]" />}
                            />
                        </section>

                        <div className="sticky bottom-4 z-30 mt-8 flex flex-wrap items-center justify-end gap-3 rounded-2xl border border-gray-200 bg-white p-3 shadow-lg">
                            <p role="status" className={`mr-auto pl-2 text-sm font-semibold ${msg?.ok ? 'text-green-700' : 'text-red-700'}`}>{msg?.text}</p>
                            <button onClick={save} disabled={saving} className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-[#140152] px-5 font-bold text-white hover:bg-[#1d0175] disabled:opacity-50">
                                {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />} Save changes
                            </button>
                        </div>
                    </>
                )}
        </div>
    )
}
