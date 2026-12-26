import type { YouthProgram } from '@/lib/api'
import type { FirstPhoto, PagePhoto } from '@/lib/pagePhoto'
import { clock, WEEK as CHURCH_WEEK } from '@/lib/services'

/** The words and photos on /men, /women, /children and /youth. */

export type Ministry = 'youth' | 'children' | 'men' | 'women'

/** Saved in Admin, Ministries, Page Photos, under the ministry-content key 'ministry-photos'. */
export type MinistryPhotos = Partial<Record<Ministry, PagePhoto>>

/** The photos the pages start with, from Unsplash (free licence). */
export const MINISTRY_PHOTOS: Record<Ministry, FirstPhoto> = {
    youth: { src: '/ministries/youth.webp', small: '/ministries/youth-small.webp', alt: 'Four young people on red steps, laughing with their laptops' },
    children: { src: '/ministries/children.webp', small: '/ministries/children-small.webp', alt: 'A girl reading the Bible aloud in church' },
    men: { src: '/ministries/men.webp', small: '/ministries/men-small.webp', alt: 'A man reading his Bible beneath a lit cross' },
    women: { src: '/ministries/women.webp', small: '/ministries/women-small.webp', alt: 'Women singing together in church' },
}

// ── Men and women ───────────────────────────────────────────────────

export interface Pillar { title: string; desc: string }
export interface Way { title: string; desc: string; badge: string }

/** What Admin can change on /men and /women. The first words are here, for the
 *  page and its editor alike. */
export interface MinistryWords {
    hero_title: string
    hero_description: string
    hero_primary_cta: string
    programs_heading: string
    programs_subtitle: string
    programs: Way[]
    join_heading: string
    join_description: string
    pillars_heading: string
    pillars: Pillar[]
    verse_text: string
    verse_ref: string
}

export const MEN: MinistryWords = {
    hero_title: 'Be strong. Be courageous.',
    hero_description: 'A brotherhood of men who study the Word, tell each other the truth, and stand together at home, at work and in the city.',
    hero_primary_cta: 'Join the brotherhood',
    programs_heading: 'Take your place on the wall',
    programs_subtitle: 'When Jerusalem’s wall was rebuilt, each family built the part in front of them. Choose yours. You can choose more than one.',
    programs: [
        { title: 'Iron Sharpens Iron', badge: 'Every week', desc: 'Small groups where men talk honestly about marriage, money, work and what God is asking of them.' },
        { title: 'Forged Mentorship', badge: 'One to one', desc: 'Time with an older man of faith, to talk about career, marriage, fatherhood and calling.' },
        { title: 'Men of the Word', badge: 'Saturday mornings', desc: 'Bible study with deep teaching and room for the hard questions.' },
        { title: 'The Arena', badge: 'Every quarter', desc: 'A three-day retreat of Scripture, stories and exercise.' },
        { title: 'Fathered & Fathering', badge: 'For fathers', desc: 'For fathers and men who will be: being present, being patient and what you leave behind.' },
        { title: 'On Mission', badge: 'Outreach', desc: 'We go to boys without fathers, men fighting addiction and men in prison.' },
    ],
    join_heading: 'Take your position',
    join_description: 'Tell us a little about yourself, and the men’s team will write to you.',
    pillars_heading: 'What every man here stands on',
    pillars: [
        { title: 'Word-Forged', desc: 'Scripture shapes us, week after week.' },
        { title: 'Brother-Backed', desc: 'No man walks alone here. No pretending, just brothers who stand with you.' },
        { title: 'Purpose-Built', desc: 'You were made to build something that outlives you. We help you find it.' },
        { title: 'Battle-Ready', desc: 'Husband, father, leader: strength that starts with surrender to Christ.' },
    ],
    verse_text: 'As iron sharpens iron, so one man sharpens another.',
    verse_ref: 'Proverbs 27:17',
}

