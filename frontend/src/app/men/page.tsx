import React from 'react'
import type { Metadata } from 'next'
import PageCmsOverlay from '@/components/cms/PageCmsOverlay'
import ChooseWays from '@/components/ministry/ChooseWays'
import { CustomSectionsAt } from '@/components/ministry/MinistryCustomSection'
import MinistryHeader from '@/components/ministry/MinistryHeader'
import OneCard from '@/components/ministry/OneCard'
import css from '@/components/ministry/ministry.module.css'
import { MEN, ministryWords } from '@/lib/ministryPages'
import { savedContent, savedMinistryPhotos } from '@/lib/savedContent'

export const revalidate = 300

export const metadata: Metadata = {
    title: 'Men’s Ministry | Light Encounter Tabernacle',
    description: 'Small groups, mentoring, Bible study, retreats and outreach for men at Light Encounter Tabernacle. Choose your place and ask to join.',
}

/** The men's page. The programs are a wall, and each man chooses his stones. */
export default async function MenPage() {
    const [saved, photos] = await Promise.all([savedContent('men'), savedMinistryPhotos()])
    const words = ministryWords(MEN, saved)

    return (
        <div className={css.page}>
            <PageCmsOverlay slug="men" position="top" />
            <MinistryHeader ministry="men" title={words.hero_title} text={words.hero_description} button={words.hero_primary_cta} members="/men/dashboard" photos={photos} />
            <CustomSectionsAt sections={saved.custom_sections} spot="after_hero" />
            <ChooseWays
                shape="wall"
                words={words}
                service="Men's Ministry"
                page="/men/dashboard"
                questions={[
                    { label: 'Phone number', kind: 'tel' },
                    { label: 'Stage of life', options: ['Single', 'Engaged', 'Newlywed', 'Married', 'Father', 'Career Builder', 'Empty Nester'] },
                    { label: 'Why now', kind: 'area' },
                ]}
            />
            <CustomSectionsAt sections={saved.custom_sections} spot="after_join" />
            <OneCard heading={words.pillars_heading} points={words.pillars} verse={{ text: words.verse_text, ref: words.verse_ref }} />
            <CustomSectionsAt sections={saved.custom_sections} spot="before_footer" />
            <PageCmsOverlay slug="men" position="bottom" />
        </div>
    )
}
