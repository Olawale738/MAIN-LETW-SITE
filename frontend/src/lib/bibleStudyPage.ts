import type {
    BibleStudyGroup, BibleStudyPageSettings, BibleStudyQuizQuestion, BibleStudyTool, BibleStudyTopicResource, BibleStudyWeeklyTopic,
} from '@/lib/api'
import { bookAt } from '@/lib/bookLinks'

/** One week's study, as the Bible study page shows it. */
export interface Study {
    title: string
    /** "Week 1: Foundation" */
    where: string
    reference: string
    focus: string
    questions: string[]
    quiz: BibleStudyQuizQuestion[]
    links: BibleStudyTopicResource[]
    /** The words of the passage, or null when they could not be fetched. */
    passage: Verse[] | null
}

export interface Verse { chapter: number; verse: number; text: string }

/** What a visitor may see of a group. */
export type Group = Pick<BibleStudyGroup, 'id' | 'name' | 'leader' | 'time' | 'level' | 'size' | 'is_open' | 'description'>

const QUESTIONS = ['What stands out most in this passage?', 'How does this change your view of God?', 'What one step will you take this week?']

/** The studies until Admin writes their own, and the quizzes for them. */
export const FIRST_STUDIES: (Pick<BibleStudyWeeklyTopic, 'title' | 'verse' | 'category'> & { quiz: BibleStudyQuizQuestion[] })[] = [
    {
        title: 'The Nature of God', verse: 'Exodus 34:6-7', category: 'Foundation',
        quiz: [
            { q: 'Which attribute of God is described in Exodus 34:6-7?', options: ['Omnipotence', 'Compassion and grace', 'Omniscience', 'Sovereignty'], answer: 1 },
            { q: 'God is described as "slow to anger" — what does this imply?', options: ['God never punishes sin', 'God is patient and merciful', 'God forgets sins quickly', 'God is indifferent to sin'], answer: 1 },
            { q: 'The holiness of God means He is:', options: ['Distant and unreachable', 'Set apart and morally perfect', 'Only loving, never judging', 'A concept for philosophers'], answer: 1 },
            { q: 'Which best describes the Trinity?', options: ['Three separate gods', 'One God in three persons', 'God playing three roles', 'A metaphor for creation'], answer: 1 },
            { q: 'Knowing God\'s nature should lead us to:', options: ['Fear and hide from Him', 'Worship, trust, and imitate Him', 'Question His existence', 'Remain passive'], answer: 1 },
        ],
    },
    {
        title: 'The Person of Jesus', verse: 'Colossians 1:15-20', category: 'Christology',
        quiz: [
            { q: 'Colossians 1:15 calls Jesus the "image of the invisible God" — this means:', options: ['Jesus is a vision or apparition', 'Jesus fully reveals God\'s character to us', 'God has a physical form', 'Jesus was created first'], answer: 1 },
            { q: 'Jesus being "firstborn over all creation" (Col 1:15) means:', options: ['Jesus was born before creation', 'Jesus holds supreme authority over creation', 'Jesus is a created being', 'Jesus is older than the universe'], answer: 1 },
            { q: 'Jesus is both fully human and fully divine — this doctrine is called:', options: ['Transubstantiation', 'The Hypostatic Union', 'Penal Substitution', 'Theophany'], answer: 1 },
            { q: 'In whom does all the fullness of God dwell (Col 1:19)?', options: ['The Church', 'The Holy Spirit only', 'Christ Jesus', 'Every believer'], answer: 2 },
            { q: 'Why is the incarnation of Jesus significant?', options: ['It proved angels are real', 'God became approachable and fully identified with humanity', 'It was a one-time miracle with no lasting effect', 'It removed the need for faith'], answer: 1 },
        ],
    },
    {
        title: 'The Work of the Holy Spirit', verse: 'John 16:5-15', category: 'Pneumatology',
        quiz: [
            { q: 'In John 16:8, the Holy Spirit will convict the world of:', options: ['Politics and injustice', 'Sin, righteousness, and judgment', 'Wealth and poverty', 'Science and religion'], answer: 1 },
            { q: 'The word "Paraclete" (used for the Holy Spirit) means:', options: ['Judge', 'Helper or Advocate', 'Accuser', 'Servant'], answer: 1 },
            { q: 'According to Acts 1:8, the Holy Spirit is given primarily to:', options: ['Make us feel good', 'Empower believers for witnessing', 'Replace Jesus', 'Guard buildings'], answer: 1 },
            { q: 'A fruit of the Spirit (Galatians 5) includes:', options: ['Financial success', 'Popularity', 'Love, joy, and peace', 'Physical health'], answer: 2 },
            { q: 'What does it mean to be "filled with the Spirit"?', options: ['A one-time event at salvation only', 'To be continuously yielded to and empowered by the Spirit', 'To speak in tongues every day', 'To be physically full of energy'], answer: 1 },
        ],
    },
    {
        title: 'Prayer & Intimacy with God', verse: 'Matthew 6:5-13', category: 'Devotional',
        quiz: [
            { q: 'Jesus teaches in Matthew 6 that prayer should be:', options: ['Loud and public to inspire others', 'Brief, sincere, and private', 'Repeated from memory only', 'Only spoken at church'], answer: 1 },
            { q: 'What is the first petition of the Lord\'s Prayer?', options: ['"Give us today our daily bread"', '"Hallowed be your name"', '"Forgive us our debts"', '"Lead us not into temptation"'], answer: 1 },
            { q: 'Intimacy with God is primarily developed through:', options: ['Financial giving only', 'Regular prayer, Scripture reading, and obedience', 'Church attendance alone', 'Attending conferences'], answer: 1 },
            { q: 'God desires to be our:', options: ['Distant authority figure', 'Heavenly Father with whom we have relationship', 'Employer who rewards good work', 'Impersonal cosmic force'], answer: 1 },
            { q: 'The purpose of the Lord\'s Prayer as a model is:', options: ['To be recited word-for-word only', 'To teach us the principles and priorities of prayer', 'To replace personal prayer', 'To be sung, not spoken'], answer: 1 },
        ],
    },
    {
        title: 'Living by Faith', verse: 'Hebrews 11:1-6', category: 'Christian Life',
        quiz: [
            { q: 'Hebrews 11:1 defines faith as:', options: ['A feeling of confidence', 'Certainty about what we hope for, evidence of unseen things', 'Blind optimism', 'Positive thinking'], answer: 1 },
            { q: 'Moses chose to suffer with God\'s people rather than enjoy:', options: ['His family', 'The pleasures of sin for a season', 'Eternal life', 'Education'], answer: 1 },
            { q: 'Faith without works (James 2:17) is:', options: ['Still valid and powerful', 'Dead', 'Sufficient for salvation', 'A mystery'], answer: 1 },
            { q: 'The "Hall of Faith" in Hebrews 11 teaches us that:', options: ['Only perfect people receive God\'s approval', 'Flawed people who trust God can accomplish great things', 'Faith eliminates all suffering', 'God only rewards heroes'], answer: 1 },
            { q: 'Living by faith means:', options: ['Ignoring practical realities', 'Trusting God\'s character even when circumstances are uncertain', 'Expecting only positive outcomes', 'Waiting passively for miracles'], answer: 1 },
        ],
    },
    {
        title: 'The Church & Community', verse: 'Acts 2:42-47', category: 'Ecclesiology',
        quiz: [
            { q: 'Acts 2:42 says the early church devoted themselves to:', options: ['Building programs', 'The apostles\' teaching, fellowship, breaking of bread, and prayer', 'Political activism', 'Evangelism alone'], answer: 1 },
            { q: 'What distinguished the early church community?', options: ['Elaborate worship facilities', 'Generosity, unity, and shared life', 'Strict hierarchical structure', 'Separation from society'], answer: 1 },
            { q: 'The church is described in Scripture as:', options: ['A building', 'A business', 'The body of Christ', 'A social club'], answer: 2 },
            { q: 'Why is Christian community essential for spiritual growth?', options: ['It is optional — you can grow alone', 'We need accountability, encouragement, and shared mission', 'It only matters for new believers', 'Community is secondary to personal Bible reading'], answer: 1 },
            { q: 'According to Acts 2, what was the result of the early church\'s lifestyle?', options: ['Persecution and decline', 'The Lord added to their number daily', 'They became wealthy', 'They withdrew from society'], answer: 1 },
        ],
    },
]

