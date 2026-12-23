import React from 'react'
import { cmsApi } from '@/lib/api'
import { WELCOME_PHOTO, type StatementData } from '@/lib/cmsUpgrade'

function resolveImg(src?: string): string | null {
    if (!src) return null
    return src.startsWith('http') || src.startsWith('/') ? src : cmsApi.getImageUrl(src)
}

/**
 * Who the church is, in one paragraph beside an edge-to-edge photo. The first
 * sentence is the section's heading but reads as part of the paragraph. On a
 * phone the photo sits on top. Type is sized so that the first sentence, as
 * written by default, fits on one line at every width.
 */
export default function StatementBlock({ data }: { data: StatementData }) {
    const { lead, text, image, image_alt = '' } = data
    const src = resolveImg(image)
    if (!lead && !text) return null

    return (
        <section className={`bg-white text-[#140152] ${src ? 'lg:grid lg:min-h-[42.5rem] lg:grid-cols-2' : ''}`}>
            {src && (
                <div className="relative aspect-square overflow-hidden bg-[#140152] sm:aspect-[3/2] lg:aspect-auto">
                    <img
                        src={src}
                        srcSet={src === WELCOME_PHOTO ? '/who-we-are-800.webp 800w, /who-we-are-1500.webp 1500w' : undefined}
                        sizes="(min-width: 1024px) 50vw, 100vw"
                        alt={image_alt}
                        loading="lazy"
                        decoding="async"
                        className="absolute inset-0 h-full w-full object-cover object-[42%_30%]"
                    />
                </div>
            )}
            <div className={`flex items-center px-5 pb-16 pt-10 sm:px-10 sm:py-16 lg:px-[6vw] lg:py-20 ${src ? '' : 'justify-center'}`}>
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
