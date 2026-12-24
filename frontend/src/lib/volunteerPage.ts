import type { FirstPhoto, PagePhoto } from '@/lib/pagePhoto'

/** Everything on /volunteer that the church can change in Admin, Volunteer Page.
 *  It is saved under the ministry-content key 'volunteer-page'. */
export interface VolunteerConfig {
    hero: { title_line_1: string; title_line_2: string; subtitle: string; cta_label: string; badges: VolunteerBadge[] }
    why: { heading: string; points: { title: string; desc: string }[]; photo: PagePhoto }
    departments: { heading: string; items: VolunteerTeam[] }
    form: {
        heading: string; sub: string; availability_heading: string; availability_options: string[]
        submit_label: string; success_heading: string; success_body: string
    }
    banner: { quote: string; ref: string; ask_label: string }
}

export interface VolunteerBadge extends PagePhoto { title: string }
export interface VolunteerTeam { icon: string; title: string; desc: string }

/** The photos the page starts with, from Unsplash (free licence). */
export const VOLUNTEER_BADGE_PHOTOS: FirstPhoto[] = [
    { src: '/volunteer/welcome.webp', alt: 'A man in a teal shirt smiling' },
    { src: '/volunteer/children.webp', alt: 'A woman in yellow smiling in her classroom' },
]
export const VOLUNTEER_WHY_PHOTO: FirstPhoto = {
    src: '/volunteer/why.webp', small: '/volunteer/why-small.webp', alt: 'Women laughing and singing together in church',
}

export const VOLUNTEER_PAGE: VolunteerConfig = {
    hero: {
        title_line_1: 'Your time.',
        title_line_2: "God's work.",
        subtitle: 'Church happens because people give a few hours. Find your team and help with what you do well.',
        cta_label: 'Choose your team',
        badges: [{ title: 'Ushering & Welcome' }, { title: "Children's Ministry" }],
    },
    why: {
        heading: 'Why serve at LETW?',
        points: [
            { title: 'You help people meet God', desc: 'Someone finds a seat, hears a song or gets a meal because you were there.' },
            { title: 'You make real friends', desc: 'You serve beside the same people, and they become family.' },
            { title: 'You find your gift', desc: 'You try things, you learn, and you see what God has put in you.' },
            { title: 'You give something back', desc: 'You thank God with your time as well as your words.' },
        ],
        photo: {},
    },
    departments: {
        heading: 'Where would you like to serve?',
        items: [
            { icon: 'Music', title: 'Worship Team', desc: 'Sing, play an instrument or run the sound.' },
            { icon: 'Baby', title: "Children's Ministry", desc: 'Teach the children and look after them.' },
            { icon: 'Users', title: 'Ushering & Welcome', desc: 'Greet people at the door and help them find a seat.' },
            { icon: 'BookOpen', title: 'Bible Study Facilitator', desc: 'Lead a small group as they read the Bible.' },
            { icon: 'Camera', title: 'Media & Creative', desc: 'Take photos, film, design and post online.' },
            { icon: 'Coffee', title: 'Hospitality Team', desc: 'Prepare food and make people feel at home.' },
            { icon: 'Mic2', title: 'Youth Ministry', desc: 'Walk with teenagers and young adults.' },
            { icon: 'Shield', title: 'Security & Safety', desc: 'Keep everyone safe during our services.' },
            { icon: 'Heart', title: 'Counselling Support', desc: 'Help the counselling team with bookings and prayer.' },
            { icon: 'Sparkles', title: 'Not sure yet', desc: 'Tell us about yourself and we will help you choose.' },
        ],
    },
    form: {
        heading: 'Pick your team',
        sub: 'Choose where you want to help and tell us when you are free. We will write back to you.',
        availability_heading: 'When are you free?',
        availability_options: ['Sundays only', 'Weekdays', 'Weekends', 'Any day', 'Flexible / as needed'],
        submit_label: 'Send my application',
        success_heading: 'We have your application',
        success_body: 'Thank you for giving your time. We will write to you at the email address you gave us.',
    },
    banner: {
        quote: 'Each of you should use whatever gift you have received to serve others.',
        ref: '1 Peter 4:10',
        ask_label: 'Ask a question first',
    },
}

/** What was saved, with the first words wherever something is missing. */
export function volunteerPage(saved: Record<string, unknown>): VolunteerConfig {
    const s = saved as { [K in keyof VolunteerConfig]?: Partial<VolunteerConfig[K]> }
    const d = VOLUNTEER_PAGE
    const list = <T>(mine: T[] | undefined, first: T[]) => (mine?.length ? mine : first)
    return {
        hero: { ...d.hero, ...s.hero, badges: d.hero.badges.map((badge, i) => ({ ...badge, ...s.hero?.badges?.[i] })) },
        why: { ...d.why, ...s.why, points: list(s.why?.points, d.why.points) },
        departments: { ...d.departments, ...s.departments, items: list(s.departments?.items, d.departments.items) },
        form: { ...d.form, ...s.form, availability_options: list(s.form?.availability_options, d.form.availability_options) },
        banner: { ...d.banner, ...s.banner },
    }
}
