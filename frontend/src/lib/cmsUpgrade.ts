import type { Block } from '@/lib/api'

export interface StatementData {
    /** First sentence, set in bold. */
    lead?: string
    /** The rest of the same paragraph. */
    text?: string
    image?: string
    image_alt?: string
}

export const WELCOME_PHOTO = '/who-we-are-1500.webp'

/** The homepage "We are more than a church" section. */
export const WELCOME_STATEMENT: StatementData = {
    lead: 'We are more than a church.',
    text: 'We are a movement built on unshakeable faith, genuine love and sacrificial service, here to awaken destinies, restore the broken and release people into the fullness of God\u2019s purpose.',
    image: WELCOME_PHOTO,
    image_alt: 'A woman worshipping with her eyes closed and her hand on her heart, among the congregation',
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
