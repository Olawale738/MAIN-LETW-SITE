/** A town on a hillside at night. One window is lit at first, then its homes light
 *  up one after another, and in the end the sun rises. */

type Point = [x: number, y: number]
type Box = [x: number, y: number, w: number, h: number]
type Context = CanvasRenderingContext2D

interface Home { x: number; y: number; w: number; h: number; roof: number; scale: number; hipped: boolean; windows: Box[]; door?: number }
interface Plant { x: number; y: number; scale: number; palm: boolean }
/** Homes that stand side by side. `depth` is 0 for the farthest and 1 for the nearest. */
interface Row { depth: number; scale: number; ground: (x: number) => number; homes: Home[]; plants: Plant[] }
/** `at` says when it comes on, from 0 to 1. The first one is always on. */
interface Light { box: Box; scale: number; depth: number; at: number; first: boolean }
interface FarLight { x: number; y: number; size: number; at: number }

const ROWS = 8
const MOST_PIXELS = 5_000_000

/** The same numbers every time, so the town never changes. */
function dice(seed: number) {
    return () => {
        seed = (seed + 0x6d2b79f5) | 0
        let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296
    }
}

const ease = (from: number, to: number, value: number) => {
    const t = Math.min(1, Math.max(0, (value - from) / (to - from)))
    return t * t * (3 - 2 * t)
}

const blend = (from: string, to: string, amount: number) => {
    const parts = (hex: string) => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16))
    const end = parts(to)
    return `rgb(${parts(from).map((v, i) => Math.round(v + (end[i] - v) * amount)).join(',')})`
}

function sheet(width: number, height: number, density: number): [HTMLCanvasElement, Context] {
    const canvas = document.createElement('canvas')
    canvas.width = Math.max(1, Math.round(width * density))
    canvas.height = Math.max(1, Math.round(height * density))
    const ctx = canvas.getContext('2d')!
    ctx.scale(density, density)
    return [canvas, ctx]
}

function glow() {
    const [canvas, ctx] = sheet(128, 128, 1)
    const light = ctx.createRadialGradient(64, 64, 0, 64, 64, 64)
    light.addColorStop(0, 'rgba(255,206,96,.95)')
    light.addColorStop(0.18, 'rgba(255,184,52,.42)')
    light.addColorStop(0.5, 'rgba(255,160,30,.11)')
    light.addColorStop(1, 'rgba(255,150,20,0)')
    ctx.fillStyle = light
    ctx.fillRect(0, 0, 128, 128)
    return canvas
}

