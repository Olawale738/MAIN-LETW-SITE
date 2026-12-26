'use server'

import { revalidatePath, updateTag } from 'next/cache'
import { WORDS_SLUG } from '@/lib/siteWords'

const PAGES = ['/volunteer', '/services/alter-sound', '/about', '/bible-study', '/men', '/women', '/children', '/youth']

/** Shows what was just saved in the dashboard to the next visitor. */
export async function refreshPage(path: string) {
    if (PAGES.includes(path)) revalidatePath(path)
}

/** The same, for words changed on the pages themselves. They can be on any page. */
export async function refreshWords() {
    updateTag(WORDS_SLUG)
}
