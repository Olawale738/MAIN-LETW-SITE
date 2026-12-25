import type { Block } from '@/lib/api'
import type { FirstPhoto, PagePhoto } from '@/lib/pagePhoto'

/** The sections of the About page. The church edits them in Admin, Pages, About. */
export interface TownData {
    title_1?: string
    title_2?: string
    text?: string
    button_text?: string
    button_link?: string
    story_text?: string
    /** The town lights up a little more with each one, and the sun rises on the last. */
    chapters?: { title: string; text: string; when?: string }[]
}
export interface FounderData extends PagePhoto { quote?: string; name?: string; role?: string; bio?: string }
export interface WhyData { title?: string; rows?: { word: string; text: string }[]; closing?: string }
/** What defines the church. Saved pages call it a window with panes, which is how it was first drawn. */
export interface ValuesData { title?: string; panes?: { title: string; text: string }[] }
export interface BeliefsData { title?: string; text?: string; points?: { title: string; text: string; verse?: string }[] }
export interface TogetherData extends PagePhoto { verse?: string; reference?: string }
export interface ComeData { title?: string; text?: string; button_text?: string; button_link?: string; button2_text?: string; button2_link?: string }

export interface AboutSections {
    'about-town': TownData
    'about-founder': FounderData
    'about-why': WhyData
    'about-window': ValuesData
    'about-beliefs': BeliefsData
    'about-together': TogetherData
    'about-come': ComeData
}
export type AboutType = keyof AboutSections

export const FOUNDER_PHOTO: FirstPhoto = { src: '/about/founder.webp', small: '/about/founder-small.webp', alt: 'Apostle Olawale N. Sanni' }
/** From Unsplash (free licence), by Ufoma Ojo. */
export const TOGETHER_PHOTO: FirstPhoto = {
    src: '/about/together.webp', small: '/about/together-small.webp', alt: 'People in church lifting their hands in worship',
}

/** The words the page starts with. */
export const ABOUT: AboutSections = {
    'about-town': {
        title_1: 'More than a building.',
        title_2: 'A family.',
        text: 'Light Encounter Tabernacle is a Bible-believing church in Abuja, with family in other cities and nations.',
        button_text: 'Plan a visit',
        button_link: '/contact?visit=1#form',
        story_text: 'Read our story',
        chapters: [
            { title: 'A vision was born', text: 'It began with one burning conviction: the light of God is meant to be carried into the darkest places. Out of prayer, a movement began.' },
            { title: 'The family begins', text: 'A small group of hungry hearts answered the call. They were hungry for God, for purpose and to make a difference.' },
            { title: 'Anchored, unmovable', text: 'We chose then, and we choose every day, to stand on the uncompromised Word of God. We preach the gospel boldly and raise disciples.' },
            { title: 'Light goes beyond walls', text: 'What began in one city now reaches people in other cities and nations, through teaching, outreach and people who carry the light.' },
            { title: 'And the story continues', text: 'Every day a heart is touched, a destiny awakens and a new chapter is written. We are a people of light, sent into every darkness.' },
        ],
    },
    'about-founder': {
        quote: 'My burden has never been to gather a crowd. My burden is to raise sons and daughters of light, people whose lives carry heaven into every place they walk.',
        name: 'Apostle Olawale N. Sanni',
        role: 'Founder and President',
        bio: 'Apostle Olawale leads Light Encounter Tabernacle with a heart aflame for the gospel and a tireless passion for real discipleship that changes lives.',
    },
    'about-why': {
        title: 'We exist to',
        rows: [
            { word: 'Awaken', text: 'the destiny God has placed in you' },
            { word: 'Restore', text: 'what was broken' },
            { word: 'Release', text: 'every soul into the fullness of God\u2019s purpose' },
        ],
        closing: 'We do it through the living, life-changing power of His Word.',
    },
    'about-window': {
        title: 'What defines us',
        panes: [
            { title: 'Christ-centered', text: 'Jesus is the center of everything we are and everything we do.' },
            { title: 'Word-anchored', text: 'We stand firmly on the uncompromised, life-giving Word of God.' },
            { title: 'Spirit-empowered', text: 'We depend on the Holy Spirit to lead, teach and empower us daily.' },
            { title: 'Family-hearted', text: 'Every person is known, valued and loved, never just a number.' },
            { title: 'Kingdom-minded', text: 'We carry the gospel into homes, streets, schools and nations.' },
            { title: 'Excellence-driven', text: 'We give God our very best in worship, serving and stewardship.' },
        ],
    },
    'about-beliefs': {
        title: 'What we believe',
        points: [
            { title: 'The Word of God', text: 'The Bible is the inspired, infallible and authoritative Word of God, our guide for faith and living.', verse: '2 Timothy 3:16-17' },
            { title: 'Jesus Christ', text: 'Salvation is a gift of grace through faith in Jesus Christ alone: fully God, fully man, crucified and risen.', verse: '1 Corinthians 15:3-4' },
            { title: 'The Holy Spirit', text: 'The Holy Spirit empowers every believer for holy living, gifts and bold witness.', verse: 'Acts 1:8' },
            { title: 'The Trinity', text: 'One God, eternally existing in three persons: Father, Son and Holy Spirit.', verse: 'Matthew 28:19' },
            { title: 'The Church', text: 'The body of Christ on earth, a family sent to make disciples of all nations.', verse: 'Ephesians 4:11-16' },
            { title: 'The return of Christ', text: 'Jesus will return personally and visibly to gather His own and reign forever.', verse: '1 Thessalonians 4:16-17' },
        ],
    },
    'about-together': {
        verse: 'By this everyone will know that you are my disciples, if you love one another.',
        reference: 'John 13:35',
    },
    'about-come': {
        title: 'Come and see for yourself.',
        text: 'Sunday service starts at 9:00\u00a0AM in Abuja. Come as you are, ask us anything, and let us get to know you.',
        button_text: 'Tell us you\u2019re coming',
        button_link: '/contact?visit=1#form',
        button2_text: 'See what Sunday is like',
        button2_link: '/services/sunday-service',
    },
}

export const ABOUT_TYPES = Object.keys(ABOUT) as AboutType[]
export const ABOUT_BLOCKS: Block[] = ABOUT_TYPES.map(type => ({ id: type, type, data: ABOUT[type] }))

/** The full Statement of Faith, once the church has switched it on in Admin,
 *  takes the place of the short beliefs. */
export function withFaith(blocks: Block[], faith: Record<string, unknown>): Block[] {
    const { title, subtitle, articles } = faith as { title?: string; subtitle?: string; articles?: { title: string; body: string; verse?: string }[] }
    if (faith.is_public !== true || !articles?.length) return blocks
    const data: BeliefsData = {
        title: title || 'Statement of Faith',
        text: subtitle,
        points: articles.map(article => ({ title: article.title, text: article.body, verse: article.verse })),
    }
    return blocks.some(b => b.type === 'about-beliefs')
        ? blocks.map(b => (b.type === 'about-beliefs' ? { ...b, data } : b))
        : [...blocks, { id: 'about-beliefs', type: 'about-beliefs', data }]
}
