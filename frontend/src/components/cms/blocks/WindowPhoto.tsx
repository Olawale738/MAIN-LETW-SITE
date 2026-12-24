'use client'

import React, { useState } from 'react'
import ChurchWindow from '@/components/shared/ChurchWindow'
import { cmsApi } from '@/lib/api'
import { SUNDAY_PHOTOS, type SundayWindow } from '@/lib/sundayBlocks'

/** A photo on the Sunday page. `place` is 0, 1 or 2 from the left; the middle
 *  window is taller. */
export default function WindowPhoto({ photo, place }: { photo: SundayWindow; place: number }) {
    const [broken, setBroken] = useState('')

    const first = SUNDAY_PHOTOS[place]
    const own = photo.photo && photo.photo !== broken ? photo.photo : ''
    const src = !own ? first.src : /^(https?:|\/)/.test(own) ? own : cmsApi.getImageUrl(own)
    const { photo_x = 50, photo_y = 50, photo_zoom = 1 } = photo
    const at = `${photo_x}% ${photo_y}%`

    return (
        <ChurchWindow height={place === 1 ? 590 : 520}>
            <img
                key={src}
                src={src}
                alt={own ? photo.photo_alt ?? '' : first.alt}
                loading="lazy"
                decoding="async"
                onError={() => own && setBroken(own)}
                style={own ? { objectPosition: at, transformOrigin: at, transform: `scale(${photo_zoom})` } : undefined}
            />
        </ChurchWindow>
    )
}
