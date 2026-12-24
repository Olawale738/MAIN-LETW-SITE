import React, { useId } from 'react'
import css from './ChurchWindow.module.css'

/** The gold church window. The photo or photos inside it fill the glass.
 *  `height` is the height of the glass when it is 300 wide. */
export default function ChurchWindow({ height = 590, children }: { height?: number; children: React.ReactNode }) {
    const id = useId()
    const arch = `M0 ${height}V236A260 260 0 0 1 150 0A260 260 0 0 1 300 236V${height}Z`

    return (
        <div className={css.window} style={{ aspectRatio: `316 / ${height + 18}` }}>
            <div
                className={css.pane}
                style={{ clipPath: `url(#${id})`, top: `${1000 / (height + 18)}%`, height: `${(height * 100) / (height + 18)}%` }}
            >
                {children}
            </div>
            <svg viewBox={`-8 -10 316 ${height + 18}`} className={css.frame} aria-hidden="true">
                <defs>
                    <clipPath id={id} clipPathUnits="objectBoundingBox">
                        <path d={arch} transform={`scale(${1 / 300} ${1 / height})`} />
                    </clipPath>
                </defs>
                <path d={arch} fill="none" stroke="#07011f" strokeWidth="9" />
                <path d={arch} fill="none" stroke="#f5bb00" strokeWidth="2.4" transform={`translate(-5 -6) scale(${310 / 300} ${(height + 11) / height})`} />
            </svg>
        </div>
    )
}
