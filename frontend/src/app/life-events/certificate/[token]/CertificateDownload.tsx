'use client'

import { useEffect, useState } from 'react'
import { Download, Loader2 } from 'lucide-react'
import { CHURCH_EMAIL } from '@/components/contact/ContactForm'
import { ApiError, lifeEventApi, type CertificatePage } from '@/lib/api'
import { longDate } from '@/lib/sundays'

const button = 'inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-[#f5bb00] px-7 py-3.5 text-base font-black text-[#140152] hover:bg-[#ffcc1f]'

export default function CertificateDownload({ token }: { token: string }) {
    const [cert, setCert] = useState<CertificatePage | null>(null)
    const [problem, setProblem] = useState<'' | 'missing' | 'offline'>('')
    const [tries, setTries] = useState(0)

    useEffect(() => {
        let gone = false
        lifeEventApi.certificatePage(token)
            .then(c => { if (!gone) setCert(c) })
            .catch(e => { if (!gone) setProblem(e instanceof ApiError && e.status === 404 ? 'missing' : 'offline') })
        return () => { gone = true }
    }, [token, tries])

    const ask = (number?: string) =>
        `mailto:${CHURCH_EMAIL}?subject=${encodeURIComponent(`Dedication certificate${number ? ` ${number}` : ''}`)}`

    let title = 'Opening the certificate'
    let body: React.ReactNode = <Loader2 className="mx-auto h-8 w-8 animate-spin text-[#140152]" aria-label="Loading" />

    if (problem === 'offline') {
        title = 'We could not reach the church server'
        body = <>
            <p>Please check your connection and try again.</p>
            <button type="button" onClick={() => { setProblem(''); setTries(n => n + 1) }} className={`mt-6 ${button}`}>Try again</button>
        </>
    } else if (problem === 'missing' || cert?.state === 'withdrawn') {
        title = 'We can’t find a certificate here'
        body = <>
            <p>Please open the link in your email again. If it still doesn’t work, the church office can help.</p>
            <a href={ask(cert?.number)} className={`mt-6 ${button}`}>Email the church office</a>
        </>
    } else if (cert?.state === 'closed') {
        title = 'This download has closed'
        body = <>
            <p>The certificate was also attached to the email we sent you. If you can’t find it, the church office can open this page again.</p>
            <a href={ask(cert.number)} className={`mt-6 ${button}`}>Ask the church office</a>
            <p className="mt-5 text-sm">Certificate number {cert.number}</p>
        </>
    } else if (cert) {
        title = cert.child_name ?? 'Certificate of dedication'
        const waiting = cert.state === 'waiting'
        body = <>
            <p>
                {waiting ? 'To be dedicated' : 'Dedicated'} on {longDate(cert.dedicated_on!, true)}<br />at {cert.place}
            </p>
            {waiting
                ? <p className="mt-6 rounded-xl bg-[#140152]/5 px-5 py-4 text-[#140152]">The certificate opens here on <strong>{longDate(cert.opens_on!)}</strong>. We will email it to you that day too.</p>
                : <>
                    <a href={lifeEventApi.certificateFileUrl(token)} className={`mt-7 ${button}`}><Download className="h-5 w-5" /> Download the certificate</a>
                    <p className="mt-5">You can download it until <strong className="text-[#140152]">{longDate(cert.closes_on!)}</strong>. Save a copy or print it before then.</p>
                </>}
            <p className="mt-6 border-t border-[#c99a16]/40 pt-5 text-sm">
                Certificate number {cert.number}. If a name or date is wrong, <a href={ask(cert.number)} className="font-bold text-[#140152] underline">tell the church office</a>.
            </p>
        </>
    }

    return (
        <main className="flex min-h-[80vh] items-center justify-center bg-[#140152] px-4 py-28">
            {/* The same double gold line as the certificate itself. */}
            <div className="w-full max-w-xl border-2 border-[#f5bb00] bg-[#fffdf7] p-1.5 shadow-2xl">
                <div className="border border-[#c99a16]/60 px-5 py-9 text-balance text-center text-base leading-relaxed text-gray-700 sm:px-10">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src="/church-mark.png" alt="" width={96} height={82} className="mx-auto mb-5 h-[82px] w-24" />
                    <p className="text-gold-ink">Certificate of Child Dedication</p>
                    <h1 className="mb-4 mt-1 break-words text-3xl font-black leading-tight text-[#140152] sm:text-4xl" aria-live="polite">{title}</h1>
                    {body}
                </div>
            </div>
        </main>
    )
}
