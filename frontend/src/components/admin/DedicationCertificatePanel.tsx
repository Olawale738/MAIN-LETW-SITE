'use client'
/** The certificate part of a child dedication request on /admin/life-events. */

import { useState } from 'react'
import { AlertCircle, Award, Eye, Link2, Loader2, Save, Send } from 'lucide-react'
import CertPhotoUpload from '@/components/admin/CertPhotoUpload'
import { lifeEventApi, type DedicationDetails, type LifeEventRequest } from '@/lib/api'
import { longDate } from '@/lib/sundays'

export type CertificateDefaults = { minister: string; place: string }
/** What the admin has typed. Minister and place stay empty until then, so last time's can be offered. */
type Form = Omit<DedicationDetails, 'dedicated_on' | 'minister' | 'place'> & { minister?: string; place?: string }

const FIELDS = [
    ['child_name', "Child's full name", 'text'],
    ['child_dob', 'Date of birth', 'date'],
    ['birth_place', 'Place of birth', 'text'],
    ['father_name', "Father's full name", 'text'],
    ['mother_name', "Mother's full name", 'text'],
    ['minister', 'Officiating minister', 'text'],
    ['place', 'Place of dedication', 'text'],
] as const

export function certificateForm(r: LifeEventRequest): Form {
    const d = (r.details && typeof r.details === 'object' ? r.details : {}) as Record<string, unknown>
    const text = (key: string) => (typeof d[key] === 'string' ? d[key] as string : '')
    return {
        child_name: text('child_name'), child_dob: text('child_dob'), birth_place: text('birth_place'),
        father_name: text('father_name'), mother_name: text('mother_name'),
        minister: text('minister') || undefined, place: text('place') || undefined,
    }
}

const button = 'inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-bold disabled:opacity-50'
const plain = `${button} border-gray-300 bg-white text-[#140152] hover:bg-gray-50`
const day = (utc: string) => longDate(utc.slice(0, 10))
const when = (utc: string) => new Date(`${utc}Z`).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' })

