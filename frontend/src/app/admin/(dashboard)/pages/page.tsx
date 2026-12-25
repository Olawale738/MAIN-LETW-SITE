'use client'
import { useEffect, useState } from 'react'
import Link from 'next/link'
import { Loader2, LayoutTemplate, ExternalLink, PenLine, Search } from 'lucide-react'
import { cmsApi } from '@/lib/api'
import { PUBLIC_PAGES, changeWordsHref, type PublicPage } from '@/lib/publicPagesRegistry'

interface SavedPage { slug: string; title: string; updated_at: string | null }

export default function AdminPagesIndex() {
    const [saved, setSaved] = useState<Record<string, SavedPage>>({})
    const [loading, setLoading] = useState(true)
    const [q, setQ] = useState('')

    useEffect(() => {
        cmsApi.listPages()
            .then(r => {
                const map: Record<string, SavedPage> = {}
                for (const p of r.pages) map[p.slug] = p
                setSaved(map)
            })
            .catch(() => { /* ignore */ })
            .finally(() => setLoading(false))
    }, [])

    if (loading) return <div className="flex items-center justify-center min-h-[60vh]"><Loader2 className="w-10 h-10 animate-spin text-[#140152]" /></div>

    const filter = q.trim().toLowerCase()
    const visible = PUBLIC_PAGES.filter(p =>
        !filter ||
        p.title.toLowerCase().includes(filter) ||
        p.slug.toLowerCase().includes(filter) ||
        p.path.toLowerCase().includes(filter)
    )

    const grouped: Record<string, PublicPage[]> = {}
    for (const p of visible) {
        if (!grouped[p.category]) grouped[p.category] = []
        grouped[p.category].push(p)
    }
    const categories = Object.keys(grouped) as Array<PublicPage['category']>

    return (
        <div className="p-4 sm:p-6 max-w-7xl mx-auto pb-20">
            <div className="mb-6">
                <h1 className="text-3xl font-black text-[#140152] flex items-center gap-3"><LayoutTemplate className="w-7 h-7 text-[#f5bb00]" /> Pages</h1>
                <p className="text-gray-500 mt-1">Every page on the website, and how to edit it.</p>
            </div>

            {/* Search */}
            <div className="relative mb-6">
                <Search className="w-4 h-4 absolute left-3 top-3 text-gray-400" />
                <input value={q} onChange={e => setQ(e.target.value)} placeholder="Search a page…"
                    className="w-full border border-gray-200 rounded-xl pl-10 pr-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#140152]/20" />
            </div>

            <div className="mb-8 rounded-2xl bg-[#f1eefd] p-5 text-[#140152] leading-relaxed">
                <p className="font-black text-lg">To change any words on the website</p>
                <p className="mt-1">Press <b>Change words</b> under a page. The page opens. Tap the words you want to change, write the new ones and press Save. Visitors see them at once.</p>
                <p className="mt-2 text-sm">Sermons, events, blog posts and photos have their own screens in this menu. The choices inside a drop-down list cannot be changed this way.</p>
            </div>

            {categories.map(cat => (
                <div key={cat} className="mb-8">
                    <p className="text-[10px] font-black uppercase tracking-[0.3em] text-gray-400 mb-3">{cat}</p>
                    <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
                        {grouped[cat].map(p => (
                            <PageCard key={p.slug + p.path} page={p} saved={saved[p.slug]} />
                        ))}
                    </div>
                </div>
            ))}

            {visible.length === 0 && (
                <p className="text-center text-gray-400 py-12">No page is called “{q}”.</p>
            )}
        </div>
    )
}

function PageCard({ page, saved }: { page: PublicPage; saved?: SavedPage }) {
    const other = 'text-sm font-bold text-[#140152] hover:bg-gray-50 px-3 py-2 rounded-lg border border-gray-200'

    return (
        <div className="bg-white border border-gray-100 rounded-2xl p-4 hover:shadow-md transition-shadow group">
            <div className="mb-3 min-w-0">
                <p className="font-black text-[#140152] truncate">{page.title}</p>
                <p className="text-xs text-gray-500 truncate">letw.org{page.path}</p>
            </div>

            {page.notes && <p className="text-[12px] text-gray-500 leading-snug mb-3">{page.notes}</p>}

            {saved?.updated_at && (
                <p className="text-[10px] text-gray-400 mb-3">Last edited {new Date(saved.updated_at).toLocaleString()}</p>
            )}

            <div className="flex flex-wrap items-center gap-2">
                {/* A full load, so that the page asks for the newest words. */}
                <a href={changeWordsHref(page)} className="bg-[#140152] hover:bg-[#2a0f8f] text-white font-bold text-sm px-4 py-2 rounded-lg inline-flex items-center gap-2">
                    <PenLine className="w-4 h-4" /> Change words
                </a>
                {page.editorKind === 'cms-blocks' && <Link href={`/admin/pages/${page.slug}`} className={other}>Edit sections</Link>}
                {page.editorKind === 'dedicated' && page.editorHref && <Link href={page.editorHref} className={other}>Open its screen</Link>}
                {page.editorKind === 'overlay-only' && <>
                    <Link href={`/admin/pages/${page.slug}-top`} className={other}>Add above</Link>
                    <Link href={`/admin/pages/${page.slug}-bottom`} className={other}>Add below</Link>
                </>}
                <Link href={page.path} target="_blank" aria-label={`Open ${page.title}`} className="text-gray-500 hover:text-[#140152] hover:bg-gray-50 p-2.5 rounded-lg border border-gray-200">
                    <ExternalLink className="w-4 h-4" />
                </Link>
            </div>
        </div>
    )
}
