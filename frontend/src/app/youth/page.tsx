import React from 'react'
import type { Metadata } from 'next'
import PageCmsOverlay from '@/components/cms/PageCmsOverlay'
import { JoinSection } from '@/components/join/JoinForm'
import MinistryHeader from '@/components/ministry/MinistryHeader'
import OneCard from '@/components/ministry/OneCard'
import YouthPrograms from '@/components/ministry/YouthPrograms'
import css from '@/components/ministry/ministry.module.css'
import { YOUTH_VALUES } from '@/lib/ministryPages'
import { savedMinistryPhotos, savedYouthPrograms } from '@/lib/savedContent'

export const revalidate = 300

export const metadata: Metadata = {
    title: 'Youth Ministry | Light Encounter Tabernacle',
    description: 'What the youth of Light Encounter Tabernacle do each week: mentoring, missions, sport, drama, money skills and outreach for ages 13 to 35.',
}

/** The youth page. The week and the programs come from Admin, Youth Programs. */
export default async function YouthPage() {
    const [programs, photos] = await Promise.all([savedYouthPrograms(), savedMinistryPhotos()])

    return (
        <div className={css.page}>
            <PageCmsOverlay slug="youth" position="top" />
            <MinistryHeader
                ministry="youth"
                title="Rise. Shine. Lead."
                text="For ages 13 to 35. Grow your faith, learn real skills and find people who believe in you. It is free to join."
                button="Join the youth ministry"
                members="/youth/dashboard"
                photos={photos}
            />
            <YouthPrograms programs={programs} />
            <JoinSection
                service="Youth Ministry"
                to="Youth Ministry"
                page="/youth/dashboard"
                heading="Join the youth ministry"
                lead="Tell us who you are, and the youth leader will welcome you in."
                questions={[
                    { label: 'Phone number', kind: 'tel' },
                    { label: 'Age group', required: true, options: ['13–15', '16–19', '20–24', '25–35'] },
                    { label: 'What interests you', kind: 'area' },
                ]}
            />
            <OneCard heading="What we stand for" points={YOUTH_VALUES} />
            <PageCmsOverlay slug="youth" position="bottom" />
        </div>
    )
}
