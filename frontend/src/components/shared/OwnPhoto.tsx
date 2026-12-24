'use client'

import React, { useEffect, useRef, useState } from 'react'
import { cmsApi } from '@/lib/api'
import type { FirstPhoto, PagePhoto } from '@/lib/pagePhoto'

/** The website's own copy of a photo, made smaller and kept close to visitors.
 *  The church server that holds the original sleeps when nobody needs it. */
const copy = (url: string, width: number) => `/_next/image?url=${encodeURIComponent(url)}&w=${width}&q=75`

/** The address of the church's own photo, or '' if there is none or it cannot
 *  be opened; `small` is for phones. Put `img` on the picture that loads it.
 *  `width` is 640 or 1920: the widest the photo is ever shown. */
export function useOwnPhoto(photo: PagePhoto | undefined, width: 640 | 1920) {
    const [failed, setFailed] = useState<string[]>([])
    const ref = useRef<HTMLImageElement>(null)
    const url = photo?.photo ? cmsApi.getImageUrl(photo.photo) : ''
    const own = (url && [copy(url, width), url].find(address => !failed.includes(address))) || ''
    const small = own && own !== url ? copy(url, Math.min(width, 828)) : undefined

    // It may have failed before the page was ready to notice.
    useEffect(() => {
        const el = ref.current
        if (own && el?.complete && !el.naturalWidth) el.dispatchEvent(new Event('error'))
    }, [own])

    return { own, small, img: { ref, onError: () => setFailed(prev => own ? [...prev, own] : prev) } }
}

/** The church's own photo, or the one the page started with. */
export default function OwnPhoto({ photo, first, width = 1920, eager = false, className }: { photo?: PagePhoto; first: FirstPhoto; width?: 640 | 1920; eager?: boolean; className?: string }) {
    const { own, small = own ? undefined : first.small, img } = useOwnPhoto(photo, width)
    const at = `${photo?.photo_x ?? 50}% ${photo?.photo_y ?? 50}%`

    return (
        <picture className={className}>
            {small && <source media="(max-width: 760px)" srcSet={small} />}
            <img
                key={own}
                {...img}
                src={own || first.src}
                alt={own ? photo?.photo_alt ?? '' : first.alt}
                loading={eager ? 'eager' : 'lazy'}
                fetchPriority={eager ? 'high' : 'auto'}
                decoding="async"
                style={own ? { objectPosition: at, transformOrigin: at, transform: `scale(${photo?.photo_zoom ?? 1})` } : undefined}
            />
        </picture>
    )
}
