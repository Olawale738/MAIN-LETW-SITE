'use server'

import { revalidatePath } from 'next/cache'

const PAGES = ['/volunteer', '/services/alter-sound', '/about']

/** Shows what was just saved in the dashboard to the next visitor. */
export async function refreshPage(path: string) {
    if (PAGES.includes(path)) revalidatePath(path)
}