export const WOMEN: MinistryWords = {
    hero_title: 'She is clothed in strength',
    hero_description: 'A sisterhood of women who study the Word, pray for one another, and carry God’s love into everyday life.',
    hero_primary_cta: 'Join our sisterhood',
    programs_heading: 'Pull up a chair',
    programs_subtitle: 'There is a place for you at this table. Choose your seat, or more than one.',
    programs: [
        { title: 'Sister’s Circle', badge: 'Every two weeks', desc: 'Small groups for prayer, honest talk and the Word.' },
        { title: 'Crown of Beauty', badge: 'Healing', desc: 'Gentle help for women healing from abuse, abandonment or shame.' },
        { title: 'Daughters of Worth', badge: 'Ages 18 to 25', desc: 'Mentoring for young women finding who they are and what God calls them to.' },
        { title: 'Word & Tea', badge: 'Saturday mornings', desc: 'Bible study with deep teaching, warm tea and good company.' },
        { title: 'Hand to Hand', badge: 'Outreach', desc: 'Love and real help for single mothers and women in crisis.' },
        { title: 'The Annual Retreat', badge: 'Once a year', desc: 'Three days away to worship, pray and rest.' },
    ],
    join_heading: 'Come and join us',
    join_description: 'Tell us a little about yourself, and the women’s team will write to you.',
    pillars_heading: 'What holds us together',
    pillars: [
        { title: 'Word-Anchored', desc: 'Scripture is at the centre of how we think, decide and live.' },
        { title: 'Heart-Healing', desc: 'Every wound is welcome here, and every story matters to Christ.' },
        { title: 'Hands-Outstretched', desc: 'We go to single mothers, widows and women in crisis.' },
        { title: 'Beautifully Bold', desc: 'Womanhood as God made it: tender, strong and ready to change the world.' },
    ],
    verse_text: 'She is clothed with strength and dignity, and she laughs without fear of the future.',
    verse_ref: 'Proverbs 31:25',
}

const words = (v: unknown) => typeof v === 'string' ? v.trim() : ''

/** The first words, with every text and every list of titled rows that Admin saved. */
function withSaved<T extends object>(first: T, saved: Record<string, unknown>): T {
    const page = { ...first }
    for (const key of Object.keys(first) as (keyof T & string)[]) {
        const now = saved[key]
        if (Array.isArray(first[key])) {
            const rows = (Array.isArray(now) ? now : []).filter(r => words(r?.title))
            if (rows.length) Object.assign(page, { [key]: rows.map(r => ({ title: words(r.title), desc: words(r.desc), badge: words(r.badge) })) })
        } else if (words(now)) Object.assign(page, { [key]: words(now) })
    }
    return page
}

export const ministryWords = (first: MinistryWords, saved: Record<string, unknown>): MinistryWords => withSaved(first, saved)

// ── Children ────────────────────────────────────────────────────────

/** A class for children up to and including an age. Each class starts where the
 *  one before it ends, so every age has exactly one. */
export interface ChildClass { name: string; to: number; text: string }

export interface SafetyFact { text: string; show: boolean }

/** What Admin can change on /children (Ministries, Children's Page). */
export interface ChildrenWords {
    hero_title: string
    hero_description: string
    hero_primary_cta: string
    classes_heading: string
    classes_subtitle: string
    classes_text: string
    classes: ChildClass[]
    join_heading: string
    join_description: string
    pickup: boolean
    pickup_heading: string
    pickup_steps: Pillar[]
    safety_heading: string
    safety: SafetyFact[]
    programs_heading: string
    programs: Way[]
}

export const OLDEST = 17

export const CHILDREN: ChildrenWords = {
    hero_title: 'Little lights. Big faith.',
    hero_description: 'A safe and happy place where children from birth to 12 learn who Jesus is, sing, play and pray.',
    hero_primary_cta: 'Enrol your child',
    classes_heading: 'How old is your child?',
    classes_subtitle: 'Tap their age to see their class.',
    classes_text: 'Four classes, from birth to 12, every Sunday at 9:00 AM.',
    classes: [
        { name: 'Nursery', to: 2, text: 'A safe and gentle place for your little one while you worship.' },
        { name: 'Toddlers', to: 5, text: 'Bible stories, songs and play, so they meet Jesus early.' },
        { name: 'Primary', to: 9, text: 'Lessons they take part in, memory verses and first steps of faith.' },
        { name: 'Juniors', to: 12, text: 'Deeper Bible study, and learning to lead and to help others grow.' },
    ],
    join_heading: 'Enrol your child',
    join_description: 'Tell us about your child, and the children’s team will write to you.',
    // What the church's check-in desk (Admin, Children Check-In) really does.
    pickup: true,
    pickup_heading: 'Dropping off and picking up',
    pickup_steps: [
        { title: 'You sign your child in', desc: 'Tell us your phone number, and about any allergy or medical need.' },
        { title: 'You get a code', desc: 'A new code every time, for that child only.' },
        { title: 'You show the code', desc: 'We hand your child back only to the person with the code.' },
    ],
    safety_heading: 'How we keep children safe',
    // Parents rely on these. They stay off until the church says that they are true.
    safety: [
        { text: 'Every volunteer has had a background check', show: false },
        { text: 'Two adults are with the children at all times', show: false },
        { text: 'Cameras in the children’s rooms', show: false },
        { text: 'We practise what to do in an emergency', show: false },
        { text: 'More than 30 trained volunteers', show: false },
        { text: 'More than 200 children enrolled', show: false },
    ],
    programs_heading: 'What your child can join',
    programs: [
        { title: 'Sunday School', badge: 'Sundays, 9:00 AM', desc: 'Bible lessons made for their age.' },
        { title: 'Kids Worship', badge: 'Sundays', desc: 'Praise with songs and dancing.' },
        { title: 'Bible Quiz League', badge: 'Every month', desc: 'Learning Scripture by heart, with friendly competition.' },
        { title: 'Vacation Bible School', badge: 'Once a year', desc: 'Games, crafts and Bible lessons in the long holiday.' },
        { title: 'Kids Prayer Hour', badge: 'Fridays', desc: 'Learning to pray, and to pray for others.' },
        { title: 'Arts & Drama Ministry', badge: 'Every two weeks', desc: 'Telling God’s story with art, drama and storytelling.' },
    ],
}

