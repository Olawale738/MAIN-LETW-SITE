'use client'

import React, { useId, useState } from 'react'
import { cmsApi } from '@/lib/api'
import { SUNDAY_PHOTOS, type SundayWindow } from '@/lib/sundayBlocks'
import css from './WindowPhoto.module.css'

/** One church window with a photo in it. `place` is 0, 1 or 2 from the left;
 *  the middle window is taller. */
export default function WindowPhoto({ photo, place }: { photo: SundayWindow; place: number }) {
    const id = useId()
    const [broken, setBroken] = useState('')
    const height = place === 1 ? 590 : 520
    const arch = `M0 ${height}V236A260 260 0 0 1 150 0A260 260 0 0 1 300 236V${height}Z`

    const first = SUNDAY_PHOTOS[place]
    const own = photo.photo && photo.photo !== broken ? photo.photo : ''
    const src = !own ? first.src : /^(https?:|\/)/.test(own) ? own : cmsApi.getImageUrl(own)
    const { photo_x = 50, photo_y = 50, photo_zoom = 1 } = photo
    const at = `${photo_x}% ${photo_y}%`

    return (
        <div className={css.window} style={{ aspectRatio: `316 / ${height + 18}` }}>
            <div
                className={css.pane}
                style={{ clipPath: `url(#${id})`, top: `${1000 / (height + 18)}%`, height: `${(height * 100) / (height + 18)}%` }}
            >
                <img
                    key={src}
                    src={src}
                    alt={own ? photo.photo_alt ?? '' : first.alt}
                    loading="lazy"
                    decoding="async"
                    onError={() => own && setBroken(own)}
                    className={css.photo}
                    style={own ? { objectPosition: at, transformOrigin: at, transform: `scale(${photo_zoom})` } : undefined}
                />
            </div>
            <svg viewBox={`-8 -10 316 ${height + 18}`} className={css.frame} aria-hidden="true">
                <defs>
                    <clipPath id={id} clipPathUnits="objectBoundingBox">
                        <path d={arch} transform={`scale(${1 / 300} ${1 / height})`} />
                    </clipPath>
                </defs>
                <path d={arch} fill="none" stroke="#07011f" strokeWidth="9" />
                <path d={arch} fill="none" stroke="#f5bb00" strokeWidth="2.4" transform={`translate(-5 -6) scale(${310 / 300} ${(height + 11) / height})`} />
            </svg>
        </div>
    )
}
