import React from 'react'
import ChurchWindow from '@/components/shared/ChurchWindow'
import OwnPhoto from '@/components/shared/OwnPhoto'
import { SUNDAY_PHOTOS, type SundayWindow } from '@/lib/sundayBlocks'

/** A photo on the Sunday page. `place` is 0, 1 or 2 from the left; the middle
 *  window is taller. */
export default function WindowPhoto({ photo, place }: { photo: SundayWindow; place: number }) {
    return (
        <ChurchWindow height={place === 1 ? 590 : 520}>
            <OwnPhoto photo={photo} first={SUNDAY_PHOTOS[place]} width={640} />
        </ChurchWindow>
    )
}
