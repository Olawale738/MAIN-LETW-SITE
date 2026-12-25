import React from 'react'
import PageRenderer from '@/components/cms/PageRenderer'
import { ABOUT_BLOCKS, withFaith } from '@/lib/aboutPage'
import { upgradeBlocks } from '@/lib/cmsUpgrade'
import { savedContent, savedPage } from '@/lib/savedContent'

export const revalidate = 300

export default async function AboutPage() {
    const [saved, faith] = await Promise.all([savedPage('about'), savedContent('statement-of-faith')])
    return <PageRenderer blocks={withFaith(saved.length ? upgradeBlocks(saved) : ABOUT_BLOCKS, faith)} />
}