export const DAILY_VERSES = [
    { ref: 'Psalm 119:105', text: 'Your word is a lamp for my feet, a light on my path.' },
    { ref: 'Joshua 1:8',    text: 'Keep this Book of the Law always on your lips; meditate on it day and night.' },
    { ref: '2 Timothy 3:16', text: 'All Scripture is God-breathed and is useful for teaching, rebuking, correcting and training in righteousness.' },
    { ref: 'Romans 10:17',  text: 'Faith comes from hearing the message, and the message is heard through the word about Christ.' },
    { ref: 'Hebrews 4:12',  text: 'For the word of God is alive and active. Sharper than any double-edged sword.' },
    { ref: 'Matthew 4:4',   text: 'Man shall not live on bread alone, but on every word that comes from the mouth of God.' },
    { ref: 'Proverbs 30:5', text: 'Every word of God is flawless; he is a shield to those who take refuge in him.' },
]

const TOOLS: Omit<BibleStudyTool, 'id'>[] = [
    { name: 'YouVersion Bible App', desc: 'The Bible on your phone, with reading plans', tag: 'Free', href: 'https://www.bible.com' },
    { name: 'Blue Letter Bible', desc: 'Look up a word or read a commentary', tag: 'Free', href: 'https://www.blueletterbible.org' },
    { name: 'Bible Project', desc: 'Short films that explain each book', tag: 'Free', href: 'https://bibleproject.com' },
    { name: 'Logos Bible Software', desc: 'A full study library', tag: 'Paid', href: 'https://www.logos.com' },
]

