'use client'
/**
 * Email, switchable from the dashboard.
 *
 * It used to live only in server environment variables, which meant turning it
 * on required a redeploy by whoever held the Render login. That is how a church
 * ends up admitting students, issuing credentials and notifying nobody — the
 * person who notices the silence is never the person who can fix it.
 */
import { useCallback, useEffect, useState } from 'react'
import { Loader2, Mail, Save, Send, CheckCircle, AlertCircle } from 'lucide-react'
import { integrationsApi, type EmailSettings } from '@/lib/api'

export default function EmailSettingsPanel() {
    const [data, setData] = useState<EmailSettings | null>(null)
    const [enabled, setEnabled] = useState(false)
    const [fromName, setFromName] = useState('')
    const [fromAddress, setFromAddress] = useState('')
    const [resendKey, setResendKey] = useState('')
    const [smtpHost, setSmtpHost] = useState('')
    const [areas, setAreas] = useState<Record<string, string>>({})
    const [smtpPort, setSmtpPort] = useState('')
    const [smtpUser, setSmtpUser] = useState('')
    const [smtpPassword, setSmtpPassword] = useState('')
    const [testTo, setTestTo] = useState('')
    const [saving, setSaving] = useState(false)
    const [testing, setTesting] = useState(false)
    const [msg, setMsg] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null)
    const [loadError, setLoadError] = useState<string | null>(null)

    const load = useCallback(() => {
        integrationsApi.getEmail().then(d => {
            setData(d)
            setEnabled(d.email_enabled ?? d.live)
            setFromName(d.email_from_name || d.from_name || '')
            setFromAddress(d.email_from_address || d.from_address || '')
            setSmtpHost(d.smtp_host || '')
            setAreas(Object.fromEntries((d.areas || []).map(a => [a.key, a.address || ''])))
            setSmtpPort(d.smtp_port ? String(d.smtp_port) : '')
            setSmtpUser(d.smtp_user || '')
        }).catch(e => { setData(null); setLoadError((e as Error).message || 'Could not load the email settings.') })
    }, [])
    useEffect(() => { load() }, [load])
    useEffect(() => { if (msg) { const t = setTimeout(() => setMsg(null), 8000); return () => clearTimeout(t) } }, [msg])

    const save = async () => {
        setSaving(true)
        try {
            const d = await integrationsApi.saveEmail({
                email_enabled: enabled,
                email_from_name: fromName.trim(),
                email_from_address: fromAddress.trim(),
                smtp_host: smtpHost.trim(),
                area_addresses: areas,
                smtp_port: smtpPort ? Number(smtpPort) : undefined,
                smtp_user: smtpUser.trim(),
                ...(resendKey.trim() ? { resend_api_key: resendKey.trim() } : {}),
                ...(smtpPassword.trim() ? { smtp_password: smtpPassword.trim() } : {}),
            })
            setData(d); setResendKey(''); setSmtpPassword('')
            setMsg(d.live
                ? { kind: 'ok', text: `Saved. Email is live via ${d.provider}. Send a test to be sure.` }
                : { kind: 'err', text: d.reason || 'Saved, but email is still off.' })
        } catch (e) { setMsg({ kind: 'err', text: (e as Error).message }) }
        finally { setSaving(false) }
    }

    const test = async () => {
        setTesting(true)
        try {
            const r = await integrationsApi.testEmail(testTo.trim())
            setMsg({ kind: 'ok', text: `Sent to ${r.sent_to} via ${r.provider}. Check the inbox, and spam.` })
        } catch (e) { setMsg({ kind: 'err', text: (e as Error).message }) }
        finally { setTesting(false) }
    }

    if (!data) {
        return (
            <div className="bg-white border border-gray-100 rounded-2xl shadow-sm p-5">
                <h2 className="font-black text-[#140152] flex items-center gap-2"><Mail className="w-4 h-4 text-[#f5bb00]" /> Email</h2>
                {loadError ? (
                    <>
                        <p className="text-sm text-red-700 mt-2 flex items-start gap-2">
                            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                            <span>Couldn&apos;t load the email settings. {loadError}</span>
                        </p>
                        <button onClick={() => { setLoadError(null); load() }}
                            className="mt-3 inline-flex items-center gap-2 border border-gray-300 text-[#140152] font-bold px-4 py-2 rounded-lg text-sm">
                            Try again
                        </button>
                    </>
                ) : (
                    <p className="text-sm text-gray-500 mt-2 flex items-center gap-2">
                        <Loader2 className="w-4 h-4 animate-spin" /> Checking…
                    </p>
                )}
            </div>
        )
    }

    return (
        <div className="bg-white border border-gray-100 rounded-2xl shadow-sm p-5">
            <h2 className="font-black text-[#140152] flex items-center gap-2"><Mail className="w-4 h-4 text-[#f5bb00]" /> Email</h2>
            <p className="text-xs text-gray-500 mt-1">
                Admission letters, student sign-in details, notifications and receipts all go out from here.
            </p>

            <div className={`mt-3 rounded-xl border p-3 text-sm flex items-start gap-2 ${data.live ? 'bg-emerald-50 border-emerald-200 text-emerald-900' : 'bg-red-50 border-red-200 text-red-800'}`}>
                {data.live ? <CheckCircle className="w-4 h-4 shrink-0 mt-0.5" /> : <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />}
                <span>
                    {data.live
                        ? <>Email is going out via <strong>{data.provider}</strong>, from <strong>{data.from_address}</strong>.</>
                        : <><strong>No email is being sent.</strong> {data.reason || 'Anyone admitted or registered is never told.'}</>}
                </span>
            </div>

            {msg && (
                <div className={`mt-3 p-2.5 rounded-lg border text-xs flex items-start gap-2 ${msg.kind === 'ok' ? 'bg-green-50 border-green-200 text-green-800' : 'bg-red-50 border-red-200 text-red-800'}`}>
                    {msg.kind === 'ok' ? <CheckCircle className="w-4 h-4 shrink-0" /> : <AlertCircle className="w-4 h-4 shrink-0" />}<span>{msg.text}</span>
                </div>
            )}

            <label className="flex items-center gap-2 mt-4 cursor-pointer">
                <input type="checkbox" checked={enabled} onChange={e => setEnabled(e.target.checked)} className="w-4 h-4" />
                <span className="text-sm font-bold text-[#140152]">Send email</span>
            </label>

            <div className="grid sm:grid-cols-2 gap-3 mt-3">
                <div>
                    <label className="block text-[10px] font-bold uppercase tracking-widest text-gray-500 mb-1">From name</label>
                    <input value={fromName} onChange={e => setFromName(e.target.value)} placeholder="Light Encounter Tabernacle"
                        className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm" />
                </div>
                <div>
                    <label className="block text-[10px] font-bold uppercase tracking-widest text-gray-500 mb-1">From address</label>
                    <input value={fromAddress} onChange={e => setFromAddress(e.target.value)} placeholder="noreply@letw.org"
                        className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm font-mono" />
                </div>
            </div>

            <div className="mt-4 pt-3 border-t border-gray-100">
                <p className="text-[11px] font-black uppercase tracking-widest text-[#140152] mb-2">Resend — recommended</p>
                <label className="block text-[10px] font-bold uppercase tracking-widest text-gray-500 mb-1">
                    API key {data.resend_key_set && <span className="text-emerald-600 normal-case tracking-normal">saved</span>}
                </label>
                <input value={resendKey} onChange={e => setResendKey(e.target.value)} type="password"
                    placeholder={data.resend_key_set ? 'leave blank to keep the saved key' : 're_…'}
                    className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm font-mono" />
                <p className="text-[11px] text-gray-400 mt-1">
                    From resend.com. The from address must be on a domain verified there, or mail is refused.
                </p>
            </div>

            <details className="mt-4 pt-3 border-t border-gray-100">
                <summary className="text-[11px] font-black uppercase tracking-widest text-[#140152] cursor-pointer">
                    {data.areas?.length ? (
                        <div className="mt-4 border-t border-gray-100 pt-4">
                            <p className="text-sm font-bold text-[#140152]">Who each kind of email comes from</p>
                            <p className="text-xs text-gray-500 mt-0.5 max-w-xl">
                                Leave one blank and it is sent from <strong>{fromAddress || 'the address above'}</strong>.
                                Only use a mailbox somebody reads — an address that invites a reply nobody sees is
                                worse than a plain no-reply.
                            </p>
                            <div className="mt-3 space-y-2">
                                {data.areas.map(a => (
                                    <div key={a.key} className="flex flex-wrap items-center gap-2">
                                        <label htmlFor={`area-${a.key}`} className="text-xs font-bold text-gray-700 w-56 shrink-0">{a.label}</label>
                                        <input
                                            id={`area-${a.key}`}
                                            type="email" autoComplete="off" spellCheck={false}
                                            placeholder={fromAddress || 'noreply@letw.org'}
                                            value={areas[a.key] ?? ''}
                                            onChange={e => setAreas(v => ({ ...v, [a.key]: e.target.value }))}
                                            className="flex-1 min-w-[14rem] rounded-lg border border-gray-300 px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#140152]/30"
                                        />
                                    </div>
                                ))}
                            </div>
                        </div>
                    ) : null}
                    Or use your own mail server
                </summary>
                <div className="grid sm:grid-cols-2 gap-3 mt-3">
                    <div>
                        <label className="block text-[10px] font-bold uppercase tracking-widest text-gray-500 mb-1">SMTP host</label>
                        <input value={smtpHost} onChange={e => setSmtpHost(e.target.value)} placeholder="smtp.example.com"
                            className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm font-mono" />
                    </div>
                    <div>
                        <label className="block text-[10px] font-bold uppercase tracking-widest text-gray-500 mb-1">Port</label>
                        <input value={smtpPort} onChange={e => setSmtpPort(e.target.value)} placeholder="587" inputMode="numeric"
                            className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm font-mono" />
                    </div>
                    <div>
                        <label className="block text-[10px] font-bold uppercase tracking-widest text-gray-500 mb-1">Username</label>
                        <input value={smtpUser} onChange={e => setSmtpUser(e.target.value)}
                            className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm font-mono" />
                    </div>
                    <div>
                        <label className="block text-[10px] font-bold uppercase tracking-widest text-gray-500 mb-1">
                            Password {data.smtp_password_set && <span className="text-emerald-600 normal-case tracking-normal">saved</span>}
                        </label>
                        <input value={smtpPassword} onChange={e => setSmtpPassword(e.target.value)} type="password"
                            placeholder={data.smtp_password_set ? 'leave blank to keep it' : ''}
                            className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm font-mono" />
                    </div>
                </div>
                <p className="text-[11px] text-gray-400 mt-1">Used only when no Resend key is set.</p>
            </details>

            <div className="mt-4 flex flex-wrap items-center gap-2">
                <button onClick={save} disabled={saving}
                    className="inline-flex items-center gap-2 bg-[#140152] hover:bg-[#1d0175] text-white font-bold px-4 py-2.5 rounded-lg text-sm disabled:opacity-50">
                    {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />} Save
                </button>
                <span className="text-gray-300">|</span>
                <input value={testTo} onChange={e => setTestTo(e.target.value)} placeholder="your@email.com"
                    className="border border-gray-200 rounded-lg px-3 py-2 text-sm min-w-[200px]" />
                <button onClick={test} disabled={testing || !testTo.trim()}
                    className="inline-flex items-center gap-2 border border-gray-300 text-[#140152] font-bold px-4 py-2.5 rounded-lg text-sm disabled:opacity-50">
                    {testing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />} Send a test
                </button>
            </div>
            <p className="text-[11px] text-gray-400 mt-2">
                The test actually sends one — it is the only way to know this works, rather than that the settings look right.
            </p>
        </div>
    )
}