/** Where everything stands, for a picture of this size. */
function plan(W: number, H: number) {
    const roll = dice(77)
    const wide = W > 760
    const unit = Math.min(1.25, Math.max(0.62, W / 1366))
    const horizon = H * (wide ? 0.635 : H < 700 ? 0.72 : 0.68)
    const top = W * (wide ? 0.66 : 0.56)
    const hill = (x: number) => Math.exp(-(((x - top) / (W * (wide ? 0.3 : 0.42))) ** 2))

    const stars: Point[] = Array.from({ length: Math.round((W * H) / 6500) }, () => [roll() * W, roll() ** 1.5 * horizon * 0.95])

    const rows: Row[] = Array.from({ length: ROWS }, (_, i) => {
        const depth = i / (ROWS - 1)
        const scale = (0.3 + depth ** 1.7 * 2.35) * unit
        const base = horizon + H * 0.035 + depth ** 1.35 * (H * 0.97 - horizon)
        const rise = (1 - depth * 0.88) * H * (wide ? 0.185 : 0.12)
        const ground = (x: number) => base - hill(x) * rise + Math.sin((x * 0.006) / scale + i * 2) * 3 * scale
        const homes: Home[] = []
        const plants: Plant[] = []
        let x = (roll() * 40 - 60) * scale
        while (x < W + 60 * scale) {
            const kind = roll()
            if (i && kind < 0.13) {
                plants.push({ x: x + 14 * scale, y: ground(x + 14 * scale) + 3 * scale, scale: scale * (0.8 + roll() * 0.5), palm: kind < 0.05 })
                x += (20 + roll() * 14) * scale
                continue
            }
            homes.push(home(x, scale, ground, roll))
            x += homes[homes.length - 1].w + (2 + roll() * 13 + (roll() < 0.12 ? 22 : 0)) * scale
        }
        return { depth, scale, ground, homes, plants }
    })

    /** Is this spot behind something that stands nearer to us? */
    const hidden = (row: number, x: number, y: number) => rows.slice(row + 1).some(r =>
        y > r.ground(x) + 2 * r.scale
        || r.homes.some(h => x > h.x - 3 * h.scale && x < h.x + h.w + 3 * h.scale && y > h.y - h.h - h.roof * 0.7)
        || r.plants.some(p => !p.palm && Math.abs(x - p.x) < 10 * p.scale && y > p.y - 30 * p.scale))
    const middle = (box: Box): Point => [box[0] + box[2] / 2, box[1] + box[3] / 2]

    const lights: Light[] = rows.flatMap((r, row) => r.homes.flatMap(h => {
        const empty = roll() < 0.16
        return h.windows
            .filter(box => !(roll() < 0.3) && !empty && !hidden(row, ...middle(box)))
            .map(box => ({ box, scale: h.scale, depth: r.depth, at: roll() * 0.3, first: false }))
    }))

    // The story starts at the window nearest to this spot. The rest follow, near ones first.
    const start: Point = [W * (wide ? 0.68 : 0.47), horizon + (H - horizon) * 0.32]
    const away = (box: Box, [x, y]: Point) => Math.hypot((middle(box)[0] - x) / W, ((middle(box)[1] - y) / H) * 1.15)
    const first = lights.reduce((best, light) => (away(light.box, start) < away(best.box, start) ? light : best), lights[0])
    if (first) {
        first.first = true
        const place = middle(first.box)
        lights.forEach(light => { light.at += away(light.box, place) * 1.05 })
        lights.filter(light => !light.first).sort((a, b) => a.at - b.at)
            .forEach((light, i, all) => { light.at = 0.03 + 0.95 * Math.sqrt((i + 1) / all.length) })
    }

    // Other towns, far away on the plain.
    const far: FarLight[] = []
    for (let i = 0; i < W * 0.5; i++) {
        const near = roll() ** 2
        const x = roll() * W
        const y = horizon + H * (0.004 + near * 0.032)
        const at = 0.6 + roll() * 0.36
        if (y < rows[0].ground(x) - 9 * rows[0].scale) far.push({ x, y, size: 0.5 + near * 1.1, at })
    }

    return { W, H, wide, unit, horizon, top, stars, rows, lights, far }
}
type Plan = ReturnType<typeof plan>

function home(x: number, s: number, ground: Row['ground'], roll: () => number): Home {
    const w = (34 + roll() * 34) * s
    const twoFloors = roll() < 0.24
    const h = (twoFloors ? 35 : 19 + roll() * 5) * s
    const y = Math.max(ground(x), ground(x + w)) + 2 * s
    const made: Home = { x, y, w, h, roof: (9 + roll() * 6) * s, scale: s, hipped: roll() < 0.65, windows: [] }
    const add = (across: number, width: number, height: number, floor = 0) =>
        made.windows.push([x + w * across - (width * s) / 2, y - h + (5.5 + floor * 16) * s, width * s, height * s])
    const door = (across: number) => { made.door = x + w * across }

    const kind = roll()
    if (twoFloors) {
        const across = w > 50 * s ? 4 : 3
        for (let i = 1; i <= across; i++) {
            add(i / (across + 1), 5.4, 7.4)
            if (i === 2) door(i / (across + 1))
            else add(i / (across + 1), 5.4, 7.4, 1)
        }
    } else if (w < 42 * s) {
        if (kind < 0.5) { add(0.3, 7, 7); door(0.7) } else add(0.5, 11, 7)
    } else if (kind < 0.34) { add(0.2, 7, 7.4); door(0.45); add(0.74, 11.5, 7.4) }
    else if (kind < 0.67) { add(0.2, 6, 7.4); add(0.42, 6, 7.4); door(0.74) }
    else { add(0.27, 12, 7.4); door(0.6); add(0.83, 5.6, 7.4) }
    return made
}

