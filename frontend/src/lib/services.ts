/** Everything on the Services page: the week, and the ways to take part. */

export interface Meeting {
    /** 0 is Sunday. */
    day: number
    /** The hour it starts, on a 24-hour clock. */
    hour: number
    name: string
    href: string
}

export const WEEK: Meeting[] = [
    { day: 0, hour: 9, name: 'Sunday Worship', href: '/services/sunday-service' },
    { day: 2, hour: 18, name: 'Bible Study', href: '/bible-study' },
    { day: 3, hour: 19, name: 'Midweek Service', href: '/sermons' },
    { day: 5, hour: 20, name: 'Prayer Meeting', href: '/prayer' },
]

export const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']

export const clock = (hour: number) => ({ time: `${hour % 12 || 12}:00`, half: hour < 12 ? 'AM' : 'PM' })

const weekly = (name: string) => {
    const m = WEEK.find(w => w.name === name)!
    const { time, half } = clock(m.hour)
    return { name, href: m.href, when: `${DAYS[m.day]}s, ${time} ${half}` }
}

export interface Way { name: string; text: string; href: string; when?: string }
export interface Group { id: string; name: string; text: string; ways: Way[] }

/** Each group has a photo in public/services, named after its id. From Unsplash
 *  (free licence) by kenny_kalix, Raquel Baires, Amari Shutters, Ayodele
 *  Adeniyi, Iwaria Inc. and Steven Jones. */
export const GROUPS: Group[] = [
    {
        id: 'worship', name: 'Worship', text: 'Come and sing, listen and pray with the whole church family.',
        ways: [
            { ...weekly('Sunday Worship'), text: 'Praise, prayer and the Word.' },
            { ...weekly('Midweek Service'), text: 'Be refreshed midweek.' },
            { name: 'Special services', text: 'Conventions, thanksgiving and seasons of prayer.', href: '/events' },
            { name: 'Alter Sound', text: 'Our worship ministry, where song and prophetic sound meet.', href: '/services/alter-sound' },
        ],
    },
    {
        id: 'grow', name: 'Grow', text: 'Learn the Bible and put it to work in everyday life.',
        ways: [
            { ...weekly('Bible Study'), text: 'Open the Bible, ask and go deeper.' },
            { name: 'Discipleship Training', text: 'A clear path from new believer to leader.', href: '/discipleship' },
            { name: 'Free resources', text: 'Sermons, devotionals, study guides and music to keep.', href: '/download' },
        ],
    },
    {
        id: 'care', name: 'Care', text: 'You do not have to carry it alone.',
        ways: [
            { ...weekly('Prayer Meeting'), text: 'Bring your need and stand in faith.' },
            { name: 'Counselling', text: 'Private sessions for you, your marriage or your family.', href: '/services/counselling' },
            { name: 'Testimonies', text: 'Read what God has done, and tell your own story.', href: '/testimony' },
        ],
    },
    {
        id: 'family', name: 'Family', text: 'For your children, and for the big days of your life.',
        ways: [
            { name: 'Children’s Ministry', text: 'Sunday school, kids worship and Bible quiz, from birth to 12.', href: '/children' },
            { name: 'Weddings, baptism and dedication', text: 'Ask for your day and we will plan it with you.', href: '/life-events' },
        ],
    },
    {
        id: 'youth', name: 'Youth', text: 'Skills, guidance and people who believe in you.',
        ways: [
            { name: 'Leadership Training', text: 'Learn to lead at school, at work and in church.', when: 'Every month', href: '/leadership' },
            { name: 'Career Guidance', text: 'A mentor to help you choose well and get there.', href: '/career-guidance' },
            { name: 'Skill Development', text: 'Workshops that teach you something you can use.', href: '/skill-development' },
        ],
    },
    {
        id: 'reach', name: 'Reach out', text: 'Take the love of God to the streets around us.',
        ways: [
            { name: 'Evangelism', text: 'Share the good news on the street and one to one.', href: '/evangelism' },
            { name: 'Charity', text: 'Food, clothing and support for people in need.', href: '/charity' },
            { name: 'Community Clean-Up', text: 'Help us clean our parks and streets.', when: 'Third Saturday', href: '/events' },
        ],
    },
]

export const TEAMS = ['Worship team', 'Ushering', 'Children', 'Media', 'Hospitality', 'Security', 'Evangelism', 'Prayer']

const HOUR = 3_600_000
const DAY = 24 * HOUR
/** A meeting counts as happening for this long after it starts. */
const LENGTH = 2 * HOUR

/** The date of each meeting that is coming up, and which one is next. The church
 *  keeps Nigerian time, one hour ahead of UTC all year round. */
export function comingUp(now: number): { label: string; next: boolean }[] {
    const here = now + HOUR
    const today = Math.floor(here / DAY)
    const starts = WEEK.map(({ day, hour }) => {
        const start = (today + ((day - new Date(today * DAY).getUTCDay() + 7) % 7)) * DAY + hour * HOUR
        return here >= start + LENGTH ? start + 7 * DAY : start
    })
    const next = starts.indexOf(Math.min(...starts))

    return starts.map((start, i) => {
        const date = new Date(start).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', timeZone: 'UTC' })
        if (i !== next) return { label: date, next: false }
        if (here >= start) return { label: 'Happening now', next: true }
        const days = Math.floor(start / DAY) - today
        return { label: `Next, ${['today', 'tomorrow'][days] ?? date}`, next: true }
    })
}
