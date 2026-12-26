import React from 'react'
import type { Metadata } from 'next'
import PageCmsOverlay from '@/components/cms/PageCmsOverlay'
import ChooseWays from '@/components/ministry/ChooseWays'
import { CustomSectionsAt } from '@/components/ministry/MinistryCustomSection'
import MinistryHeader from '@/components/ministry/MinistryHeader'
import OneCard from '@/components/ministry/OneCard'
import css from '@/components/ministry/ministry.module.css'
import { ministryWords, WOMEN } from '@/lib/ministryPages'
import { savedContent, savedMinistryPhotos } from '@/lib/savedContent'

export const revalidate = 300

export const metadata: Metadata = {
    title: 'Women’s Ministry | Light Encounter Tabernacle',
    description: 'Sister circles, mentoring, Bible study, healing and retreats for women at Light Encounter Tabernacle. Pull up a chair and ask to join.',
}

/** The women's page. The programs are seats at one table, around the verse. */
export default async function WomenPage() {
    const [saved, photos] = await Promise.all([savedContent('women'), savedMinistryPhotos()])
    const words = ministryWords(WOMEN, saved)

    return (
        <div className={css.page}>
            <PageCmsOverlay slug="women" position="top" />
            <MinistryHeader ministry="women" title={words.hero_title} text={words.hero_description} button={words.hero_primary_cta} members="/women/dashboard" photos={photos} />
            <CustomSectionsAt sections={saved.custom_sections} spot="after_hero" />
            <ChooseWays
                shape="table"
                words={words}
                service="Women's Ministry"
                page="/women/dashboard"
                questions={[
                    { label: 'Phone number', kind: 'tel' },
                    { label: 'Season of life', options: ['Single', 'Engaged', 'Newlywed', 'Married', 'Mother', 'Single Mom', 'Widow', 'Empty Nester'] },
                    { label: 'What draws you here', kind: 'area' },
                ]}
            />
            <CustomSectionsAt sections={saved.custom_sections} spot="after_join" />
            <OneCard heading={words.pillars_heading} points={words.pillars} />
            <CustomSectionsAt sections={saved.custom_sections} spot="before_footer" />
            <PageCmsOverlay slug="women" position="bottom" />
        </div>
    )
}
