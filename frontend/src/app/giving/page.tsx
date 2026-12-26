'use client'

import { toast } from 'sonner'
import { useState, useEffect } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Heart, HandHeart, Building, Users, BookOpen, CreditCard, Landmark, Bitcoin, CheckCircle2, ChevronRight, Copy, ChevronDown, Loader2, Globe } from 'lucide-react'
import { motion, AnimatePresence } from 'framer-motion'
import { cn } from '@/lib/utils'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { CHURCH_EMAIL } from '@/components/contact/formHelp'
import { paymentsApi, ministryContentApi, type PaymentProvider } from '@/lib/api'

// Defaults — overridden by admin via /admin/giving-content
const DEFAULTS = {
  hero: {
    eyebrow: 'Secure Giving',
    title_a: 'Sow Into',
    title_b: 'Good Ground',
    scripture: '"Give, and it will be given to you. A good measure, pressed down, shaken together and running over, will be poured into your lap."',
    scripture_ref: '— Luke 6:38',
    footer_name: 'Join Our Givers Family',
    footer_subtitle: 'Hearts sown into the vision',
  },
  tabs: {
    card: 'Card',
    bank: 'Transfer',
    intl: 'International',
    paypal: 'Paypal',
  },
  bank_naira: {
    heading: 'Naira Account',
    bank_label: 'Bank',
    bank_value: 'Providus Bank',
    account_label: 'Account',
    account_value: 'Light Encounter Tabernacle',
    number: '1308078805',
  },
  bank_usd: {
    heading: 'Domiciliary (USD)',
    bank_label: 'Bank',
    bank_value: 'Zenith Bank',
    account_label: '',
    account_value: '',
    number: '',
  },
  paypal: {
    heading: 'PayPal',
    body: 'Send your gift via PayPal to our church account.',
    footer: 'Transactions are inevitable and non-reversible.',
  },
}

/** In place of the Give button until we know which payment companies are on. */
function NotReadyYet({ failed, onTryAgain }: { failed: boolean; onTryAgain: () => void }) {
  if (!failed) return (
    <Button disabled className="w-full h-14 text-base shadow-none bg-gray-100 text-gray-600 font-bold rounded-xl">
      <Loader2 aria-hidden className="w-5 h-5 animate-spin" /> One moment
    </Button>
  )
  return (
    <div className="space-y-3">
      <p role="alert" className="text-center text-sm text-gray-700">We could not reach our payment page. Try again, or give by bank under Transfer.</p>
      <Button onClick={onTryAgain} className="w-full h-14 text-base bg-[#140152] text-white font-bold rounded-xl hover:bg-[#1d0275]">Try again</Button>
    </div>
  )
}

const FUNDS = [
  { id: 'tithe', name: 'Tithes & Offerings', icon: Heart },
  { id: 'building', name: 'Building Fund', icon: Building },
  { id: 'missions', name: 'Missions', icon: Users },
  { id: 'charity', name: 'Charity', icon: HandHeart },
  { id: 'education', name: 'Education', icon: BookOpen },
]