/** The whole town without its lights, by night or at sunrise. */
function paint(town: Plan, density: number, dawn: boolean) {
    const { W, H, wide, horizon, rows } = town
    const [canvas, ctx] = sheet(W, H, density)
    const fade = (box: [number, number, number, number], stops: [number, string][]) => {
        const paintwork = ctx.createLinearGradient(...box)
        stops.forEach(([at, colour]) => paintwork.addColorStop(at, colour))
        return paintwork
    }

    ctx.fillStyle = fade([0, 0, 0, horizon + H * 0.04], dawn
        ? [[0, '#160855'], [0.42, '#33166f'], [0.68, '#6d2f7c'], [0.83, '#c25f6d'], [0.93, '#f49a55'], [1, '#ffd694']]
        : [[0, '#050018'], [0.45, '#0d0140'], [0.8, '#1d0a66'], [1, '#33197f']])
    ctx.fillRect(0, 0, W, H)

    if (dawn) {
        const x = W * (wide ? 0.4 : 0.24)
        const sun = ctx.createRadialGradient(x, horizon, 0, x, horizon, H * 0.42)
        sun.addColorStop(0, 'rgba(255,240,196,.95)')
        sun.addColorStop(0.12, 'rgba(255,214,130,.6)')
        sun.addColorStop(0.42, 'rgba(255,160,90,.17)')
        sun.addColorStop(1, 'rgba(255,140,80,0)')
        ctx.fillStyle = sun
        ctx.fillRect(0, 0, W, H)
    } else {
        ctx.fillStyle = '#fff'
        town.stars.forEach(([x, y], i) => {
            ctx.globalAlpha = 0.2 + (i % 7) * 0.09
            const size = 0.4 + (i % 5) * 0.26
            ctx.fillRect(x, y, size, size)
        })
        ctx.globalAlpha = 1
    }

    // Low hills, and the plain in front of them.
    ctx.fillStyle = dawn ? '#c9797a' : '#25116f'
    ctx.beginPath()
    ctx.moveTo(0, H)
    for (let x = 0; x <= W + 8; x += 8) ctx.lineTo(x, horizon - H * (0.027 + 0.025 * Math.sin((x / W) * 9 + 1) + 0.0175 * Math.sin((x / W) * 24.3 + 3)))
    ctx.lineTo(W, H)
    ctx.fill()
    ctx.fillStyle = fade([0, horizon, 0, horizon + H * 0.08], dawn ? [[0, '#b9697a'], [1, '#7d4377']] : [[0, '#1e0d62'], [1, '#160750']])
    ctx.fillRect(0, horizon, W, H)

    rock(town, ctx, dawn, fade)

    rows.forEach((row, i) => {
        const near = row.depth ** (dawn ? 0.7 : 0.75)
        const tone = (dawnFar: string, dawnNear: string, nightFar: string, nightNear: string) =>
            dawn ? blend(dawnFar, dawnNear, near) : blend(nightFar, nightNear, near)
        const soil = tone('#6d3a74', '#170848', '#1a0958', '#050018')
        ctx.fillStyle = soil
        ctx.beginPath()
        ctx.moveTo(0, H)
        for (let x = 0; x <= W + 6; x += 6) ctx.lineTo(x, row.ground(x))
        ctx.lineTo(W, H)
        ctx.fill()

        row.plants.forEach(plant => drawPlant(ctx, plant, soil))
        const colours = {
            wall: tone('#7d4377', '#1b0a4e', '#1f0d62', '#07011f'),
            roof: tone('#955079', '#2a1163', '#29147a', '#0e0333'),
            edge: dawn ? `rgba(255,196,130,${0.5 - 0.18 * row.depth})` : `rgba(140,120,235,${0.24 - 0.08 * row.depth})`,
            hollow: dawn ? 'rgba(20,6,60,.42)' : 'rgba(3,0,16,.5)',
        }
        row.homes.forEach(h => drawHome(ctx, h, colours))

        // Evening mist between this row and the next.
        if (i < rows.length - 1) {
            const mist = dawn ? '255,190,140' : '96,70,200'
            const thick = (1 - row.depth) * (dawn ? 0.1 : 0.055)
            ctx.fillStyle = fade([0, horizon - H * 0.2, 0, H], [[0, `rgba(${mist},0)`], [0.42, `rgba(${mist},${thick})`], [1, `rgba(${mist},0)`]])
            ctx.fillRect(0, horizon - H * 0.2, W, H)
        }
    })
    return canvas
}

