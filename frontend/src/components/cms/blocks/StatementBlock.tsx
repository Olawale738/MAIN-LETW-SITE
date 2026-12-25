import React from 'react'
import { cmsApi } from '@/lib/api'
import type { StatementData } from '@/lib/cmsUpgrade'
import css from './StatementBlock.module.css'

function resolveImg(src?: string): string | null {
    if (!src) return null
    return src.startsWith('http') || src.startsWith('/') ? src : cmsApi.getImageUrl(src)
}

/**
 * Who the church is, in one paragraph. Without a photo it is one slim card, the
 * first sentence beside the rest. With one, the paragraph sits beside the photo
 * (below it on a phone) and the first sentence reads as part of it.
 */
export default function StatementBlock({ data }: { data: StatementData }) {
    const { lead, text, image, image_alt = '' } = data
    const src = resolveImg(image)
    if (!lead && !text) return null
    if (!src) return (
        <section className={css.section}>
            <div className="container mx-auto px-4">
                <div className={css.card}>
                    {lead && <h2>{lead}</h2>}
                    {text && <p>{text}</p>}
                </div>
            </div>
        </section>
    )

    return (
        <section className="bg-white text-[#140152] lg:grid lg:min-h-[42.5rem] lg:grid-cols-2">
            <div className="relative aspect-square overflow-hidden bg-[#140152] sm:aspect-[3/2] lg:aspect-auto">
                <img
                    src={src}
                    alt={image_alt}
                    loading="lazy"
                    decoding="async"
                    className="absolute inset-0 h-full w-full object-cover object-[42%_30%]"
                />
            </div>
            <div className="flex items-center px-5 pb-16 pt-10 sm:px-10 sm:py-16 lg:px-[6vw] lg:py-20">
                <div
                    className="max-w-[13.5em] text-pretty text-[clamp(1.25rem,6.8vw,1.875rem)] font-medium leading-[1.24] tracking-[-0.028em] sm:max-w-[20em] sm:text-[2.125rem] lg:max-w-[13.5em] lg:text-[clamp(1.75rem,2.95vw,2.875rem)] lg:leading-[1.22]"
                    style={{ fontFamily: 'var(--font-heading)' }}
                >
                    {lead && <h2 className="inline font-black">{lead}</h2>}{' '}
                    {text && <p className="inline" style={{ fontFamily: 'inherit' }}>{text}</p>}
                </div>
            </div>
        </section>
    )
}