/** The classes that can be shown: named, and each older than the one before. */
export function goodClasses(rows: unknown): ChildClass[] {
    const good: ChildClass[] = []
    for (const r of Array.isArray(rows) ? rows : []) {
        const to = Math.min(OLDEST, Math.floor(Number(r?.to)))
        if (words(r?.name) && to >= 0 && to > (good.at(-1)?.to ?? -1)) good.push({ name: words(r.name), to, text: words(r.text) })
    }
    return good
}

/** The first words, with whatever Admin saved on top. */
export function childrenWords(saved: Record<string, unknown>): ChildrenWords {
    const rows = (key: string) => (Array.isArray(saved[key]) ? saved[key] : null) as Record<string, unknown>[] | null
    const classes = goodClasses(saved.classes)
    return {
        ...withSaved(CHILDREN, saved),
        classes: classes.length ? classes : CHILDREN.classes,
        pickup: saved.pickup !== false,
        safety: rows('safety')?.map(r => ({ text: words(r?.text), show: r?.show === true })).filter(r => r.text) ?? CHILDREN.safety,
    }
}

// ── Youth ───────────────────────────────────────────────────────────

export const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']

export interface Meet { time: string; name: string; href: string; note: string; at: number }

/** "7 PM" and "6:30pm" both as "7:00 PM" and "6:30 PM", with the minute of the day for sorting. */
function tidyTime(time = '') {
    const m = time.trim().match(/^(\d{1,2})(?:[:.](\d\d))?\s*([ap])\.?m\.?$/i)
    if (!m) return { time: time.trim(), at: 24 * 60 }
    const [, hour, minute = '00', half] = m
    return { time: `${+hour}:${minute} ${half.toUpperCase()}M`, at: (+hour % 12 + (/p/i.test(half) ? 12 : 0)) * 60 + +minute }
}

const daysIn = (text = '') => DAYS.filter(day => text.toLowerCase().includes(day.toLowerCase()))

/** The week as Admin has it in each program's schedule, with Sunday worship. */
export function youthWeek(programs: YouthProgram[]): { day: string; meets: Meet[] }[] {
    const sunday = CHURCH_WEEK.find(m => m.day === 0)
    return DAYS.map(day => {
        const meets = programs.flatMap(p => (p.schedule ?? []).filter(s => daysIn(s.day).includes(day)).map(s => ({
            ...tidyTime(s.time), name: p.title, href: `/youth/${p.slug}`,
            // "First Saturday" is not every Saturday.
            note: daysIn(s.day).length === 1 && !/^(every |on )?\w+days?$/i.test(s.day.trim()) ? s.day.trim() : '',
        })))
        if (day === 'Sunday' && sunday) {
            const { time, half } = clock(sunday.hour)
            meets.push({ time: `${time} ${half}`, at: sunday.hour * 60, name: sunday.name, href: sunday.href, note: '' })
        }
        return { day, meets: meets.sort((a, b) => a.at - b.at) }
    })
}

/** When a program meets, in a few words. */
export function youthWhen(p: YouthProgram) {
    const set = (p.schedule ?? []).filter(s => daysIn(s.day).length)
    return set.length ? set.map(s => `${s.day.trim()}, ${tidyTime(s.time).time}`).join(' and ') : p.badge ?? ''
}

export const youthAges = (p: YouthProgram) => (p.who_its_for ?? []).find(w => /^ages?\b/i.test(w)) ?? ''

export const YOUTH_VALUES: Pillar[] = [
    { title: 'Faith on Fire', desc: 'A real faith of your own, not one you borrowed.' },
    { title: 'Purpose-Driven', desc: 'We help you find what God made you for, and go after it.' },
    { title: 'Empowered', desc: 'Skills, knowledge and the Holy Spirit, so you can make a difference.' },
    { title: 'Global Vision', desc: 'A heart for your street, your city and the nations.' },
]
