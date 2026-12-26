'use client'

import { useEffect } from 'react'

/** Lets the site open without internet and be put on a phone like an app. */
export default function PWARegister() {
    useEffect(() => {
        if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => { /* the site works without it */ })
    }, [])

    return null
}
