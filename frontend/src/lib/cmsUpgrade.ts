import type { Block } from '@/lib/api'

export type StatementIcon = 'sunrise' | 'heart' | 'send'
export interface StatementPoint { icon?: StatementIcon; title: string; text?: string }
export interface StatementData {
    eyebrow?: string
    title?: string
    title_highlight?: string
    lead?: string
    points?: StatementPoint[]
    closing?: string
    closing_highlight?: string
}

/** The homepage "We Are More Than A Church" section. */
export const WELCOME_STATEMENT: StatementData = {
    eyebrow: 'Who we are',
    title: 'We Are More Than',
    title_highlight: 'A Church',
    lead: 'We are a movement of people held together by unshakeable faith, genuine love and sacrificial service.',
    points: [
        { icon: 'sunrise', title: 'Awaken destinies', text: 'God has a purpose for your life. We help you find it and step into it.' },
        { icon: 'heart', title: 'Restore the broken', text: 'No one is too far gone. Here, wounded hearts find healing and hope.' },
        { icon: 'send', title: 'Release into purpose', text: 'Through the living Word, you are equipped to serve, to lead and to live fully for Him.' },
    ],
    closing: "God's light is real, and His Kingdom is advancing.",
    closing_highlight: 'One transformed life at a time.',
}

// The text this section was first published with, as saved in the database.
const FIRST_WELCOME_TEXT =
    "We are a movement - built on unshakeable faith, genuine love, and sacrificial service. Light Encounter Tabernacle exists to awaken destinies, restore the broken, and release people into the fullness of God's purpose through the living, life-changing power of His Word. " +
    "Every message preached, every hand extended, every life touched is a declaration that God's light is real and His Kingdom is advancing - one transformed life at a time."

const plain = (html: unknown) => String(html ?? '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim()

/**
 * The saved homepage holds that section as one block of HTML. Show it as the
 * designed "statement" section instead, but only while the wording is still the
 * original: once an admin has rewritten it, their version is left alone. The
 * page editor runs this too, so what admins edit is what visitors see.
 */
export function upgradeBlocks(blocks: Block[]): Block[] {
    return blocks.map(b =>
        b.type === 'content' && plain(b.data?.content) === FIRST_WELCOME_TEXT
            ? { ...b, type: 'statement' as const, data: WELCOME_STATEMENT }
            : b)
}