/** A great bare rock behind the town, like the ones around Abuja. */
function rock({ W, H, wide, unit, horizon, top }: Plan, ctx: Context, dawn: boolean, fade: (box: Box, stops: [number, string][]) => CanvasGradient) {
    const width = W * (wide ? 0.235 : 0.42)
    const height = H * (wide ? 0.3 : 0.19)
    const x0 = top + W * (wide ? 0.055 : 0.1)
    const y0 = horizon - H * 0.02
    const at = (x: number, y: number): Point => [x0 + x * width, y0 - y * height]
    ctx.save()
    ctx.beginPath()
    ctx.moveTo(...at(-1.5, -0.3))
    const outline: [Point, Point, Point][] = [
        [[-1.2, -0.1], [-1.08, 0.05], [-1, 0.24]], [[-0.93, 0.5], [-0.84, 0.74], [-0.62, 0.84]],
        [[-0.44, 0.93], [-0.2, 0.9], [-0.02, 0.98]], [[0.18, 1.06], [0.4, 1], [0.54, 0.9]],
        [[0.72, 0.78], [0.76, 0.56], [0.86, 0.36]], [[0.95, 0.16], [1.12, 0], [1.5, -0.3]],
    ]
    outline.forEach(([a, b, c]) => ctx.bezierCurveTo(...at(...a), ...at(...b), ...at(...c)))
    ctx.closePath()
    ctx.fillStyle = fade([x0 - width, 0, x0 + width, 0], dawn ? [[0, '#a45a78'], [0.4, '#743a77'], [1, '#4a2470']] : [[0, '#1c0a5c'], [0.45, '#170753'], [1, '#120447']])
    ctx.fill()
    ctx.clip()

    const roll = dice(5)
    ctx.lineCap = 'round'
    for (let i = 0; i < 90; i++) {
        const x = x0 - width + roll() * width * 2
        const y = y0 - height * (1.02 - roll() * 0.55)
        const bright = roll() < 0.5
        const colour = dawn ? (bright ? '255,196,150' : '50,18,84') : bright ? '132,112,226' : '4,0,20'
        const strength = 0.04 + roll() * (dawn ? 0.1 : 0.07)
        ctx.strokeStyle = fade([0, y, 0, y + height * (0.5 + roll() * 0.4)], [[0, `rgba(${colour},0)`], [0.35, `rgba(${colour},${strength})`], [1, `rgba(${colour},0)`]])
        ctx.lineWidth = (1 + roll() * 7) * unit
        ctx.beginPath()
        ctx.moveTo(x, y)
        ctx.bezierCurveTo(x + (roll() - 0.5) * 16, y + height * 0.25, x + (x - x0) * 0.08 + (roll() - 0.5) * 22, y + height * 0.5, x + (x - x0) * 0.2 + (roll() - 0.5) * 20, y0 + 20)
        ctx.stroke()
    }
    ctx.restore()
}

