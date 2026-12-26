import React from 'react'
import type { Metadata } from 'next'
import Link from 'next/link'
import PageCmsOverlay from '@/components/cms/PageCmsOverlay'
import FindClass from '@/components/ministry/FindClass'
import MinistryHeader from '@/components/ministry/MinistryHeader'
import OneCard from '@/components/ministry/OneCard'
import css from '@/components/ministry/ministry.module.css'
import { childrenWords } from '@/lib/ministryPages'
import { savedContent, savedMinistryPhotos } from '@/lib/savedContent'

export const revalidate = 300

export const metadata: Metadata = {
    title: 'Children’s Ministry | Light Encounter Tabernacle',
    description: 'Sunday school, worship, Bible quiz and drama for children from birth to 12 at Light Encounter Tabernacle. Find your child’s class and enrol them.',
}

/** The children's page. A growth chart finds the class and starts the form.
 *  Its words, classes and safety facts are in Admin, Ministries, Children's Page. */
export default async function ChildrenPage() {
    const [saved, photos] = await Promise.all([savedContent('children'), savedMinistryPhotos()])
    const words = childrenWords(saved)
    const facts = words.safety.filter(f => f.show).map(f => f.text)

    return (
        <div className={css.page}>
            <PageCmsOverlay slug="children" position="top" />
            <MinistryHeader
                ministry="children"
                title={words.hero_title}
                text={words.hero_description}
                button={words.hero_primary_cta}
                to="#register"
                members="/children/dashboard"
                membersText="My child is already enrolled"
                photos={photos}
            />
            {/* Only these: whatever a client part is given can be read in the page's source, even facts Admin has not ticked. */}
            <FindClass
                classes={words.classes}
                programs={words.programs.map(p => p.title)}
                heading={words.classes_heading}
                hint={words.classes_subtitle}
                before={words.classes_text}
                joinHeading={words.join_heading}
                joinLead={words.join_description}
            />
            {words.pickup ? <OneCard steps heading={words.pickup_heading} points={words.pickup_steps} facts={facts} factsHeading={words.safety_heading} />
                : facts.length > 0 && <OneCard heading={words.safety_heading} points={[]} facts={facts} />}
            <section id="programs" className={css.wrap}>
                <div className={css.head}><h2>{words.programs_heading}</h2></div>
                <ul className={css.programs}>
                    {words.programs.map(p => (
                        <li key={p.title}><div><h3>{p.title}</h3><p>{p.desc}</p>{p.badge && <p className={css.when}><span>{p.badge}</span></p>}</div></li>
                    ))}
                </ul>
                <p className={css.serve}>Do you love children? <Link href="/volunteer">Come and serve with us</Link>.</p>
            </section>
            <PageCmsOverlay slug="children" position="bottom" />
        </div>
    )
}
