/**
 * Every public page on letw.org and how the church edits it in Admin, All Pages.
 *
 * The words on ANY page can be changed on the page itself ("Change words", see
 * lib/siteWords.ts). Beyond that:
 *   - 'cms-blocks'    → the whole page is made of sections, edited at /admin/pages/{slug}
 *   - 'dedicated'     → has its own screen in Admin (editorHref)
 *   - 'overlay-only'  → sections can be added above and below it, through
 *                       /admin/pages/{slug}-top and {slug}-bottom
 *   - 'words'         → nothing beyond its words
 */

export type EditorKind = 'cms-blocks' | 'dedicated' | 'overlay-only' | 'words'

export interface PublicPage {
    slug: string                // CMS slug
    title: string               // Human-readable label
    path: string                // Public URL (with leading /)
    category: 'Home' | 'About' | 'Ministries' | 'Engage' | 'Resources' | 'Account' | 'Other'
    editorKind: EditorKind
    editorHref?: string         // the page's own screen in Admin
    notes?: string              // shown in the admin index as a hint
}

export const PUBLIC_PAGES: PublicPage[] = [
    // Home & primary
    { slug: 'home',          title: 'Home',                path: '/',                  category: 'Home',       editorKind: 'cms-blocks' },
    { slug: 'about',         title: 'About',               path: '/about',             category: 'About',      editorKind: 'cms-blocks' },
    { slug: 'impact',        title: 'Our Impact',          path: '/impact',            category: 'About',      editorKind: 'cms-blocks' },
    { slug: 'sunday-service', title: 'Sunday Service',     path: '/services/sunday-service', category: 'Ministries', editorKind: 'cms-blocks' },
    { slug: 'evangelism',    title: 'Evangelism',          path: '/evangelism',        category: 'Ministries', editorKind: 'cms-blocks' },

    // Pages with dedicated editors
    { slug: 'testimony',     title: 'Testimony',           path: '/testimony',         category: 'Engage',     editorKind: 'dedicated', editorHref: '/admin/testimony-page', notes: 'Edit every section + manage approved testimonies.' },
    { slug: 'giving',        title: 'Giving (legacy)',     path: '/giving',            category: 'Engage',     editorKind: 'dedicated', editorHref: '/admin/giving-content', notes: 'Edit copy on the Giving page.' },
    { slug: 'leadership',    title: 'Leadership',          path: '/leadership',        category: 'About',      editorKind: 'dedicated', editorHref: '/admin/leadership-content', notes: 'Edit leadership profiles.' },
    { slug: 'statement-of-faith-section', title: 'Statement of Faith (on /about)', path: '/about#beliefs', category: 'About', editorKind: 'dedicated', editorHref: '/admin/statement-of-faith', notes: 'Articles & public visibility toggle.' },
    { slug: 'prayer',        title: 'Prayer',              path: '/prayer',            category: 'Engage',     editorKind: 'dedicated', editorHref: '/admin/prayer', notes: 'Prayer times, requests and the prayer wall.' },
    { slug: 'live',          title: 'Global Live',         path: '/live',              category: 'Engage',     editorKind: 'dedicated', editorHref: '/admin/online-campus', notes: 'Schedule services, social links, go live.' },
    { slug: 'sermons',       title: 'Sermons',             path: '/sermons',           category: 'Resources',  editorKind: 'dedicated', editorHref: '/admin/sermons', notes: 'Add/edit sermons + library.' },
    { slug: 'events',        title: 'Events',              path: '/events',            category: 'Resources',  editorKind: 'dedicated', editorHref: '/admin/events', notes: 'Add/edit events.' },
    { slug: 'blog',          title: "Pastor's Blog",       path: '/blog',              category: 'Resources',  editorKind: 'dedicated', editorHref: '/admin/blog', notes: 'Manage blog posts.' },
    { slug: 'outcomes',      title: 'Kingdom Outcomes',    path: '/outcomes',          category: 'Engage',     editorKind: 'dedicated', editorHref: '/admin/decisions', notes: 'Record salvations, baptisms, healings.' },
    { slug: 'missions',      title: 'Missions',            path: '/missions',          category: 'Ministries', editorKind: 'dedicated', editorHref: '/admin/missionaries', notes: 'Manage missionaries.' },
    { slug: 'apps',          title: 'Church Apps',         path: '/apps',              category: 'Resources',  editorKind: 'overlay-only' },

    // Sections can be added above and below these
    { slug: 'contact',       title: 'Contact',             path: '/contact',           category: 'Engage',     editorKind: 'overlay-only' },
    { slug: 'give',          title: 'Give',                path: '/give',              category: 'Engage',     editorKind: 'overlay-only' },
    { slug: 'join',          title: 'Become a Member',     path: '/join',              category: 'Engage',     editorKind: 'overlay-only' },
    { slug: 'prayer-request', title: 'Prayer Request',     path: '/prayer-request',    category: 'Engage',     editorKind: 'overlay-only' },
    { slug: 'onboarding',    title: 'Welcome Flow',        path: '/onboarding',        category: 'Engage',     editorKind: 'overlay-only' },
    { slug: 'men',           title: "Men's Ministry",      path: '/men',               category: 'Ministries', editorKind: 'dedicated', editorHref: '/admin/men/edit' },
    { slug: 'children',      title: "Children's Ministry", path: '/children',          category: 'Ministries', editorKind: 'dedicated', editorHref: '/admin/ministries/children', notes: 'Words, classes, pick-up code and safety facts.' },
    { slug: 'discipleship',  title: 'Discipleship',        path: '/discipleship',      category: 'Ministries', editorKind: 'overlay-only' },
    { slug: 'pathway',       title: 'Pathway',             path: '/pathway',           category: 'Ministries', editorKind: 'overlay-only' },
    { slug: 'lent',          title: 'Lent',                path: '/lent',              category: 'Ministries', editorKind: 'overlay-only' },
    { slug: 'charity',       title: 'Charity',             path: '/charity',           category: 'Ministries', editorKind: 'overlay-only' },
    { slug: 'life-events',   title: 'Life Events (Wedding · Baptism · Dedication)', path: '/life-events', category: 'Engage', editorKind: 'overlay-only' },
    { slug: 'education',     title: 'Education',           path: '/education',         category: 'Resources',  editorKind: 'overlay-only' },
    { slug: 'theology-school', title: 'Theology School',   path: '/education/theology-school', category: 'Resources', editorKind: 'dedicated', editorHref: '/admin/theology-school/edit' },
    { slug: 'bible-study',   title: 'Bible Study',         path: '/bible-study',       category: 'Resources',  editorKind: 'overlay-only' },
    { slug: 'bible-reading', title: 'Bible Reading Plans', path: '/bible-reading',     category: 'Resources',  editorKind: 'overlay-only' },
    { slug: 'career-guidance', title: 'Career Guidance',   path: '/career-guidance',   category: 'Resources',  editorKind: 'overlay-only' },
    { slug: 'skill-development', title: 'Skill Development', path: '/skill-development', category: 'Resources', editorKind: 'overlay-only' },
    { slug: 'download',      title: 'Downloads',           path: '/download',          category: 'Resources',  editorKind: 'dedicated', editorHref: '/admin/downloads', notes: 'Upload PDFs / docs / audio / video / paste external links.' },
    { slug: 'family',        title: 'Family',              path: '/family',            category: 'Ministries', editorKind: 'overlay-only' },
    { slug: 'groups',        title: 'Small Groups',        path: '/groups',            category: 'Ministries', editorKind: 'overlay-only' },
    { slug: 'grow',          title: 'Grow',                path: '/grow',              category: 'Resources',  editorKind: 'overlay-only' },
    { slug: 'tour',          title: 'Church Tour',         path: '/tour',              category: 'About',      editorKind: 'overlay-only' },
    { slug: 'voice',         title: 'Voice',               path: '/voice',             category: 'Resources',  editorKind: 'overlay-only' },

    // More pages with their own screen
    { slug: 'women',         title: "Women's Ministry",    path: '/women',             category: 'Ministries', editorKind: 'dedicated', editorHref: '/admin/women/edit' },
    { slug: 'volunteer',     title: 'Volunteer',           path: '/volunteer',         category: 'Engage',     editorKind: 'dedicated', editorHref: '/admin/volunteer-page' },
    { slug: 'alter-sound',   title: 'Alter Sound',         path: '/services/alter-sound', category: 'Ministries', editorKind: 'dedicated', editorHref: '/admin/alter-sound/settings', notes: 'Change the photos here.' },
    { slug: 'fasting',       title: 'Fasting',             path: '/fasting',           category: 'Engage',     editorKind: 'dedicated', editorHref: '/admin/fasting', notes: 'Add fasts and prayer prompts.' },
    { slug: 'marriage-prep', title: 'Marriage Preparation', path: '/marriage-prep',    category: 'Engage',     editorKind: 'dedicated', editorHref: '/admin/marriage-prep', notes: 'Lessons and couples.' },
    { slug: 'sanctuary',     title: 'Halls & Rooms',       path: '/sanctuary',         category: 'Engage',     editorKind: 'dedicated', editorHref: '/admin/sanctuary', notes: 'Rooms and bookings.' },
    { slug: 'terms',         title: 'Terms of Service',    path: '/terms',             category: 'Account',    editorKind: 'dedicated', editorHref: '/admin/legal' },

    // Only words to change
    { slug: 'services',      title: 'Services',            path: '/services',          category: 'Ministries', editorKind: 'words' },
    { slug: 'counselling',   title: 'Counselling',         path: '/services/counselling', category: 'Ministries', editorKind: 'words' },
    { slug: 'youth',         title: 'Youth Ministry',      path: '/youth',             category: 'Ministries', editorKind: 'words', notes: 'The week and the programs come from Youth Programs. Change the photo in Page Photos.' },
    { slug: 'charity-give',  title: 'Charity: Give or Help', path: '/charity/contribute', category: 'Ministries', editorKind: 'words' },
    { slug: 'primary-school', title: 'Primary School',     path: '/education/primary-school', category: 'Resources', editorKind: 'words' },
    { slug: 'secondary-school', title: 'Secondary School', path: '/education/secondary-school', category: 'Resources', editorKind: 'words' },
    { slug: 'sunday-school', title: 'Sunday School',       path: '/education/sunday-school', category: 'Resources', editorKind: 'words' },
    { slug: 'university',    title: 'University',          path: '/education/university', category: 'Resources', editorKind: 'words' },
    { slug: 'reading-plans', title: 'Bible Reading Service', path: '/services/bible-reading', category: 'Resources', editorKind: 'words' },
    { slug: 'privacy',       title: 'Privacy Policy',      path: '/privacy',           category: 'Account',    editorKind: 'dedicated', editorHref: '/admin/legal', notes: 'Edit at Legal Pages.' },
    { slug: 'intercessor',   title: 'Intercessor Portal',  path: '/intercessor',       category: 'Account',    editorKind: 'overlay-only' },
]

/** The page itself, with its words ready to be changed. */
export function changeWordsHref(p: PublicPage): string {
    const [path, hash] = p.path.split('#')
    return `${path}?change=words${hash ? `#${hash}` : ''}`
}
