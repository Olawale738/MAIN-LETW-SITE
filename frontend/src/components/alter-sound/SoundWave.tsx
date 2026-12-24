'use client'

import React from 'react'
import { useOwnPhoto } from '@/components/shared/OwnPhoto'
import type { PagePhoto } from '@/lib/pagePhoto'
import css from './alterSound.module.css'

// How tall each bar is, out of 100, from the edge of the screen inwards. The
// photo shows through the first fifteen; the rest are gold dots.
const PHOTO = [76, 66, 88, 82, 92, 80, 68, 86, 71, 60, 79, 72, 38, 17, 10]
const DOTS = 26

/** The choir, seen through a sound that grows louder across the screen. */
export default function SoundWave({ photo }: { photo?: PagePhoto }) {
    const { own, small = own, img } = useOwnPhoto(photo, 1920)
    const look = own && {
        '--own': `url(${JSON.stringify(own)})`,
        '--own-small': `url(${JSON.stringify(small)})`,
        '--at': `${photo?.photo_x ?? 50}% ${photo?.photo_y ?? 50}%`,
        '--zoom': photo?.photo_zoom ?? 1,
    }

    return (
        <div
            className={own ? `${css.wave} ${css.own}` : css.wave} style={(look || undefined) as React.CSSProperties | undefined}
            role="img" aria-label={own ? photo?.photo_alt || 'The choir' : 'Singers standing at their microphones'}
        >
            {own ? (
                <picture hidden>
                    <source media="(max-width: 1000px)" srcSet={small} />
                    <img key={own} {...img} src={own} alt="" fetchPriority="high" />
                </picture>
            ) : (
                <>
                    <link rel="preload" as="image" href="/alter-sound/team.webp" media="(min-width: 1001px)" fetchPriority="high" />
                    <link rel="preload" as="image" href="/alter-sound/team-small.webp" media="(max-width: 1000px)" fetchPriority="high" />
                </>
            )}
            {[...PHOTO, ...Array<number>(DOTS).fill(0)].map((height, i) => (
                <i key={i} className={i < PHOTO.length ? css.photo : css.dot} style={{ '--i': i, '--h': height } as React.CSSProperties} />
            ))}
        </div>
    )
}