export default function GivingPage() {
  const [activeMethod, setActiveMethod] = useState<'card' | 'bank' | 'intl' | 'paypal'>('card')
  const [amount, setAmount] = useState('5000')
  const [email, setEmail] = useState('')
  const [copied, setCopied] = useState(false)
  const [fund, setFund] = useState('tithe')
  const [providers, setProviders] = useState<PaymentProvider[]>([])
  const [intlProviders, setIntlProviders] = useState<PaymentProvider[]>([])
  const [selectedProviderId, setSelectedProviderId] = useState('')
  const [intlProviderId, setIntlProviderId] = useState('')
  const [intlAmount, setIntlAmount] = useState('25')
  // Which payment companies are on takes a few seconds to arrive.
  const [paymentPage, setPaymentPage] = useState<'loading' | 'ready' | 'failed'>('loading')
  const [submitting, setSubmitting] = useState(false)
  const [giveError, setGiveError] = useState<string | null>(null)
  const [manualInstructions, setManualInstructions] = useState<string | null>(null)
  const [cms, setCms] = useState<typeof DEFAULTS>(DEFAULTS)
  // Recurring giving — 'once' or 'monthly'. Only offered when the selected
  // provider can bill on a schedule (Stripe / Paystack); reset to 'once' when
  // the donor switches to a provider that can't.
  const [frequency, setFrequency] = useState<'once' | 'monthly'>('once')

  // Another page can send someone here for one fund: /giving?fund=charity&give=monthly
  useEffect(() => {
    const asked = new URLSearchParams(window.location.search)
    if (FUNDS.some(f => f.id === asked.get('fund'))) setFund(asked.get('fund')!)
    if (asked.get('give') === 'monthly') setFrequency('monthly')
  }, [])

  // Load admin CMS content (every visible word is editable).
  useEffect(() => {
    ministryContentApi.get('giving').then((r) => {
      const c = r.content || {}
      setCms({
        hero: { ...DEFAULTS.hero, ...(c.hero || {}) },
        tabs: { ...DEFAULTS.tabs, ...(c.tabs || {}) },
        bank_naira: { ...DEFAULTS.bank_naira, ...(c.bank_naira || {}) },
        bank_usd: { ...DEFAULTS.bank_usd, ...(c.bank_usd || {}) },
        paypal: { ...DEFAULTS.paypal, ...(c.paypal || {}) },
      })
    }).catch(() => { /* defaults stay */ })
  }, [])

  // Load admin-configured payment providers from API. Card tab uses NGN providers;
  // International tab uses Stripe + any non-NGN provider. Bank & PayPal tabs unchanged.
  const loadProviders = () => {
    paymentsApi.publicProviders()
      .then((p) => {
        const ngnCard = p.filter(x => x.slug !== 'manual' && (x.currency || '').toUpperCase() === 'NGN')
        const intl = p.filter(x => x.slug !== 'manual' && (x.slug === 'stripe' || x.slug === 'paypal' || (x.currency || '').toUpperCase() !== 'NGN'))
        setProviders(ngnCard)
        setIntlProviders(intl)
        if (ngnCard[0]) setSelectedProviderId(ngnCard[0].id)
        if (intl[0]) setIntlProviderId(intl[0].id)
        setPaymentPage('ready')
      })
      .catch(() => setPaymentPage('failed'))
  }
  useEffect(loadProviders, [])
  const tryAgain = () => { setPaymentPage('loading'); loadProviders() }

  const RECURRING_SLUGS = ['stripe', 'paystack']
  const selectedCard = providers.find(p => p.id === selectedProviderId)
  const cardRecurringOk = !!selectedCard && RECURRING_SLUGS.includes(selectedCard.slug)
  const selectedIntl = intlProviders.find(p => p.id === intlProviderId)
  const intlRecurringOk = !!selectedIntl && RECURRING_SLUGS.includes(selectedIntl.slug)
  const intlCurrency = selectedIntl?.currency || 'USD'
  const intlSymbol = ({ USD: '$', EUR: '€', GBP: '£', CAD: 'C$', AUD: 'A$', ZAR: 'R' } as Record<string, string>)[intlCurrency] || intlCurrency + ' '
  const isValidIntlAmount = intlAmount && !isNaN(parseFloat(intlAmount)) && parseFloat(intlAmount) > 0
  // A single gift needs only an amount. A monthly one needs an email: the payment
  // company writes there each time, and we find the gift by it to stop it.
  const intlNeedsEmail = frequency === 'monthly' && intlRecurringOk && !email.trim()
  const isValidIntl = !!isValidIntlAmount && !intlNeedsEmail

  const handleIntlGive = async () => {
    if (!isValidIntl || !intlProviderId) return
    setSubmitting(true)
    setGiveError(null)
    setManualInstructions(null)
    try {
      const r = await paymentsApi.checkout({
        provider_id: intlProviderId,
        amount: parseFloat(intlAmount),
        currency: intlCurrency,
        fund: FUNDS.find(f => f.id === fund)?.name || 'Donation',
        payer_name: 'Anonymous',
        payer_email: email || undefined,
        interval: frequency === 'monthly' && intlRecurringOk ? 'monthly' : null,
      })
      if (r.checkout_url) {
        window.location.href = r.checkout_url
        return
      }
      if (r.instructions_md) {
        setManualInstructions(r.instructions_md + (r.reference ? `\n\nReference: ${r.reference}` : ''))
        return
      }
      setGiveError('Payment provider did not return a checkout URL.')
    } catch (err) {
      setGiveError((err as Error).message || 'Failed to start checkout. Please try again.')
    } finally {
      setSubmitting(false)
    }
  }

  // Recurring donors self-manage (update card, pause, cancel) via Stripe's
  // Customer Portal. We look them up by the email they gave with.
  const [managing, setManaging] = useState(false)
  const handleManageRecurring = async () => {
    const who = (email || window.prompt('Enter the email you used when you set up your monthly gift:') || '').trim()
    if (!who) return
    setManaging(true)
    setGiveError(null)
    try {
      const r = await paymentsApi.billingPortal(who, typeof window !== 'undefined' ? window.location.href : undefined)
      if (r.url) { window.location.href = r.url; return }
      setGiveError('Could not open the management portal. Please try again.')
    } catch (err) {
      setGiveError((err as Error).message || 'No recurring gift found for that email.')
    } finally {
      setManaging(false)
    }
  }

  const handleCopy = (text: string) => {
    navigator.clipboard.writeText(text)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
    toast.success('Copied to clipboard!')
  }

  const paymentMethods = [
    { id: 'card', name: cms.tabs.card, icon: CreditCard },
    { id: 'bank', name: cms.tabs.bank, icon: Landmark },
    { id: 'intl', name: cms.tabs.intl, icon: Globe },
    { id: 'paypal', name: cms.tabs.paypal, icon: Bitcoin },
  ]

  // Basic validation check
  const isValidAmount = amount && !isNaN(parseInt(amount)) && parseInt(amount) > 0;
  const cardMonthly = frequency === 'monthly' && cardRecurringOk
  const isValid = !!isValidAmount && !(cardMonthly && !email.trim());

  const getFundName = (id: string) => FUNDS.find(f => f.id === id)?.name || 'Donation';

  // Initiate checkout via admin-managed provider, then redirect to its hosted page.
  const handleGive = async () => {
    if (!isValid || !selectedProviderId) return
    setSubmitting(true)
    setGiveError(null)
    setManualInstructions(null)
    try {
      const r = await paymentsApi.checkout({
        provider_id: selectedProviderId,
        amount: parseInt(amount),
        fund: getFundName(fund),
        payer_name: 'Anonymous',
        payer_email: email || undefined,
        interval: frequency === 'monthly' && cardRecurringOk ? 'monthly' : null,
      })
      if (r.checkout_url) {
        window.location.href = r.checkout_url
        return
      }
      if (r.instructions_md) {
        setManualInstructions(r.instructions_md + (r.reference ? `\n\nReference: ${r.reference}` : ''))
        return
      }
      // Provider returned neither URL nor instructions — surface this loudly
      // so the donor doesn't think nothing happened.
      setGiveError(
        'Payment provider did not return a checkout URL. Ask an admin to check ' +
        'the provider key + redirect-after settings at /admin/payments.'
      )
    } catch (err) {
      setGiveError((err as Error).message || 'Failed to start checkout. Please try again.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="min-h-screen">
      <div className="relative bg-[#140152] overflow-hidden flex flex-col justify-center" style={{ minHeight: '100vh' }}>
      {/* Background Effects */}
      <div className="absolute inset-0 z-0">
        <div className="absolute inset-0 bg-cover bg-center opacity-20" style={{ backgroundImage: 'url(/giving.png)' }} />
        <div className="absolute top-0 right-0 w-[500px] h-[500px] bg-[#f5bb00]/15 rounded-full blur-[100px] -translate-y-1/2 translate-x-1/2" />
        <div className="absolute bottom-0 left-0 w-[500px] h-[500px] bg-blue-500/10 rounded-full blur-[100px] translate-y-1/2 -translate-x-1/2" />
        <div className="absolute bottom-0 left-0 right-0 h-1 bg-gradient-to-r from-transparent via-[#f5bb00] to-transparent opacity-40" />
      </div>

      <div className="container mx-auto px-4 pt-24 pb-8 md:pt-32 relative z-10">
        <div className="grid lg:grid-cols-2 gap-12 items-center">

          {/* Left Column: Inspiring Text */}
          <div className="text-white space-y-8 text-center lg:text-left">
            <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white/10 backdrop-blur-sm border border-white/10">
              <span className="w-2 h-2 rounded-full bg-[#f5bb00] animate-pulse" />
              <span className="text-[#f5bb00] font-bold text-xs uppercase tracking-widest">{cms.hero.eyebrow}</span>
            </div>

            <h1 className="text-5xl md:text-7xl font-black leading-tight">
              {cms.hero.title_a} <br />
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-[#f5bb00] to-yellow-200">
                {cms.hero.title_b}
              </span>
            </h1>

            <p className="text-xl text-gray-300 leading-relaxed max-w-2xl mx-auto lg:mx-0">
              {cms.hero.scripture}
              <span className="block mt-2 text-[#f5bb00] font-bold">{cms.hero.scripture_ref}</span>
            </p>

            <div className="hidden lg:flex gap-8 pt-8">
              <div className="flex -space-x-4">
                {[
                  'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=100&h=100&fit=crop&crop=faces',
                  'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=100&h=100&fit=crop&crop=faces',
                  'https://images.unsplash.com/photo-1438761681033-6461ffad8d80?w=100&h=100&fit=crop&crop=faces',
                  'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=100&h=100&fit=crop&crop=faces'
                ].map((src, i) => (
                  <div key={i} className="w-12 h-12 rounded-full border-2 border-[#140152] overflow-hidden bg-white/10 backdrop-blur">
                    <img
                      src={src}
                      alt={`Giver ${i + 1}`}
                      className="w-full h-full object-cover"
                    />
                  </div>
                ))}
              </div>
              <div>
                <p className="font-bold text-lg">{cms.hero.footer_name}</p>
                <p className="text-sm text-gray-400">{cms.hero.footer_subtitle}</p>
              </div>
            </div>
          </div>

          {/* Right Column: Floating Giving Card */}
          <motion.div
            initial={{ opacity: 0, y: 50 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
            className="w-full max-w-md mx-auto"
          >
            <Card className="border-none shadow-2xl bg-white/95 backdrop-blur-xl rounded-[2rem] overflow-hidden">
              <div className="grid grid-cols-2 gap-1 bg-[#140152]/5 p-1.5 m-2 rounded-xl">
                {paymentMethods.map(method => (
                  <button
                    key={method.id}
                    onClick={() => setActiveMethod(method.id as any)}
                    className={cn(
                      "min-w-0 min-h-11 flex items-center justify-center gap-2 px-2 py-3 rounded-lg text-sm font-bold transition-all",
                      activeMethod === method.id
                        ? "bg-white text-[#140152] shadow-sm"
                        : "text-gray-500 hover:text-[#140152]"
                    )}
                  >
                    <method.icon className="w-4 h-4 shrink-0" />
                    <span className="truncate">{method.name}</span>
                  </button>
                ))}
              </div>

              <CardContent className="p-6 md:p-8 space-y-6">

                <AnimatePresence mode="wait">
                  {activeMethod === 'card' && (
                    <motion.div
                      key="card"
                      initial={{ opacity: 0, x: 20 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0, x: -20 }}
                      className="space-y-6"
                    >
                      {/* Fund Selector */}
                      <div className="space-y-2">
                        <label className="text-xs font-extrabold text-[#140152] uppercase tracking-wider ml-1">Select Fund</label>
                        <Select onValueChange={setFund} value={fund}>
                          <SelectTrigger className="w-full h-14 rounded-xl border-gray-200 bg-gray-50/50 hover:bg-gray-100 transition-colors focus:ring-1 focus:ring-[#140152] focus:border-[#140152]">
                            <div className="flex items-center gap-3">
                              <div className="w-8 h-8 rounded-lg bg-[#f5bb00]/10 flex items-center justify-center text-[#f5bb00]">
                                {FUNDS.map(f => f.id === fund && <f.icon key={f.id} className="w-4 h-4" />)}
                              </div>
                              <SelectValue placeholder="Select Fund">{getFundName(fund)}</SelectValue>
                            </div>
                          </SelectTrigger>
                          <SelectContent>
                            {FUNDS.map(f => (
                              <SelectItem key={f.id} value={f.id} className="font-medium">
                                {f.name}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>

                      {/* Frequency — one-time vs monthly recurring. Only when
                            the selected provider can bill on a schedule. */}
                      {cardRecurringOk && (
                        <div className="space-y-2">
                          <label className="text-xs font-extrabold text-[#140152] uppercase tracking-wider ml-1">Frequency</label>
                          <div className="grid grid-cols-2 gap-2 bg-[#140152]/5 p-1.5 rounded-xl">
                            {([['once', 'Give once'], ['monthly', 'Monthly']] as const).map(([id, label]) => (
                              <button key={id} onClick={() => setFrequency(id)}
                                className={cn(
                                  "py-2.5 rounded-lg text-sm font-bold transition-all",
                                  frequency === id ? "bg-white text-[#140152] shadow-sm" : "text-gray-500 hover:text-[#140152]"
                                )}>
                                {label}
                              </button>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* Amount Presets */}
                      <div className="space-y-2">
                        <label className="text-xs font-extrabold text-[#140152] uppercase tracking-wider ml-1">Or Choose Amount</label>
                        <div className="grid grid-cols-4 gap-2">
                          {['1000', '5000', '10000', '50000'].map((amt) => (
                            <button
                              key={amt}
                              onClick={() => setAmount(amt)}
                              className={cn(
                                "py-2.5 rounded-xl border font-bold text-xs transition-all",
                                amount === amt
                                  ? "border-[#140152] bg-[#140152] text-white shadow-lg shadow-[#140152]/30"
                                  : "border-gray-200 text-gray-500 hover:border-[#140152] bg-white"
                              )}
                            >
                              ₦{parseInt(amt).toLocaleString()}
                            </button>
                          ))}
                        </div>
                      </div>

                      {/* Custom Amount */}
                      <div className="space-y-2">
                        <div className="relative">
                          <span className="absolute left-4 top-1/2 -translate-y-1/2 text-[#140152] font-black text-lg">₦</span>
                          <input
                            type="number"
                            value={amount}
                            onChange={(e) => setAmount(e.target.value)}
                            placeholder="Custom Amount"
                            className="w-full h-14 pl-10 pr-4 rounded-xl border-gray-200 bg-gray-50/50 hover:bg-gray-100 focus:bg-white transition-all focus:ring-2 focus:ring-[#140152] focus:border-transparent outline-none font-bold text-xl text-[#140152]"
                          />
                        </div>
                      </div>

                      {/* Email */}
                      <div className="space-y-2">
                        <input
                          type="email"
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          aria-label="Your email"
                          placeholder={cardMonthly ? 'Your email, for each receipt' : 'Email (optional, for receipt)'}
                          className="w-full h-14 px-4 rounded-xl border-gray-200 bg-gray-50/50 hover:bg-gray-100 focus:bg-white transition-all focus:ring-2 focus:ring-[#140152] focus:border-transparent outline-none font-medium text-[#140152]"
                        />
                      </div>

                      {/* Provider selector — shown only when more than one is configured */}
                      {providers.length > 1 && (
                        <div className="space-y-2">
                          <label className="text-xs font-extrabold text-[#140152] uppercase tracking-wider ml-1">Payment Method</label>
                          <div className="grid grid-cols-2 gap-2">
                            {providers.map(p => (
                              <button key={p.id} onClick={() => setSelectedProviderId(p.id)}
                                className={cn(
                                  "px-3 py-2 rounded-xl border text-left text-sm font-bold transition-all",
                                  selectedProviderId === p.id
                                    ? "border-[#140152] bg-[#140152] text-white shadow-md"
                                    : "border-gray-200 text-gray-600 bg-white hover:border-[#140152]"
                                )}>
                                {p.name}
                              </button>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* Errors / manual-payment instructions surface here so
                            the donor never has to wonder if the click did anything. */}
                      {giveError && (
                        <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-900 text-sm flex items-start gap-2">
                          <span className="font-bold">Could not start checkout:</span>
                          <span className="flex-1">{giveError}</span>
                          <button onClick={() => setGiveError(null)} className="text-xs underline text-red-700">Dismiss</button>
                        </div>
                      )}
                      {manualInstructions && (
                        <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-amber-900">
                          <p className="font-black mb-2">Payment Instructions</p>
                          <pre className="text-left bg-white/60 rounded-lg p-3 text-sm whitespace-pre-wrap font-sans">{manualInstructions}</pre>
                          <button onClick={() => setManualInstructions(null)} className="mt-3 text-xs underline text-amber-700">Close</button>
                        </div>
                      )}

                      {/* Action Button */}
                      <div className="pt-2">
                        {paymentPage !== 'ready' ? (
                          <NotReadyYet failed={paymentPage === 'failed'} onTryAgain={tryAgain} />
                        ) : providers.length === 0 ? (
                          <Button
                            disabled
                            className="w-full h-14 text-base shadow-none bg-gray-100 text-gray-400 font-bold rounded-xl"
                          >
                            Giving setup in progress
                          </Button>
                        ) : !isValid ? (
                          <Button
                            disabled
                            className="w-full h-14 text-base shadow-none bg-gray-100 text-gray-400 font-bold rounded-xl"
                          >
                            {!isValidAmount ? 'Enter Valid Amount' : 'Enter Email to Give'}
                          </Button>
                        ) : (
                          <Button
                            onClick={handleGive}
                            disabled={submitting}
                            className="w-full h-14 text-base shadow-xl shadow-[#f5bb00]/20 bg-[#f5bb00] text-[#140152] font-bold rounded-xl hover:bg-[#ffc820] hover:scale-[1.02] active:scale-[0.98] transition-all flex items-center justify-center gap-2 disabled:opacity-70"
                          >
                            {submitting ? <Loader2 className="w-5 h-5 animate-spin" /> : null}
                            Give ₦{parseInt(amount || '0').toLocaleString()}{cardRecurringOk && frequency === 'monthly' ? ' / month' : ''}
                          </Button>
                        )}
                        <div className="flex items-center justify-center gap-2 mt-4 text-[10px] text-gray-400 font-medium uppercase tracking-widest">
                          <CheckCircle2 className="w-3 h-3 text-green-500" />
                          Secure SSL Encrypted
                        </div>
                      </div>
                    </motion.div>
                  )}

                  {activeMethod === 'bank' && (
                    <motion.div
                      key="bank"
                      initial={{ opacity: 0, x: 20 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0, x: -20 }}
                      className="space-y-6"
                    >
                      <div className="bg-gray-50 p-6 rounded-2xl border border-gray-100 space-y-4">
                        <h4 className="font-extrabold text-gold-ink text-xs uppercase tracking-widest">{cms.bank_naira.heading}</h4>
                        <div className="space-y-3">
                          <div className="flex justify-between items-center text-sm">
                            <span className="text-gray-500">{cms.bank_naira.bank_label}</span>
                            <span className="font-bold text-[#140152]">{cms.bank_naira.bank_value}</span>
                          </div>
                          <div className="flex justify-between items-center text-sm">
                            <span className="text-gray-500">{cms.bank_naira.account_label}</span>
                            <span className="font-bold text-[#140152]">{cms.bank_naira.account_value}</span>
                          </div>
                          {cms.bank_naira.number && (
                            <div className="p-3 bg-white rounded-xl border border-gray-200 flex justify-between items-center">
                              <span className="font-mono font-bold text-lg text-[#140152] tracking-widest">{cms.bank_naira.number}</span>
                              <Button size="icon" variant="ghost" className="h-8 w-8" onClick={() => handleCopy(cms.bank_naira.number)}>
                                {copied ? <CheckCircle2 className="w-4 h-4 text-green-500" /> : <Copy className="w-4 h-4" />}
                              </Button>
                            </div>
                          )}
                        </div>
                      </div>

                      <div className="bg-[#140152] p-6 rounded-2xl border border-white/10 space-y-4 relative overflow-hidden text-white">
                        <div className="absolute top-0 right-0 w-32 h-32 bg-[#f5bb00]/10 rounded-full -translate-y-16 translate-x-16" />
                        <h4 className="font-extrabold text-[#f5bb00] text-xs uppercase tracking-widest relative z-10">{cms.bank_usd.heading}</h4>
                        <div className="space-y-3 relative z-10">
                          {cms.bank_usd.bank_value && (
                            <div className="flex justify-between items-center text-sm">
                              <span className="text-gray-300">{cms.bank_usd.bank_label}</span>
                              <span className="font-bold">{cms.bank_usd.bank_value}</span>
                            </div>
                          )}
                          {cms.bank_usd.account_value && (
                            <div className="flex justify-between items-center text-sm">
                              <span className="text-gray-300">{cms.bank_usd.account_label}</span>
                              <span className="font-bold">{cms.bank_usd.account_value}</span>
                            </div>
                          )}
                          {cms.bank_usd.number && (
                            <div className="p-3 bg-white/10 rounded-xl border border-white/10 flex justify-between items-center">
                              <span className="font-mono font-bold text-lg tracking-widest">{cms.bank_usd.number}</span>
                              <Button size="icon" variant="ghost" className="h-8 w-8 hover:bg-white/10 text-white" onClick={() => handleCopy(cms.bank_usd.number)}>
                                <Copy className="w-4 h-4" />
                              </Button>
                            </div>
                          )}
                          {/* <div className="p-3 bg-white/10 rounded-xl border border-white/10 flex justify-between items-center">
                            <span className="font-mono font-bold text-lg tracking-widest">5040302010</span>
                            <Button size="icon" variant="ghost" className="h-8 w-8 hover:bg-white/10 text-white" onClick={() => handleCopy('5040302010')}>
                              <Copy className="w-4 h-4" />
                            </Button>
                          </div> */}
                        </div>
                      </div>
                    </motion.div>
                  )}

                  {activeMethod === 'intl' && (
                    <motion.div
                      key="intl"
                      initial={{ opacity: 0, x: 20 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0, x: -20 }}
                      className="space-y-6"
                    >
                      <div className="text-center mb-2">
                        <div className="mx-auto w-14 h-14 rounded-2xl bg-[#f5bb00]/10 flex items-center justify-center text-[#f5bb00] mb-3">
                          <Globe className="w-7 h-7" />
                        </div>
                        <p className="text-xs font-extrabold text-[#140152] uppercase tracking-wider">Give from anywhere in the world</p>
                        <p className="text-[11px] text-gray-500 mt-1">Stripe, PayPal, and international cards. {intlCurrency} processed by your bank.</p>
                      </div>

                      {/* Fund selector */}
                      <div className="space-y-2">
                        <label className="text-xs font-extrabold text-[#140152] uppercase tracking-wider ml-1">Select Fund</label>
                        <Select onValueChange={setFund} value={fund}>
                          <SelectTrigger className="w-full h-14 rounded-xl border-gray-200 bg-gray-50/50 hover:bg-gray-100 transition-colors focus:ring-1 focus:ring-[#140152] focus:border-[#140152]">
                            <div className="flex items-center gap-3">
                              <div className="w-8 h-8 rounded-lg bg-[#f5bb00]/10 flex items-center justify-center text-[#f5bb00]">
                                {FUNDS.map(f => f.id === fund && <f.icon key={f.id} className="w-4 h-4" />)}
                              </div>
                              <SelectValue placeholder="Select Fund">{getFundName(fund)}</SelectValue>
                            </div>
                          </SelectTrigger>
                          <SelectContent>
                            {FUNDS.map(f => (
                              <SelectItem key={f.id} value={f.id} className="font-medium">{f.name}</SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>

                      {/* Provider chips — shown when admin has configured >1 international provider */}
                      {intlProviders.length > 1 && (
                        <div className="space-y-2">
                          <label className="text-xs font-extrabold text-[#140152] uppercase tracking-wider ml-1">Payment Method</label>
                          <div className="grid grid-cols-2 gap-2">
                            {intlProviders.map(p => (
                              <button key={p.id} onClick={() => setIntlProviderId(p.id)}
                                className={cn(
                                  "px-3 py-2.5 rounded-xl border text-left text-sm font-bold transition-all",
                                  intlProviderId === p.id
                                    ? "border-[#140152] bg-[#140152] text-white shadow-md"
                                    : "border-gray-200 text-gray-600 bg-white hover:border-[#140152]"
                                )}>
                                {p.name}
                                <span className="block text-[10px] font-semibold opacity-60 uppercase">{p.currency}</span>
                              </button>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* Frequency — one-time vs monthly recurring (Stripe). */}
                      {intlRecurringOk && (
                        <div className="space-y-2">
                          <label className="text-xs font-extrabold text-[#140152] uppercase tracking-wider ml-1">Frequency</label>
                          <div className="grid grid-cols-2 gap-2 bg-[#140152]/5 p-1.5 rounded-xl">
                            {([['once', 'Give once'], ['monthly', 'Monthly']] as const).map(([id, label]) => (
                              <button key={id} onClick={() => setFrequency(id)}
                                className={cn(
                                  "py-2.5 rounded-lg text-sm font-bold transition-all",
                                  frequency === id ? "bg-white text-[#140152] shadow-sm" : "text-gray-500 hover:text-[#140152]"
                                )}>
                                {label}
                              </button>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* Amount presets (currency-aware) */}
                      <div className="space-y-2">
                        <label className="text-xs font-extrabold text-[#140152] uppercase tracking-wider ml-1">Or Choose Amount</label>
                        <div className="grid grid-cols-4 gap-2">
                          {['10', '25', '50', '100'].map((amt) => (
                            <button
                              key={amt}
                              onClick={() => setIntlAmount(amt)}
                              className={cn(
                                "py-2.5 rounded-xl border font-bold text-xs transition-all",
                                intlAmount === amt
                                  ? "border-[#140152] bg-[#140152] text-white shadow-lg shadow-[#140152]/30"
                                  : "border-gray-200 text-gray-500 hover:border-[#140152] bg-white"
                              )}
                            >
                              {intlSymbol}{parseInt(amt).toLocaleString()}
                            </button>
                          ))}
                        </div>
                      </div>

                      {/* Custom amount */}
                      <div className="space-y-2">
                        <div className="relative">
                          <span className="absolute left-4 top-1/2 -translate-y-1/2 text-[#140152] font-black text-lg">{intlSymbol}</span>
                          <input
                            type="number"
                            value={intlAmount}
                            onChange={(e) => setIntlAmount(e.target.value)}
                            placeholder="Custom Amount"
                            className="w-full h-14 pl-12 pr-4 rounded-xl border-gray-200 bg-gray-50/50 hover:bg-gray-100 focus:bg-white transition-all focus:ring-2 focus:ring-[#140152] focus:border-transparent outline-none font-bold text-xl text-[#140152]"
                          />
                        </div>
                      </div>

                      {/* Email */}
                      <div className="space-y-2">
                        <input
                          type="email"
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          aria-label="Your email"
                          placeholder={frequency === 'monthly' && intlRecurringOk ? 'Your email, for each receipt' : 'Email (optional, for receipt)'}
                          className="w-full h-14 px-4 rounded-xl border-gray-200 bg-gray-50/50 hover:bg-gray-100 focus:bg-white transition-all focus:ring-2 focus:ring-[#140152] focus:border-transparent outline-none font-medium text-[#140152]"
                        />
                      </div>

                      {/* Action button */}
                      <div className="pt-2">
                        {paymentPage !== 'ready' ? (
                          <NotReadyYet failed={paymentPage === 'failed'} onTryAgain={tryAgain} />
                        ) : intlProviders.length === 0 ? (
                          <Button disabled className="w-full h-14 text-base shadow-none bg-gray-100 text-gray-400 font-bold rounded-xl">
                            International giving not yet enabled
                          </Button>
                        ) : !isValidIntl ? (
                          <Button disabled className="w-full h-14 text-base shadow-none bg-gray-100 text-gray-400 font-bold rounded-xl">
                            {!isValidIntlAmount ? 'Enter Valid Amount' : 'Enter Email to Give'}
                          </Button>
                        ) : (
                          <Button
                            onClick={handleIntlGive}
                            disabled={submitting}
                            className="w-full h-14 text-base shadow-xl shadow-[#f5bb00]/20 bg-[#f5bb00] text-[#140152] font-bold rounded-xl hover:bg-[#ffc820] hover:scale-[1.02] active:scale-[0.98] transition-all flex items-center justify-center gap-2 disabled:opacity-70"
                          >
                            {submitting ? <Loader2 className="w-5 h-5 animate-spin" /> : null}
                            Give {intlSymbol}{parseFloat(intlAmount || '0').toLocaleString()}{intlRecurringOk && frequency === 'monthly' ? ' / month' : ''}
                          </Button>
                        )}
                        <div className="flex items-center justify-center gap-2 mt-4 text-[10px] text-gray-400 font-medium uppercase tracking-widest">
                          <CheckCircle2 className="w-3 h-3 text-green-500" />
                          Secure SSL Encrypted
                        </div>
                      </div>
                    </motion.div>
                  )}

                  {activeMethod === 'paypal' && (
                    <motion.div
                      key="paypal"
                      initial={{ opacity: 0, x: 20 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0, x: -20 }}
                      className="space-y-6 pt-4 text-center"
                    >
                      <div className="mx-auto w-16 h-16 rounded-2xl bg-[#f5bb00]/10 flex items-center justify-center text-[#f5bb00] mb-4">
                        <Bitcoin className="w-8 h-8" />
                      </div>

                      <h4 className="font-extrabold text-[#140152] text-lg">{cms.paypal.heading}</h4>
                      <p className="text-sm text-gray-600 max-w-xs mx-auto">{cms.paypal.body}</p>
                      <p className="text-[10px] text-gray-400">{cms.paypal.footer}</p>
                    </motion.div>
                  )}
                </AnimatePresence>

                {/* Manage an existing monthly gift. Only Stripe has a page where
                    givers do this themselves, so otherwise the office does it. */}
                <div className="pt-1 text-center">
                  {![...providers, ...intlProviders].some(p => p.slug === 'stripe') ? (
                    <a href={`mailto:${CHURCH_EMAIL}?subject=${encodeURIComponent('My monthly gift')}&body=${encodeURIComponent('Please change or stop my monthly gift.\n\nThe email address I give with: ')}`}
                      className="text-xs font-semibold text-gray-600 hover:text-[#140152] underline underline-offset-2">
                      Change or stop a monthly gift: {CHURCH_EMAIL}
                    </a>
                  ) : (
                  <button
                    onClick={handleManageRecurring}
                    disabled={managing}
                    className="text-[11px] font-semibold text-gray-400 hover:text-[#140152] underline underline-offset-2 transition-colors disabled:opacity-60 inline-flex items-center gap-1.5"
                  >
                    {managing ? <Loader2 className="w-3 h-3 animate-spin" /> : null}
                    Manage or cancel a monthly gift
                  </button>
                  )}
                </div>

              </CardContent>
            </Card>
          </motion.div>

        </div>
      </div>
      </div>
    </div>
  )
}