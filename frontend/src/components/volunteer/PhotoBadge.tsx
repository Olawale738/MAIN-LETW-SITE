import React from 'react'
import OwnPhoto from '@/components/shared/OwnPhoto'
import { VOLUNTEER_BADGE_PHOTOS, type VolunteerBadge } from '@/lib/volunteerPage'
import css from './volunteer.module.css'

/** The front of a team member's badge. `place` is 0 or 1 from the left. */
export default function PhotoBadge({ badge, place, eager }: { badge: VolunteerBadge; place: number; eager?: boolean }) {
    return (
        <div className={css.badge}>
            <i className={css.slot} />
            <div className={css.face}><OwnPhoto photo={badge} first={VOLUNTEER_BADGE_PHOTOS[place]} width={640} eager={eager} /></div>
            <b>{badge.title}</b>
        </div>
    )
}
