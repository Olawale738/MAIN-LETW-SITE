/** Sundays in the visitor's own time zone, as YYYY-MM-DD so they can be stored and sorted. */

const iso = (d: Date) =>
    `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`

/** The Sunday `weeks` weeks from the coming one. On a Sunday, 0 is today. */
export function sunday(weeks = 0, from = new Date()): string {
    const day = from.getDay()
    return iso(new Date(from.getFullYear(), from.getMonth(), from.getDate() + ((7 - day) % 7) + weeks * 7))
}

/** "Sunday 27 December". The year is added when it is not this year. */
export function longDate(isoDay: string, alwaysYear = false): string {
    const [y, m, d] = isoDay.split('-').map(Number)
    const date = new Date(y, m - 1, d)
    const month = date.toLocaleDateString('en-GB', { month: 'long' })
    const weekday = date.toLocaleDateString('en-GB', { weekday: 'long' })
    return `${weekday} ${d} ${month}${!alwaysYear && y === new Date().getFullYear() ? '' : ` ${y}`}`
}
