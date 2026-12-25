/** Words the church changed on a page, without touching the page itself.
 *
 *  Any words on the website can be changed from the page they are on (Admin,
 *  All Pages, Change words). What is kept is "these words became those words",
 *  under the address of the page, or under '*' for the menu, the footer and
 *  anything else that is on every page. */
export type SiteWords = Record<string, Record<string, string>>

export const EVERY_PAGE = '*'
export const WORDS_SLUG = 'site-words'

/** Never touched: code, what people are typing, choices in a list (their words
 *  are also what a form sends), and the tool for changing words. */
const LEAVE = 'script,style,noscript,option,[contenteditable],[data-words-tool]'

export const tidy = (s: string) => s.replace(/\s+/g, ' ').trim()

export const scopeOf = (el: Element, path: string) => el.closest('main') ? path : EVERY_PAGE

/** A piece of text on the page, or the hint inside an empty box. */
export type Piece = Text | HTMLInputElement | HTMLTextAreaElement

const get = (p: Piece) => p instanceof Text ? p.data : p.placeholder
const elementOf = (p: Piece) => p instanceof Text ? p.parentElement : p

function set(p: Piece, value: string) {
    if (p instanceof Text) p.data = value
    else p.placeholder = value
}

/** What a piece said before it was changed. */
const first = new WeakMap<Piece, { was: string; now: string }>()

/** The words the page itself came with, even when others are showing. */
export function firstWords(p: Piece): string {
    const shown = get(p), kept = first.get(p)
    return kept && kept.now === shown ? kept.was : shown
}

function change(p: Piece, words: SiteWords, path: string) {
    const el = elementOf(p)
    if (!el) return
    const was = firstWords(p)
    const here = words[scopeOf(el, path)] ?? {}, key = tidy(was)
    const now = Object.hasOwn(here, key) ? here[key] : undefined
    const next = now === undefined ? was : was.match(/^\s*/)![0] + now + was.match(/\s*$/)![0]
    if (next !== get(p)) set(p, next)
    if (next === was) first.delete(p)
    else first.set(p, { was, now: next })
}

/** Every piece of words at or under a node. */
export function pieces(root: Node): Piece[] {
    if (root instanceof Text) return !tidy(root.data) || !root.parentElement || root.parentElement.closest(`${LEAVE},textarea`) ? [] : [root]
    if (!(root instanceof Element) || root.closest(LEAVE)) return []
    const found: Piece[] = []
    const walk = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT, node =>
        node instanceof Element && node.matches(LEAVE) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT)
    for (let node: Node | null = root; node; node = walk.nextNode()) {
        if (node instanceof Text) {
            if (!(node.parentElement instanceof HTMLTextAreaElement) && tidy(node.data)) found.push(node)
        } else if ((node instanceof HTMLInputElement || node instanceof HTMLTextAreaElement) && node.placeholder) found.push(node)
    }
    return found
}

/** Shows the changed words, now and as the page goes on changing. Returns how to stop. */
export function keepWords(words: SiteWords, path: string): () => void {
    takeOver()
    const apply = (root: Node) => pieces(root).forEach(p => change(p, words, path))
    apply(document.body)
    if (!Object.keys(words[path] ?? {}).length && !Object.keys(words[EVERY_PAGE] ?? {}).length) return () => {}

    const watch = new MutationObserver(records => {
        for (const r of records) {
            if (r.type === 'childList') r.addedNodes.forEach(apply)
            else if (r.type === 'characterData') apply(r.target)
            else change(r.target as HTMLInputElement, words, path)
        }
    })
    watch.observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ['placeholder'] })
    return () => watch.disconnect()
}

/** Runs while the page is still arriving and puts the new words in at once, so
 *  nobody sees the old ones, however slow their phone or their internet.
 *
 *  React compares the page with its own copy when it takes over, and draws it all
 *  again if they differ. So until then a changed piece, when asked, still answers
 *  with its first words. (If React ever asks in another way it only draws again.) */
export function earlyScript(words: SiteWords): string {
    return `(function(w){
var p=location.pathname.replace(/(.)\\/$/,'$1'),h=w[p]||{},a=w['*']||{},first=new Map(),undo=[],
 text=Object.getOwnPropertyDescriptor(Node.prototype,'textContent');
if(p.indexOf('/admin')===0)return;
function answer(n,name,get){
 Object.defineProperty(n,name,{configurable:true,get:get,set:function(v){delete n[name];n[name]=v}});
 undo.push(function(){delete n[name]})
}
function put(n,e,name){
 var was=n[name],k=was.replace(/\\s+/g,' ').trim(),m=e&&e.closest('main')?h:a;
 if(!e||!k||first.has(n)||!Object.prototype.hasOwnProperty.call(m,k)||e.closest('${LEAVE},textarea')&&n!==e)return;
 first.set(n,was);
 n[name]=was.match(/^\\s*/)[0]+m[k]+was.match(/\\s*$/)[0];
 if(n===e)return;
 answer(n,'nodeValue',function(){return was});
 answer(e,'textContent',function(){return e.childNodes.length===1?n.nodeValue:text.get.call(e)})
}
function see(n){
 if(n.nodeType===3)put(n,n.parentElement,'data');
 else if(n.nodeType===1){if(n.placeholder)put(n,n,'placeholder');n.childNodes.forEach(see)}
}
var o=new MutationObserver(function(r){r.forEach(function(x){if(x.type==='childList')x.addedNodes.forEach(see);else see(x.target)})});
o.observe(document.documentElement,{childList:true,characterData:true,subtree:true});
window.__letwEarlyWords=function(){o.disconnect();undo.forEach(function(f){f()});return first}
})(${JSON.stringify(words).replace(/</g, '\\u003c')})`
}

/** React has taken over the page, so carry on from what the early script did. */
function takeOver() {
    window.__letwEarlyWords?.().forEach((was, p) => first.set(p, { was, now: get(p) }))
    delete window.__letwEarlyWords
}

declare global {
    interface Window { __letwEarlyWords?: () => Map<Piece, string> }
}
