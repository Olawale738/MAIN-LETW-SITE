'use client'
import React, { useState } from 'react'
import { Button } from '@/components/ui/button'
import { useRouter, useSearchParams } from 'next/navigation'
import Link from 'next/link'
import { authApi } from '@/lib/api'
import { PLACE_KEY, sameSitePath } from '@/lib/sameSite'
import { Loader2, Globe2 } from 'lucide-react'
import { COUNTRIES, CONTINENTS, countriesIn, findCountry, type Continent } from '@/lib/countries'

export default function RegisterForm() {
    const router = useRouter()
    const searchParams = useSearchParams()
    const requested = sameSitePath(searchParams.get('redirect') || searchParams.get('next'), '')

    const [formData, setFormData] = useState({ name: '', email: '', phone: '' })
    const [continent, setContinent] = useState<Continent | ''>('')
    const [countryCode, setCountryCode] = useState('')
    const [loading, setLoading] = useState(false)
    const [error, setError] = useState('')

    const country = findCountry(countryCode)
    const countries = continent ? countriesIn(continent as Continent) : []

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault()
        if (!continent || !countryCode) {
            setError('Please select your continent and country so our pastoral team can connect you with the nearest branch.')
            return
        }
        setLoading(true)
        setError('')

        try {
            await authApi.register({
                name: formData.name,
                email: formData.email,
                phone: formData.phone || undefined,
                country_code: countryCode,
                country_name: country?.name,
                continent: continent,
            })

            const params = new URLSearchParams()
            params.set('email', formData.email)
            params.set('name', formData.name)
            if (requested) localStorage.setItem(PLACE_KEY, requested)
            else localStorage.removeItem(PLACE_KEY)
            router.push(`/auth/verify-email?${params.toString()}`)
        } catch (err: unknown) {
            const errorMessage = err instanceof Error ? err.message : 'Registration failed. Please try again.'
            setError(errorMessage)
        } finally {
            setLoading(false)
        }
    }

    return (
        <div className="w-full">
            {error && (
                <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-xl mb-4 text-sm">
                    {error}
                </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                    <label className="block text-sm font-medium mb-1 text-gray-700">Full Name</label>
                    <input
                        required
                        type="text"
                        className="w-full p-3 border border-gray-200 rounded-lg bg-gray-50 focus:bg-white text-gray-900 placeholder-gray-400 focus:ring-2 focus:ring-[#140152] focus:border-transparent transition-all"
                        placeholder="John Doe"
                        value={formData.name}
                        onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    />
                </div>
                <div>
                    <label className="block text-sm font-medium mb-1 text-gray-700">Email Address</label>
                    <input
                        required
                        type="email"
                        className="w-full p-3 border border-gray-200 rounded-lg bg-gray-50 focus:bg-white text-gray-900 placeholder-gray-400 focus:ring-2 focus:ring-[#140152] focus:border-transparent transition-all"
                        placeholder="you@example.com"
                        value={formData.email}
                        onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                    />
                </div>

                <div>
                    <label className="block text-sm font-medium mb-1 text-gray-700">Phone number <span className="text-gray-400 font-normal">(for SMS updates)</span></label>
                    <input
                        type="tel"
                        className="w-full p-3 border border-gray-200 rounded-lg bg-gray-50 focus:bg-white text-gray-900 placeholder-gray-400 focus:ring-2 focus:ring-[#140152] focus:border-transparent transition-all"
                        placeholder="e.g. 0803 123 4567"
                        value={formData.phone}
                        onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                    />
                </div>

                <div>
                    <label className="block text-sm font-medium mb-1 text-gray-700 inline-flex items-center gap-1.5">
                        <Globe2 className="w-3.5 h-3.5 text-[#f5bb00]" /> Continent <span className="text-red-500">*</span>
                    </label>
                    <select
                        required
                        value={continent}
                        onChange={(e) => { setContinent(e.target.value as Continent | ''); setCountryCode('') }}
                        className="w-full p-3 border border-gray-200 rounded-lg bg-gray-50 focus:bg-white text-gray-900 focus:ring-2 focus:ring-[#140152] focus:border-transparent transition-all">
                        <option value="">Select continent…</option>
                        {CONTINENTS.map(c => <option key={c} value={c}>{c}</option>)}
                    </select>
                </div>
                <div>
                    <label className="block text-sm font-medium mb-1 text-gray-700 inline-flex items-center gap-1.5">
                        Country <span className="text-red-500">*</span>
                    </label>
                    <select
                        required
                        disabled={!continent}
                        value={countryCode}
                        onChange={(e) => setCountryCode(e.target.value)}
                        className="w-full p-3 border border-gray-200 rounded-lg bg-gray-50 focus:bg-white text-gray-900 focus:ring-2 focus:ring-[#140152] focus:border-transparent transition-all disabled:opacity-50">
                        <option value="">{continent ? 'Select country…' : 'Pick a continent first'}</option>
                        {countries.map(c => <option key={c.code} value={c.code}>{c.flag} {c.name}</option>)}
                    </select>
                </div>

                <Button
                    type="submit"
                    disabled={loading}
                    className="w-full py-6 text-lg bg-[#140152] hover:bg-[#1d0175] text-white mt-2 shadow-lg shadow-indigo-900/20"
                >
                    {loading ? (
                        <>
                            <Loader2 className="w-5 h-5 animate-spin mr-2" />
                            Creating Account...
                        </>
                    ) : (
                        'Register'
                    )}
                </Button>
            </form>

            <p className="text-center text-sm text-gray-500 mt-8">
                Already have an account? <Link href={requested ? `/auth/login?next=${encodeURIComponent(requested)}` : '/auth/login'} className="text-[#140152] font-semibold hover:text-gold-ink transition-colors">Sign In</Link>
            </p>
        </div>
    )
}
