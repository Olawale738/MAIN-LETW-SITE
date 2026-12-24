import React, { useId } from 'react'
import css from './volunteer.module.css'

const LONG = 340
const LEAN = 0.27
const BAND = 20.4

/** The strap and silver clip a name badge hangs from. The page shows only the
 *  last part of the strap, as if the rest goes up past the top of the screen. */
export default function Lanyard({ gold = false }: { gold?: boolean }) {
    const id = useId()
    const [cloth, stitch, words] = gold ? ['#f5bb00', '#d99f00', '#140152'] : ['#140152', '#0a002e', '#f5bb00']

    const side = (lean: 1 | -1) => {
        const top = 131 + lean * LONG * LEAN
        const edge = (x: number) => `M${top + x},0 L${131 + x},${LONG}`
        return (
            <g key={lean}>
                <polygon points={`${top - BAND},0 ${top + BAND},0 ${131 + BAND},${LONG} ${131 - BAND},${LONG}`} fill={cloth} />
                <path d={`${edge(3 - BAND)} ${edge(BAND - 3)}`} stroke={stitch} strokeWidth="1.5" strokeDasharray="4 3" opacity=".7" />
                <path id={`${id}${lean}`} d={edge(-BAND * 0.33)} fill="none" />
                <text fontSize="19.4" fontWeight="900" letterSpacing="3.7" fill={words}>
                    <textPath href={`#${id}${lean}`} startOffset={lean > 0 ? 40 : 14}>{'LETW\u00a0\u00a0\u00a0'.repeat(5)}</textPath>
                </text>
            </g>
        )
    }

    return (
        <>
            <span className={css.strap} aria-hidden="true">
                <svg viewBox={`0 0 262 ${LONG}`}>{side(1)}{side(-1)}</svg>
            </span>
            <svg className={css.clip} viewBox="0 0 54 86" aria-hidden="true">
                <defs>
                    <linearGradient id={id} x1="0" x2="1">
                        <stop offset="0" stopColor="#8d88a3" /><stop offset=".35" stopColor="#fff" />
                        <stop offset=".62" stopColor="#c3bfd2" /><stop offset="1" stopColor="#7b7694" />
                    </linearGradient>
                </defs>
                <rect x="14" y="40" width="26" height="42" rx="13" fill="none" stroke={`url(#${id})`} strokeWidth="6.5" />
                <rect x="20" y="24" width="14" height="18" rx="4" fill={`url(#${id})`} />
                <rect x="2" width="50" height="28" rx="7" fill={`url(#${id})`} />
                <path d="M8 7h38M8 21h38" stroke="#6b6685" strokeWidth="1.4" opacity=".55" />
            </svg>
        </>
    )
}
