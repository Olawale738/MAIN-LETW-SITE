import type { Block } from '@/lib/api'
import { ABOUT_BLOCKS } from '@/lib/aboutPage'

export interface StatementData {
    /** First sentence, set very large (in bold when there is a photo). */
    lead?: string
    /** The rest of the paragraph. */
    text?: string
    /** Optional. Without one, light moves behind the words instead. */
    image?: string
    image_alt?: string
}

/** The homepage "We are more than a church" section. */
export const WELCOME_STATEMENT: StatementData = {
    lead: 'We are more than a church.',
    text: 'We are a movement built on unshakeable faith, genuine love and sacrificial service, here to awaken destinies, restore the broken and release people into the fullness of God\u2019s purpose.',
}

// The text this section was first published with, as saved in the database.
const FIRST_WELCOME_TEXT =
    "We are a movement - built on unshakeable faith, genuine love, and sacrificial service. Light Encounter Tabernacle exists to awaken destinies, restore the broken, and release people into the fullness of God's purpose through the living, life-changing power of His Word. " +
    "Every message preached, every hand extended, every life touched is a declaration that God's light is real and His Kingdom is advancing - one transformed life at a time."

const plain = (html: unknown) => String(html ?? '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim()

/** All the words in a section's data, in an order that does not change. */
function wordsIn(value: unknown): string {
    if (typeof value === 'string') return plain(value)
    if (!value || typeof value !== 'object') return ''
    return Object.keys(value).sort().map(key => wordsIn((value as Record<string, unknown>)[key])).join(' ')
}

/** A short number that stands for those words. */
function printOf(value: unknown): string {
    let n = 5381
    for (const letter of wordsIn(value)) n = (Math.imul(n, 33) ^ letter.codePointAt(0)!) >>> 0
    return n.toString(36)
}

/** The sections of the About page as it was until December 2026, as saved in the database. */
const FIRST_ABOUT = ['hvt0a4', '9862eu', '192azzb', 'b2nmmx', '146sor9', 'a44f5', '93w1iu', '1ywsrbt', 'tnl3kw', '1cclpyv']

/**
 * The saved homepage holds that section as one block of HTML. Show it as the
 * designed "statement" section instead, but only while the wording is still the
 * original: once an admin has rewritten it, their version is left alone. The
 * page editor runs this too, so what admins edit is what visitors see.
 *
 * The first About page is replaced as a whole in the same way.
 */
export function upgradeBlocks(blocks: Block[]): Block[] {
    if (blocks.length && blocks.every(b => FIRST_ABOUT.includes(printOf(b.data)))) return ABOUT_BLOCKS
    return blocks.map(b =>
        b.type === 'content' && plain(b.data?.content) === FIRST_WELCOME_TEXT
            ? { ...b, type: 'statement' as const, data: WELCOME_STATEMENT }
            : b)
}