const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase()

export function studiesFrom(settings: BibleStudyPageSettings | null): Study[] {
    const topics: Partial<BibleStudyWeeklyTopic>[] = settings?.weekly_topics?.length ? settings.weekly_topics : FIRST_STUDIES
    return topics.filter(t => t.title?.trim()).map((t, i) => {
        const own = (t.quiz ?? []).filter(q => q.q?.trim() && q.options?.length > 1)
        const links: BibleStudyTopicResource[] = [
            { title: 'Watch the recording', url: t.video_url ?? '', type: 'video' },
            { title: 'Study notes', url: t.notes_url ?? '', type: 'doc' },
            ...(t.resources ?? []),
        ]
        const questions = (t.discussion_questions ?? []).filter(q => q.trim())
        return {
            title: t.title!.trim(),
            where: [t.week || `Week ${i + 1}`, t.category].filter(Boolean).join(': '),
            reference: t.verse?.trim() ?? '',
            focus: t.study_focus?.trim() ?? '',
            questions: questions.length ? questions : QUESTIONS,
            // Our own quizzes only fit our own studies.
            quiz: own.length ? own : FIRST_STUDIES.find(f => same(f.title, t.title!))?.quiz ?? [],
            links: links.filter(l => l.url?.trim()),
            passage: null,
        }
    })
}

/** Only what visitors need: the leader's own contact details stay with the office. */
export const groupsFrom = (settings: BibleStudyPageSettings): Group[] =>
    (settings.study_groups ?? []).filter(g => g.name?.trim())
        .map(({ id, name, leader, time, level, size, is_open, description }) => ({ id, name, leader, time, level, size, is_open, description }))

/** When we meet, as Admin wrote it on the studies: "Tuesdays 6:00 PM". */
export const meetsAt = (settings: BibleStudyPageSettings | null) =>
    settings?.weekly_topics?.find(t => t.time?.trim())?.time?.trim() || 'Tuesdays 6:00 PM'

export interface LibraryItem { title: string; about: string; url: string }

const siteOf = (url: string) => { try { return new URL(url).hostname.replace(/^www\./, '') } catch { return '' } }

export function libraryFrom(settings: BibleStudyPageSettings | null): { ours: LibraryItem[]; tools: LibraryItem[] } {
    const kind = { pdf: 'To read', video: 'To watch', audio: 'To listen to' }
    return {
        ours: [
            ...(settings?.library_resources ?? []).map(r => ({ title: r.title, about: [kind[r.type], siteOf(r.url)].filter(Boolean).join(', '), url: r.url, ...bookAt(r.url) })),
            ...(settings?.podcasts ?? []).map(p => ({ title: p.name, about: ['Podcast', p.host].filter(Boolean).join(', '), url: p.url ?? '' })),
        ].filter(r => r.title?.trim() && r.url?.trim()),
        tools: (settings?.study_tools?.length ? settings.study_tools : TOOLS).filter(t => t.name && t.href)
            .map(t => ({ title: t.name, about: [t.desc, t.tag].filter(Boolean).join('. '), url: t.href })),
    }
}