function drawPlant(ctx: Context, { x, y, scale: s, palm }: Plant, colour: string) {
    if (!palm) {
        ctx.fillStyle = colour
        ctx.fillRect(x - 1.2 * s, y - 12 * s, 2.4 * s, 12 * s)
        for (const [dx, dy, size] of [[0, -19, 9], [-7, -15, 6.5], [7, -15, 6.5], [2, -24, 6]]) {
            ctx.beginPath()
            ctx.arc(x + dx * s, y + dy * s, size * s, 0, Math.PI * 2)
            ctx.fill()
        }
        return
    }
    const [cx, cy, leaf] = [x + 5 * s, y - 37 * s, 17 * s]
    ctx.strokeStyle = colour
    ctx.lineCap = 'round'
    ctx.lineWidth = 2.1 * s
    ctx.beginPath()
    ctx.moveTo(x, y)
    ctx.quadraticCurveTo(x + 2 * s, y - 20 * s, cx, cy)
    ctx.stroke()
    ctx.lineWidth = 1.9 * s
    for (let i = 0; i < 9; i++) {
        const [across, up] = [Math.cos((-Math.PI * i) / 8) * leaf, Math.sin((-Math.PI * i) / 8) * leaf]
        ctx.beginPath()
        ctx.moveTo(cx, cy)
        ctx.quadraticCurveTo(cx + across * 0.6, cy + up * 0.75 - 3 * s, cx + across, cy + up * 0.42 + 6 * s)
        ctx.stroke()
    }
}

function drawHome(ctx: Context, h: Home, colours: { wall: string; roof: string; edge: string; hollow: string }) {
    const s = h.scale
    ctx.fillStyle = colours.wall
    ctx.fillRect(h.x, h.y - h.h, h.w, h.h + 3 * s)

    const eaves = h.y - h.h + 0.6 * s
    const inset = h.hipped ? Math.min(h.w * 0.24, h.roof * 1.5) : h.w * 0.5
    ctx.beginPath()
    ctx.moveTo(h.x - 3.4 * s, eaves)
    ctx.lineTo(h.x + inset, eaves - h.roof)
    ctx.lineTo(h.x + h.w - inset, eaves - h.roof)
    const lit = new Path2D()
    lit.moveTo(h.x - 3.4 * s, eaves)
    lit.lineTo(h.x + inset, eaves - h.roof)
    lit.lineTo(h.x + h.w - inset, eaves - h.roof)
    ctx.lineTo(h.x + h.w + 3.4 * s, eaves)
    ctx.closePath()
    ctx.fillStyle = colours.roof
    ctx.fill()
    ctx.strokeStyle = colours.edge
    ctx.lineWidth = Math.max(0.6, 0.7 * s)
    ctx.stroke(lit)

    ctx.fillStyle = colours.hollow
    h.windows.forEach(box => ctx.fillRect(...box))
    if (h.door) ctx.fillRect(h.door - 3.2 * s, h.y - 12.5 * s, 6.4 * s, 13 * s)
}

export interface Town {
    /** How many homes are lit and how far the sun is up, both from 0 to 1. */
    show: (lit: number, dawn: number) => void
    stop: () => void
}

