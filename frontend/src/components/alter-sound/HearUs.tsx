'use client'

import React, { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { ArrowRight, Loader2, Pause, Play } from 'lucide-react'
import { alterSoundApi, type AudioTrack } from '@/lib/api'
import css from './alterSound.module.css'

const SHOWN = 5

/** The choir's songs, or where to hear them until some have been added. */
export default function HearUs() {
    const [songs, setSongs] = useState<AudioTrack[]>([])
    const [current, setCurrent] = useState<string | null>(null)
    const [state, setState] = useState<'stopped' | 'loading' | 'playing' | 'failed'>('stopped')
    const audio = useRef<HTMLAudioElement>(null)
    const counted = useRef(new Set<string>())

    useEffect(() => {
        alterSoundApi.getPageData()
            // The ones the church has marked as featured come first.
            .then(r => setSongs(r.all_tracks.filter(t => t.is_active).sort((a, b) => Number(b.is_featured) - Number(a.is_featured))))
            .catch(() => { /* Sunday and the radio are still there */ })
    }, [])

    const press = (song: AudioTrack) => {
        const player = audio.current!
        if (current === song.id && state !== 'failed') {
            if (player.paused) void player.play().catch(() => { /* onError says so */ })
            else {
                player.pause()
                setState('stopped')
            }
            return
        }
        setCurrent(song.id)
        setState('loading')
        player.src = alterSoundApi.getAudioUrl(song.id)
        void player.play().catch(() => { /* onError says so */ })
    }

    const playing = () => {
        setState('playing')
        if (!current || counted.current.has(current)) return
        counted.current.add(current)
        alterSoundApi.incrementPlayCount(current).catch(() => { /* only a counter */ })
    }

    return (
        <section className={css.hear}>
            <div className={css.inner}>
                <div>
                    <h2 className={css.heading}>Hear Alter Sound</h2>
                    <p>{songs.length ? 'Press play and worship with us.' : 'Come and sing with us, or tune in from home.'}</p>
                </div>
                {songs.length ? (
                    <div>
                        <ul>
                            {songs.slice(0, SHOWN).map(song => {
                                const mine = current === song.id ? state : 'stopped'
                                return (
                                    <li key={song.id}>
                                        <button type="button" className={css.song} onClick={() => press(song)} aria-pressed={mine === 'playing'}>
                                            <span className={css.go} aria-hidden="true">
                                                {mine === 'playing' ? <Pause fill="currentColor" /> : mine === 'loading' ? <Loader2 className="animate-spin" /> : <Play fill="currentColor" />}
                                            </span>
                                            <strong>{song.title}</strong>
                                            <span className={css.detail} role="status">
                                                {mine === 'failed' ? 'This song did not play. Press to try again.' : mine === 'loading' ? 'Getting the song ready…' : song.artist}
                                            </span>
                                            <span className={css.length}>{song.duration}</span>
                                        </button>
                                    </li>
                                )
                            })}
                        </ul>
                        {songs.length > SHOWN && <Link href="/services/alter-sound/library" className={css.button}>Hear all {songs.length} songs</Link>}
                        <audio
                            ref={audio} preload="none"
                            onPlaying={playing} onWaiting={() => setState('loading')}
                            // Only a playing song can be paused: the browser also sends this
                            // while it gives up on one it could not open.
                            onPause={() => setState(now => (now === 'playing' ? 'stopped' : now))}
                            onEnded={() => setState('stopped')} onError={() => setState('failed')}
                        />
                    </div>
                ) : (
                    <ul>
                        <li>
                            <Link href="/services/sunday-service" className={css.way}>
                                <strong>In church</strong>
                                <span className={css.detail}>Sundays, 9:00 AM</span>
                                <span className={css.go} aria-hidden="true"><ArrowRight /></span>
                            </Link>
                        </li>
                        <li>
                            <a href="https://radio.letw.org/listen" target="_blank" rel="noopener noreferrer" className={css.way}>
                                <strong>On LETW Radio</strong>
                                <span className={css.detail}>Listen live online, wherever you are.</span>
                                <span className={css.go} aria-hidden="true"><ArrowRight /></span>
                            </a>
                        </li>
                    </ul>
                )}
            </div>
        </section>
    )
}
