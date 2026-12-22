import React from 'react'
import { HeartHandshake, Send, Sunrise } from 'lucide-react'
import type { StatementData, StatementIcon } from '@/lib/cmsUpgrade'

const ICONS: Record<StatementIcon, React.ElementType> = { sunrise: Sunrise, heart: HeartHandshake, send: Send }

/**
 * A short statement of who the church is: the claim on one side, what it means
 * on the other. On a phone the two stack, and every line shares one margin.
 */
export default function StatementBlock({ data }: { data: StatementData }) {
    const { eyebrow, title, title_highlight, lead, points = [], closing, closing_highlight } = data
    if (!title && !lead && points.length === 0) return null

    return (
        <section
            className="relative overflow-hidden bg-white py-16 md:py-24"
            style={{ backgroundImage: 'radial-gradient(46rem 30rem at 12% 0%, rgba(245,187,0,0.13), transparent 70%)' }}
        >
            <div className="mx-auto grid max-w-6xl gap-10 px-5 sm:px-8 lg:grid-cols-12 lg:gap-16">
                <div className="lg:col-span-5">
                    {eyebrow && <p className="mb-4 text-sm font-bold text-gold-ink">{eyebrow}</p>}
                    {(title || title_highlight) && (
                        <h2 className="text-[clamp(1.75rem,9.8vw,3.75rem)] font-black leading-[1.05] tracking-tight text-[#140152] lg:text-[3.75rem]">
                            {title && <span className="block text-balance">{title}</span>}
                            {title_highlight && <span className="block text-[#a87600]">{title_highlight}</span>}
                        </h2>
                    )}
                    {lead && <p className="mt-6 max-w-[36ch] text-pretty text-lg leading-relaxed text-[#140152]/80 md:text-xl md:leading-relaxed">{lead}</p>}
                </div>

                <div className="lg:col-span-7">
                    {points.length > 0 && (
                        <ul className="border-t border-[#140152]/15">
                            {points.map((p, i) => {
                                const Icon = ICONS[p.icon ?? 'sunrise'] ?? Sunrise
                                return (
                                    <li key={i} className="flex gap-4 border-b border-[#140152]/15 py-6 sm:gap-6 md:py-7">
                                        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[#140152]" aria-hidden="true">
                                            <Icon className="h-5 w-5 text-[#f5bb00]" />
                                        </span>
                                        <div className="min-w-0">
                                            <h3 className="text-xl font-black leading-snug text-[#140152] md:text-2xl">{p.title}</h3>
                                            {p.text && <p className="mt-1.5 max-w-[52ch] text-pretty text-base leading-relaxed text-gray-600 md:text-lg md:leading-relaxed">{p.text}</p>}
                                        </div>
                                    </li>
                                )
                            })}
                        </ul>
                    )}
                    {(closing || closing_highlight) && (
                        <p className="mt-7 text-lg font-bold leading-snug text-[#140152] md:text-xl">
                            {closing} {closing_highlight && <span className="block text-gold-ink">{closing_highlight}</span>}
                        </p>
                    )}
                </div>
            </div>
        </section>
    )
}