export function makeTown(canvas: HTMLCanvasElement): Town {
    const ctx = canvas.getContext('2d')!
    const halo = glow()
    const still = matchMedia('(prefers-reduced-motion: reduce)')
    let town: Plan, density = 1, night: HTMLCanvasElement, morning: HTMLCanvasElement | undefined
    let now = { lit: 0, dawn: 0 }, goal = now, frame = 0, wait = 0

    const build = () => {
        const { clientWidth: W, clientHeight: H } = canvas
        density = Math.min(devicePixelRatio || 1, 2, Math.sqrt(MOST_PIXELS / Math.max(1, W * H)))
        canvas.width = Math.round(W * density)
        canvas.height = Math.round(H * density)
        town = plan(W, H)
        night = paint(town, density, false)
        morning = undefined
    }

    const draw = () => {
        const { W, H } = town
        const { lit, dawn } = now
        ctx.setTransform(density, 0, 0, density, 0, 0)
        ctx.globalAlpha = 1
        ctx.drawImage(night, 0, 0, W, H)
        if (dawn > 0) {
            morning ??= paint(town, density, true)
            ctx.globalAlpha = dawn
            ctx.drawImage(morning, 0, 0, W, H)
        }

        const strength = (light: { at: number; first?: boolean }) => (light.first ? 1 : ease(light.at - 0.012, light.at + 0.03, lit))
        const shine = (x: number, y: number, size: number, alpha: number) => {
            ctx.globalAlpha = alpha
            ctx.drawImage(halo, x - size, y - size, size * 2, size * 2)
        }
        ctx.globalCompositeOperation = 'lighter'
        ctx.fillStyle = '#ffd877'
        town.far.forEach(({ x, y, size, at }) => {
            const alpha = strength({ at }) * (1 - dawn * 0.75) * 0.8
            if (alpha < 0.01) return
            shine(x, y, size * 5, alpha)
            ctx.fillRect(x - size / 2, y - size / 2, size, size)
        })
        const on = town.lights.filter(light => strength(light) > 0.01)
        on.forEach(light => {
            const [x, y, w, h] = light.box
            const size = light.first ? 86 - 50 * ease(0, 0.5, lit) : 21 + 7 * (1 - light.depth)
            shine(x + w / 2, y + h / 2, size * light.scale, strength(light) * (1 - dawn * 0.5) * (light.first ? 1 : 0.62))
        })
        ctx.globalCompositeOperation = 'source-over'
        on.forEach(light => {
            const [x, y, w, h] = light.box
            const s = light.scale
            ctx.globalAlpha = strength(light)
            ctx.fillStyle = '#ffd06a'
            ctx.fillRect(x, y, w, h)
            if (s < 1.1) return
            ctx.fillStyle = '#fff0bf'
            ctx.fillRect(x + w * 0.12, y + h * 0.12, w * 0.76, h * 0.5)
            ctx.fillStyle = 'rgba(60,24,10,.72)'
            ctx.fillRect(x + w / 2 - 0.4 * s, y, 0.8 * s, h)
            ctx.fillRect(x, y + h * 0.42, w, 0.7 * s)
        })
        ctx.globalAlpha = 1
    }

    const step = () => {
        frame = 0
        const lit = goal.lit - now.lit
        const dawn = goal.dawn - now.dawn
        if (Math.abs(lit) < 0.004 && Math.abs(dawn) < 0.004) now = goal
        else {
            now = {
                lit: now.lit + Math.sign(lit) * Math.min(Math.abs(lit), Math.max(0.0035, Math.abs(lit) * 0.035)),
                dawn: now.dawn + dawn * 0.045,
            }
            frame = requestAnimationFrame(step)
        }
        draw()
    }

    build()
    draw()
    const resized = new ResizeObserver(() => {
        clearTimeout(wait)
        wait = window.setTimeout(() => {
            if (!canvas.clientWidth || (canvas.clientWidth === town.W && canvas.clientHeight === town.H)) return
            build()
            draw()
        }, 150)
    })
    resized.observe(canvas)

    return {
        show(lit, dawn) {
            goal = { lit, dawn }
            if (still.matches) { now = goal; draw() }
            else if (!frame) frame = requestAnimationFrame(step)
            // The morning takes a moment to paint: do it while the reader is still on the last chapters.
            if (lit > 0.5 && !morning) window.setTimeout(() => { morning ??= paint(town, density, true) }, 200)
        },
        stop() {
            cancelAnimationFrame(frame)
            clearTimeout(wait)
            resized.disconnect()
        },
    }
}
