import type { PagePhoto } from '@/lib/pagePhoto'

/** Without the church's own photo it shows the one in SUNDAY_PHOTOS. */
export interface SundayWindow extends PagePhoto {
    title: string
    text: string
    link_text?: string
    link?: string
}

/** The photos the windows start with, from Unsplash (free licence) by aduratomi,
 *  gift_habeshaw and kabjhai. Already cut to the shape of each window. */
export const SUNDAY_PHOTOS = [
    { src: '/windows/worship.webp', alt: 'A family singing with hands lifted, a little boy on his father’s shoulders' },
    { src: '/windows/word.webp', alt: 'A man reading an open Bible beside a lit cross' },
    { src: '/windows/children.webp', alt: 'A girl reading the Bible in church' },
]

export interface SundayWindowsData {
    /** A new line here is a new line on the page. */
    title?: string
    text?: string
    /** Always three, from left to right. */
    windows?: SundayWindow[]
}

export const SUNDAY_WINDOWS: SundayWindowsData = {
    title: 'Come as\nyou are',
    text: 'Every Sunday at 9:00 AM. This is what a morning with us is like.',
    windows: [
        { title: 'Worship', text: 'Spirit-filled praise from the very first song. Sing out, lift your hands, or simply stand and take it in.' },
        { title: 'The Word', text: 'Teaching straight from the Bible, for the week that is right in front of you.' },
        { title: 'Children', text: 'While you worship, your children have their own classes, from babies up to age 12.', link_text: 'See the age groups', link: '/children' },
    ],
}

export interface SermonNotesData {
    title?: string
    text?: string
}

export const SERMON_NOTES: SermonNotesData = {
    title: 'Write down what God says to you',
    text: 'Take notes while the message is preached. They stay on your own phone, and only you can see them.',
}
