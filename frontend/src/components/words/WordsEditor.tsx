'use client'

import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { ApiError, authApi, cmsApi } from '@/lib/api'
import { refreshWords } from '@/lib/refreshPage'
import { EVERY_PAGE, firstWords, pieces, scopeOf, tidy, WORDS_SLUG, type Piece, type SiteWords } from '@/lib/siteWords'
import { latestWords } from './SiteWords'
import css from './words.module.css'

const elementOf = (p: Piece) => p instanceof Text ? p.parentElement! : p
const shownIn = (p: Piece) => tidy(p instanceof Text ? p.data : p.placeholder)

function boxes(p: Piece): DOMRect[] {
    if (!(p instanceof Text)) return [p.getBoundingClientRect()]
    const range = document.createRange()
    range.selectNodeContents(p)
    return [...range.getClientRects()]
}

/** Some pages keep several texts in one place and show one at a time. */
const visible = (el: Element) => el.checkVisibility?.({ opacityProperty: true, visibilityProperty: true }) ?? true

/** The words under a finger or the mouse, even with a picture or shade over them. */
function wordsAt(x: number, y: number): Piece | null {
    const under = document.elementsFromPoint(x, y)
    if (under[0]?.closest('[data-words-tool]')) return null
    for (const el of under) {
        if (!visible(el)) continue
        const own = pieces(el).filter(p => p === el || p.parentNode === el)
        const hit = own.find(p => boxes(p).some(b => x >= b.left - 4 && x <= b.right + 4 && y >= b.top - 4 && y <= b.bottom + 4))
        if (hit) return hit
    }
    // Beside the words of a button or a link still means those words.
    const button = under.map(el => el.closest('a,button,label')).find(Boolean)
    const inside = button ? pieces(button) : []
    return inside.length === 1 ? inside[0] : null
}

interface Picked { piece: Piece; from: string; shown: string; everywhere: boolean; times: number }