export default function DedicationCertificatePanel({ r, details, onEdit, error, setError, onReload, onPhoto }: {
    r: LifeEventRequest; details: DedicationDetails; onEdit: (change: Partial<Form>) => void
    error: string; setError: (text: string) => void; onReload: () => Promise<void>
    onPhoto: (id: string, photo: string | null) => void
}) {
    const [busy, setBusy] = useState('')
    const [note, setNote] = useState('')
    const [days, setDays] = useState(14)
    const cert = r.certificate
    const live = cert && cert.state !== 'withdrawn'
    const saved = { ...certificateForm(r), dedicated_on: r.approved_date || r.preferred_date }
    const changed = FIELDS.some(([key]) => (saved[key] ?? '') !== details[key]) || saved.dedicated_on !== details.dedicated_on

    const run = async (name: string, work: () => Promise<unknown>, done = '') => {
        if (busy) return
        setBusy(name); setError(''); setNote('')
        try { await work(); await onReload(); setNote(done) }
        catch (e) { setError((e as Error).message) }
        finally { setBusy('') }
    }

    const preview = () => {
        // Opened now, while the click still counts as the admin's own.
        const tab = window.open('', '_blank')
        run('preview', async () => {
            try {
                if (changed && !live) await lifeEventApi.saveCertificate(r.id, details)
                const url = URL.createObjectURL(await lifeEventApi.previewCertificate(r.id))
                if (tab) tab.location.href = url
                setTimeout(() => URL.revokeObjectURL(url), 60_000)
            } catch (e) { tab?.close(); throw e }
        })
    }

    const send = () => {
        if (cert?.state === 'waiting' && !confirm(`The dedication is on ${day(cert.opens_at)}. Send the certificate now anyway?`)) return
        run('send', () => lifeEventApi.sendCertificate(r.id), `Sent to ${r.requester_email}.`)
    }

    const copyLink = () => run('copy', () =>
        navigator.clipboard.writeText(`${window.location.origin}/life-events/certificate/${cert?.token}`), 'Link copied.')

    const icon = (name: string, Icon: typeof Save) =>
        busy === name ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Icon className="h-3.5 w-3.5" />

    const today = new Date().toISOString().slice(0, 10)

    return (
        <section className="mb-4 rounded-xl border border-[#f5bb00]/60 bg-[#fffdf7] p-4">
            <h3 className="flex items-center gap-2 text-sm font-black text-[#140152]"><Award className="h-4 w-4" /> Certificate of dedication</h3>
            <p className="mt-1 text-sm text-gray-700">
                {!cert ? <>Check these details, then press Approve. The certificate is made and emailed to {r.requester_email} {details.dedicated_on > today ? `on ${longDate(details.dedicated_on)}, the day of the dedication` : 'straight away'}.</>
                    : cert.state === 'withdrawn' ? 'Withdrawn. The family can no longer download it and the QR code no longer passes. Approve the dedication again to bring it back.'
                        : cert.state === 'waiting' ? <>Ready. It will be emailed to {r.requester_email} on {day(cert.opens_at)}, and the download opens the same day.</>
                            : <>{cert.emailed_at ? `Emailed ${when(cert.emailed_at)}. ` : ''}{cert.state === 'open' ? `Download open until ${day(cert.closes_at)}.` : `Download closed ${day(cert.closes_at)}.`} Downloaded {cert.downloads} {cert.downloads === 1 ? 'time' : 'times'}.</>}
            </p>
            {live && !cert.emailed_at && cert.state !== 'waiting' && (
                <p className="mt-2 flex items-start gap-1.5 text-sm font-bold text-red-700"><AlertCircle className="mt-0.5 h-4 w-4 shrink-0" /> The email has not gone out. Press Send now.</p>
            )}
            {live && cert.outdated && (
                <p className="mt-2 flex items-start gap-1.5 text-sm font-bold text-amber-800"><AlertCircle className="mt-0.5 h-4 w-4 shrink-0" /> You corrected this after it was emailed. Press Send again so the family has the right copy. The QR code on the old one no longer passes.</p>
            )}

            <div className="mt-3 grid gap-3 sm:grid-cols-2">
                {FIELDS.map(([key, label, type]) => (
                    <label key={key} className={`block ${key === 'child_name' ? 'sm:col-span-2' : ''}`}>
                        <span className="mb-1 block text-xs font-bold text-gray-600">{label}</span>
                        <input type={type} value={details[key]} maxLength={type === 'text' ? (key === 'place' ? 160 : 120) : undefined}
                            onChange={e => onEdit({ [key]: e.target.value })}
                            className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-base md:text-sm" />
                    </label>
                ))}
            </div>
            <div className="mt-3">
                <span className="mb-1 block text-xs font-bold text-gray-600">Photo of the child (optional)</span>
                <CertPhotoUpload value={r.photo_url} onChange={photo => onPhoto(r.id, photo)} />
            </div>

            <div className="mt-4 flex flex-wrap items-center gap-2">
                <button type="button" className={plain} disabled={!!busy || !changed}
                    onClick={() => run('save', () => lifeEventApi.saveCertificate(r.id, details), 'Details saved.')}>{icon('save', Save)} Save details</button>
                <button type="button" className={plain} disabled={!!busy || (!!live && changed)} title={live && changed ? 'Save your changes first' : undefined}
                    onClick={preview}>{icon('preview', Eye)} Preview</button>
                {live && <>
                    <button type="button" className={`${button} border-[#140152] bg-[#140152] text-white hover:bg-[#2a0f8f]`} disabled={!!busy || changed}
                        title={changed ? 'Save your changes first' : undefined} onClick={send}>{icon('send', Send)} {cert.emailed_at ? 'Send again' : 'Send now'}</button>
                    <button type="button" className={plain} disabled={!!busy} onClick={copyLink}>{icon('copy', Link2)} Copy the family&apos;s link</button>
                </>}
            </div>

            {live && cert.state !== 'waiting' && (
                <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-[#f5bb00]/40 pt-3 text-sm text-gray-700">
                    <label htmlFor={`days-${r.id}`}>Keep the download open for</label>
                    <select id={`days-${r.id}`} value={days} onChange={e => setDays(Number(e.target.value))} className="rounded-lg border border-gray-300 bg-white px-2 py-1.5 text-base md:text-sm">
                        {[1, 3, 7, 14, 30, 90].map(n => <option key={n} value={n}>{n} {n === 1 ? 'day' : 'days'}</option>)}
                    </select>
                    <button type="button" className={plain} disabled={!!busy}
                        onClick={() => run('open', () => lifeEventApi.setCertificateDownload(r.id, days), 'Download open.')}>{busy === 'open' && icon('open', Save)} {cert.state === 'open' ? 'Change' : 'Open again'}</button>
                    {cert.state === 'open' && (
                        <button type="button" className={`${button} border-red-200 bg-red-50 text-red-700 hover:bg-red-100`} disabled={!!busy}
                            onClick={() => run('close', () => lifeEventApi.setCertificateDownload(r.id, 0), 'Download closed.')}>{busy === 'close' && icon('close', Save)} Close it now</button>
                    )}
                </div>
            )}
            <p aria-live="polite" className={`text-sm font-bold ${error || note ? 'mt-3' : ''} ${error ? 'text-red-700' : 'text-green-800'}`}>{error || note}</p>
        </section>
    )
}
