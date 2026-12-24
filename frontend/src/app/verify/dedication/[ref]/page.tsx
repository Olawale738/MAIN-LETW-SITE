'use client'
/** Where the QR code on a child dedication certificate leads. */

import { Suspense, use, useEffect, useState } from 'react'
import { useSearchParams } from 'next/navigation'
import { Loader2, ShieldCheck, ShieldX } from 'lucide-react'
import { CHURCH_EMAIL } from '@/components/contact/ContactForm'
import { lifeEventApi, type CertificateCheck } from '@/lib/api'
import { longDate } from '@/lib/sundays'

const Checking = () => (
    <p className="flex items-center justify-center gap-3 text-lg text-white"><Loader2 className="h-6 w-6 animate-spin text-[#f5bb00]" /> Checking the certificate…</p>
)

export default function VerifyDedicationPage({ params }: { params: Promise<{ ref: string }> }) {
    const { ref } = use(params)
    return (
        <main className="flex min-h-screen items-center justify-center bg-[#140152] px-4 py-24">
            <Suspense fallback={<Checking />}><Result code={ref} /></Suspense>
        </main>
    )
}

function Result({ code }: { code: string }) {
    const s = useSearchParams()?.get('s') ?? ''
    const [result, setResult] = useState<CertificateCheck | 'offline' | null>(null)
    const [tries, setTries] = useState(0)

    useEffect(() => {
        let gone = false
        lifeEventApi.checkCertificate(code, s)
            .then(r => { if (!gone) setResult(r) })
            .catch(() => { if (!gone) setResult('offline') })
        return () => { gone = true }
    }, [code, s, tries])

    if (!result) return <Checking />
    if (result === 'offline') {
        return (
            <div className="text-center text-white">
                <p className="text-lg">We could not reach the church server to check this.</p>
                <button type="button" onClick={() => { setResult(null); setTries(n => n + 1) }}
                    className="mt-5 min-h-12 rounded-xl bg-[#f5bb00] px-7 py-3 font-black text-[#140152]">Try again</button>
            </div>
        )
    }

    return (
        <div className="w-full max-w-lg overflow-hidden rounded-3xl bg-white shadow-2xl">
            <div className={`px-6 py-8 text-center text-white ${result.valid ? 'bg-emerald-700' : 'bg-red-700'}`}>
                {result.valid ? <ShieldCheck className="mx-auto h-14 w-14" /> : <ShieldX className="mx-auto h-14 w-14" />}
                <h1 className="mt-3 text-3xl font-black">{result.valid ? 'This certificate is genuine' : 'This does not match our records'}</h1>
            </div>
            <div className="px-6 py-7 sm:px-8">
                {result.valid ? <>
                    <p className="text-gray-700">Check that the paper in front of you says the same:</p>
                    <dl className="mt-4 divide-y divide-gray-200 border-y border-gray-200">
                        {([
                            ['Child', result.child_name],
                            ['Dedicated on', result.dedicated_on && longDate(result.dedicated_on, true)],
                            ['Minister', result.minister],
                            ['Certificate number', result.number],
                            ['Code under the number', result.fingerprint],
                        ] as const).map(([k, v]) => (
                            <div key={k} className="py-3 sm:flex sm:justify-between sm:gap-6">
                                <dt className="text-gray-600">{k}</dt>
                                <dd className="break-words font-bold text-[#140152] sm:text-right">{v}</dd>
                            </div>
                        ))}
                    </dl>
                    <p className="mt-5 text-sm text-gray-600">This is a church record of a child dedication. It is not a government birth certificate.</p>
                </> : (
                    <p className="text-gray-700">
                        It may be an older copy that the church has since corrected, or it may not be from us.
                        Please ask the church office at <a href={`mailto:${CHURCH_EMAIL}`} className="font-bold text-[#140152] underline">{CHURCH_EMAIL}</a>.
                    </p>
                )}
            </div>
        </div>
    )
}