/** The bar and the box an admin uses to change any words on the page they are looking at. */
export default function WordsEditor({ path, onSaved, onDone }: { path: string; onSaved: (w: SiteWords) => void; onDone: () => void }) {
    const [allowed, setAllowed] = useState<boolean | null>(null)
    const [tapping, setTapping] = useState(true)
    const [picked, setPicked] = useState<Picked | null>(null)
    const [text, setText] = useState('')
    const [saving, setSaving] = useState(false)
    const [note, setNote] = useState('')
    const [frame, setFrame] = useState<DOMRect | null>(null)
    const field = useRef<HTMLTextAreaElement>(null)

    // Beside the body, not in it. The body's opening animation leaves a transform
    // on it, which pins anything fixed to the end of the page, not to the screen.
    const [home] = useState(() => {
        const div = document.createElement('div')
        div.className = css.tool
        div.dataset.wordsTool = ''
        return div
    })
    useEffect(() => {
        document.documentElement.append(home)
        return () => home.remove()
    }, [home])

    useEffect(() => {
        if (!localStorage.getItem('access_token')) { setAllowed(false); return }
        authApi.getCurrentUser().then(u => setAllowed(u.role === 'admin')).catch(() => setAllowed(false))
    }, [])

    const live = allowed === true && tapping

    // While changing words, a tap picks words up instead of using the page.
    useEffect(() => {
        if (!live) return
        const mine = (e: Event) => e.target instanceof Element && !!e.target.closest('[data-words-tool]')
        const quiet = (e: Event) => { if (!mine(e)) { e.preventDefault(); e.stopImmediatePropagation() } }
        const still = (e: Event) => { if (!mine(e)) e.stopImmediatePropagation() }
        const tap = (e: MouseEvent) => {
            if (mine(e)) return
            quiet(e)
            if (home.querySelector('form[data-typed]')) return // what they typed is not thrown away
            const at = e.detail === 0 && e.target instanceof Element ? pieces(e.target)[0] : wordsAt(e.clientX, e.clientY)
            if (!at) return
            const everywhere = scopeOf(elementOf(at), path) === EVERY_PAGE
            const from = tidy(firstWords(at))
            const times = pieces(document.body).filter(p => tidy(firstWords(p)) === from && (scopeOf(elementOf(p), path) === EVERY_PAGE) === everywhere).length
            setPicked({ piece: at, from, shown: shownIn(at), everywhere, times })
            setText(shownIn(at))
            setNote('')
        }
        const move = (e: MouseEvent) => {
            const at = mine(e) ? null : wordsAt(e.clientX, e.clientY)
            setFrame(at ? elementOf(at).getBoundingClientRect() : null)
        }
        const hide = () => setFrame(null)
        window.addEventListener('click', tap, true)
        window.addEventListener('mousedown', quiet, true)
        window.addEventListener('pointerdown', still, true)
        window.addEventListener('submit', quiet, true)
        window.addEventListener('mousemove', move)
        window.addEventListener('scroll', hide, true)
        document.body.dataset.changingWords = ''
        return () => {
            window.removeEventListener('click', tap, true)
            window.removeEventListener('mousedown', quiet, true)
            window.removeEventListener('pointerdown', still, true)
            window.removeEventListener('submit', quiet, true)
            window.removeEventListener('mousemove', move)
            window.removeEventListener('scroll', hide, true)
            delete document.body.dataset.changingWords
            setFrame(null)
        }
    }, [live, path, home])

    // Also after a save that failed: the button it was on was switched off meanwhile.
    useEffect(() => { if (picked && !saving) field.current?.focus({ preventScroll: true }) }, [picked, saving])

    useEffect(() => {
        if (!picked || saving) return
        const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setPicked(null) }
        window.addEventListener('keydown', esc)
        return () => window.removeEventListener('keydown', esc)
    }, [picked, saving])

    const save = async (to: string) => {
        if (!picked || saving) return
        if (!to) { setNote('Write at least one word.'); return }
        setSaving(true)
        setNote('')
        try {
            // Someone else may have changed other words since this page opened.
            const all = { ...await latestWords() }
            const scope = picked.everywhere ? EVERY_PAGE : path
            const here = { ...all[scope] }
            if (to === picked.from) delete here[picked.from]
            else here[picked.from] = to
            if (Object.keys(here).length) all[scope] = here
            else delete all[scope]
            // Kept in the page store, whose sections all have a type. No page shows this one.
            await cmsApi.updatePage(WORDS_SLUG, 'Words changed on the pages', { blocks: [{ id: WORDS_SLUG, type: 'content', data: all }] })
            onSaved(all)
            setPicked(null)
            setNote('Saved. Visitors see the new words now.')
            await refreshWords().catch(() => { /* visitors' own browsers ask for the newest words */ })
        } catch (e) {
            setNote(e instanceof ApiError && e.status === 403 ? 'Only the main admin can change words.' : 'It was not saved. Check your internet and press Save again.')
        } finally {
            setSaving(false)
        }
    }

    const changed = !!picked && picked.shown !== picked.from

    return createPortal(
        <>
            {frame && !picked && <div className={css.frame} style={{ top: frame.top - 6, left: frame.left - 6, width: frame.width + 12, height: frame.height + 12 }} />}

            {picked ? (
                <form className={css.box} data-typed={tidy(text) !== picked.shown || undefined} onSubmit={e => { e.preventDefault(); save(tidy(text)) }}>
                    <label htmlFor="words-field">Change these words</label>
                    <textarea id="words-field" ref={field} rows={Math.min(7, Math.max(2, Math.ceil(text.length / 44)))} value={text} onChange={e => setText(e.target.value)} />
                    <p>
                        {picked.everywhere ? 'These words are in a part that every page has, so they change on every page.'
                            : picked.times > 1 ? `These words are on this page ${picked.times} times. All of them change.`
                            : 'They change on this page only.'}
                    </p>
                    <div className={css.buttons}>
                        <button type="submit" className={css.solid} disabled={saving || tidy(text) === picked.shown}>{saving ? 'Saving…' : 'Save'}</button>
                        <button type="button" className={css.outline} disabled={saving} onClick={() => setPicked(null)}>Cancel</button>
                        {changed && <button type="button" className={css.plain} disabled={saving} onClick={() => save(picked.from)}>Put the first words back</button>}
                    </div>
                    <p role="status" className={css.fault}>{note}</p>
                </form>
            ) : (
                <div className={css.bar}>
                    <p role="status">
                        {allowed === null ? 'Checking who you are…'
                            : !allowed ? 'Sign in as the main admin to change words.'
                            : note || (tapping ? 'Tap any words to change them.' : 'You can use the page as normal.')}
                    </p>
                    {allowed === false && <a href={`/auth/login?redirect=${encodeURIComponent(`${path}?change=words`)}`}>Sign in</a>}
                    {allowed && <button type="button" onClick={() => { setTapping(!tapping); setNote('') }}>{tapping ? 'Use the page' : 'Change words'}</button>}
                    <button type="button" onClick={onDone}>Finish</button>
                </div>
            )}
        </>,
        home,
    )
}
