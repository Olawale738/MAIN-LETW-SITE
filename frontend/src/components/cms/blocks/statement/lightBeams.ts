/**
 * A light moving behind the big words of a section, with beams streaming out
 * between the letters. The words themselves stay ordinary text: this draws only
 * the canvas behind them, and tells the CSS where the light is (--x, --y, --r)
 * so the letters can turn gold around it.
 */

const VERTEX = 'attribute vec2 a;varying vec2 v;void main(){v=vec2(a.x,-a.y)*.5+.5;gl_Position=vec4(a,0.,1.);}'

// T: the words in white on black. R: section size. L: the light. P: where the
// paragraph starts (beams are dimmed there so it stays readable). K: strength.
const FRAGMENT = `precision highp float;
uniform sampler2D T;uniform vec2 R,L;uniform float P,K;varying vec2 v;
float noise(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
void main(){
  vec2 px=v*R,d=L-px;float D=max(R.x,R.y*1.15),dist=length(d)/D;
  vec3 c=mix(vec3(.030,.004,.125),vec3(.070,.006,.285),smoothstep(.95,0.,dist));
  c+=vec3(.045,.02,.17)*exp(-dist*dist*9.)*K;
  // Walk from this point to the light, gathering what the letters let out.
  float j=noise(gl_FragCoord.xy),a=0.,w=1.,g=0.;
  for(int i=0;i<STEPS;i++){
    vec2 q=px+d*((float(i)+j)/float(STEPS)*.94);
    float e=length(L-q)/D,e2=e*e;
    a+=texture2D(T,q/R).r*(exp(-e2*26.)*.86+exp(-e2*4.)*.24)*w;
    g+=w;w*=FALLOFF;
  }
  float r=1.-exp(-a/g*4.3*K);
  r*=mix(1.,.34,smoothstep(P-.10,P+.03,v.y))*smoothstep(0.,.10,v.y);
  c=mix(c,mix(vec3(.15,.07,.58),vec3(.50,.40,1.),smoothstep(.15,.95,r)),r*.92);
  c+=(noise(gl_FragCoord.xy+7.)-.5)/200.;
  gl_FragColor=vec4(c,1.);
}`

const INTRO = 1.7 // seconds for the light to come in
const DRIFT = 24 // seconds to wander across and back
const BUDGET = 8 // ms to draw one picture; above this it is made coarser
const TOO_SLOW = 25 // ms, once coarse; above this the light stays still

interface Gl { ctx: WebGLRenderingContext; at: (name: string) => WebGLUniformLocation | null }

function createGl(canvas: HTMLCanvasElement, steps: number): Gl | null {
    const ctx = canvas.getContext('webgl', { alpha: false, antialias: false, depth: false, powerPreference: 'low-power' })
    if (!ctx || ctx.isContextLost()) return null
    const program = ctx.createProgram()
    const source = FRAGMENT.replace(/STEPS/g, String(steps)).replace('FALLOFF', Math.pow(0.975, 72 / steps).toFixed(4))
    for (const [type, text] of [[ctx.VERTEX_SHADER, VERTEX], [ctx.FRAGMENT_SHADER, source]] as const) {
        const shader = ctx.createShader(type)
        if (!shader) return null
        ctx.shaderSource(shader, text)
        ctx.compileShader(shader)
        ctx.attachShader(program, shader)
    }
    ctx.bindAttribLocation(program, 0, 'a')
    ctx.linkProgram(program)
    if (!ctx.getProgramParameter(program, ctx.LINK_STATUS)) return null
    ctx.useProgram(program)
    ctx.bindBuffer(ctx.ARRAY_BUFFER, ctx.createBuffer())
    ctx.bufferData(ctx.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), ctx.STATIC_DRAW)
    ctx.enableVertexAttribArray(0)
    ctx.vertexAttribPointer(0, 2, ctx.FLOAT, false, 0, 0)
    ctx.bindTexture(ctx.TEXTURE_2D, ctx.createTexture())
    ctx.texParameteri(ctx.TEXTURE_2D, ctx.TEXTURE_WRAP_S, ctx.CLAMP_TO_EDGE)
    ctx.texParameteri(ctx.TEXTURE_2D, ctx.TEXTURE_WRAP_T, ctx.CLAMP_TO_EDGE)
    ctx.texParameteri(ctx.TEXTURE_2D, ctx.TEXTURE_MIN_FILTER, ctx.LINEAR)
    ctx.texParameteri(ctx.TEXTURE_2D, ctx.TEXTURE_MAG_FILTER, ctx.LINEAR)
    return { ctx, at: name => ctx.getUniformLocation(program, name) }
}

/** The visible words, white on black, exactly where the browser put them. */
function drawWords(box: DOMRect, lines: HTMLElement[]): HTMLCanvasElement {
    const picture = document.createElement('canvas')
    const scale = Math.min(1, 1400 / box.width)
    picture.width = Math.round(box.width * scale)
    picture.height = Math.round(box.height * scale)
    const pen = picture.getContext('2d')
    if (!pen) return picture
    pen.scale(scale, scale)
    pen.fillStyle = '#000'
    pen.fillRect(0, 0, box.width, box.height)
    pen.fillStyle = '#fff'
    for (const line of lines) {
        const text = line.firstChild
        if (!(text instanceof Text)) continue
        const style = getComputedStyle(line)
        pen.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`
        const probe = document.createElement('i')
        probe.style.cssText = 'display:inline-block;width:0;height:0'
        line.append(probe)
        const baseline = probe.getBoundingClientRect().bottom - box.top
        probe.remove()
        // Letter by letter, because not every browser can space canvas text.
        const range = document.createRange()
        for (let i = 0; i < text.length; i++) {
            range.setStart(text, i)
            range.setEnd(text, i + 1)
            pen.fillText(text.data[i], range.getBoundingClientRect().left - box.left, baseline)
        }
    }
    return picture
}

/** Starts the light. `still` draws it once, without movement. Returns a stop function. */
export function lightBeams(section: HTMLElement, canvas: HTMLCanvasElement, still: boolean): () => void {
    let gl: Gl | null = null
    let width = 0, height = 0, coarseness = 1
    let frame = 0, last = 0, age = 0
    let x = 0, y = 0
    let near = false, started = false, visible = false, frozen = still, ended = false
    let pointer: { x: number; y: number } | null = null
    let timer: ReturnType<typeof setTimeout> | undefined

    const rest = () => (width < 640 ? { x: 0.62, y: 0.36 } : { x: 0.4, y: 0.36 })
    const wander = (t: number) => {
        const from = width < 640 ? 0.22 : 0.3, to = 1 - from + (width < 640 ? 0 : 0.1), turn = (t / DRIFT) * Math.PI * 2
        return { x: from + (to - from) * (0.5 - 0.5 * Math.cos(turn)), y: 0.36 + 0.05 * Math.sin(turn * 2) }
    }

    const draw = (px: number, py: number, strength: number) => {
        if (!gl) return
        x = px
        y = py
        gl.ctx.uniform2f(gl.at('L'), x * width, y * height)
        gl.ctx.uniform1f(gl.at('K'), strength)
        gl.ctx.drawArrays(gl.ctx.TRIANGLES, 0, 3)
        section.style.setProperty('--x', String(x * width))
        section.style.setProperty('--y', String(y * height))
    }

    const redraw = () => {
        if (frozen) draw(rest().x, rest().y, 1)
        else if (!started) draw(-0.18, 0.36, 0)
        else draw(x, y, Math.min(1, age / INTRO))
    }

    const setSize = () => {
        if (!gl) return
        // Beams are soft, so a small picture stretched to fit looks the same.
        const scale = Math.min(1, Math.sqrt(220_000 / (width * height))) * coarseness
        canvas.width = Math.max(1, Math.round(width * scale))
        canvas.height = Math.max(1, Math.round(height * scale))
        gl.ctx.viewport(0, 0, canvas.width, canvas.height)
    }

    const measure = () => {
        const box = section.getBoundingClientRect()
        if (!gl || !box.width || !box.height) return
        width = box.width
        height = box.height
        setSize()
        const lines = [...section.querySelectorAll<HTMLElement>('[data-words]')].filter(line => line.offsetParent)
        for (const line of lines) {
            const at = line.getBoundingClientRect()
            line.style.setProperty('--ox', String(at.left - box.left))
            line.style.setProperty('--oy', String(at.top - box.top))
        }
        section.style.setProperty('--r', String(0.62 * Math.max(width, height * 1.15)))
        gl.ctx.texImage2D(gl.ctx.TEXTURE_2D, 0, gl.ctx.RGBA, gl.ctx.RGBA, gl.ctx.UNSIGNED_BYTE, drawWords(box, lines))
        const paragraph = section.querySelector('p')
        gl.ctx.uniform2f(gl.at('R'), width, height)
        gl.ctx.uniform1f(gl.at('P'), paragraph ? (paragraph.getBoundingClientRect().top - box.top) / height : 1.2)
        redraw()
    }

    // Time the drawing on this very device, so that a slow one gets a coarser
    // picture or, if even that is too much, a light that does not move.
    const suitDevice = () => {
        if (!gl || frozen) return
        const pixel = new Uint8Array(4)
        let cost = Infinity
        for (let i = 0; i < 4; i++) {
            const from = performance.now()
            gl.ctx.drawArrays(gl.ctx.TRIANGLES, 0, 3)
            gl.ctx.readPixels(0, 0, 1, 1, gl.ctx.RGBA, gl.ctx.UNSIGNED_BYTE, pixel) // waits for the drawing to finish
            cost = Math.min(cost, performance.now() - from)
        }
        if (cost <= BUDGET) return
        coarseness = Math.max(0.45, Math.sqrt(BUDGET / cost))
        frozen = cost * coarseness * coarseness > TOO_SLOW
        setSize()
        redraw()
    }

    const tick = (now: number) => {
        frame = 0
        if (!visible || frozen || ended) return
        frame = requestAnimationFrame(tick)
        const gap = now - last
        // The slow wander needs only half the frames, which spares the battery.
        if (age > INTRO && !pointer && gap < 30) return
        last = now
        const step = Math.min(gap / 1000, 0.05)
        age += step
        if (age < INTRO) {
            const eased = 1 - Math.pow(1 - age / INTRO, 3)
            draw(-0.18 + (wander(0).x + 0.18) * eased, 0.36, eased)
            return
        }
        const goal = pointer ?? wander(age - INTRO)
        const pull = 1 - Math.exp(-step * 3.5)
        draw(x + (goal.x - x) * pull, y + (goal.y - y) * pull, 1)
    }

    const run = () => {
        if (frame || !visible || !started || frozen || !gl) return
        last = performance.now()
        frame = requestAnimationFrame(tick)
    }

    const prepare = () => {
        gl = createGl(canvas, window.innerWidth < 640 ? 48 : 72)
        if (!gl) return
        measure()
        suitDevice()
        section.dataset.lit = ''
        run()
    }

    const onPointer = (e: PointerEvent) => {
        if (e.pointerType !== 'mouse') return
        const box = section.getBoundingClientRect()
        pointer = { x: (e.clientX - box.left) / box.width, y: (e.clientY - box.top) / box.height }
    }
    const onLeave = () => { pointer = null }
    const onLost = (e: Event) => {
        e.preventDefault()
        cancelAnimationFrame(frame)
        frame = 0
        gl = null
        delete section.dataset.lit
    }

    const soon = new IntersectionObserver(entries => {
        if (near || !entries.some(e => e.isIntersecting)) return
        near = true
        soon.disconnect()
        document.fonts.ready.then(() => { if (!ended) prepare() })
    }, { rootMargin: '400px 0px' })
    const seen = new IntersectionObserver(([entry]) => {
        visible = entry.isIntersecting
        if (entry.intersectionRatio >= 0.25) started = true
        run()
    }, { threshold: [0, 0.25] })
    const resized = new ResizeObserver(() => {
        clearTimeout(timer)
        timer = setTimeout(measure, 120)
    })

    soon.observe(section)
    seen.observe(section)
    resized.observe(section)
    section.addEventListener('pointermove', onPointer)
    section.addEventListener('pointerleave', onLeave)
    canvas.addEventListener('webglcontextlost', onLost)
    canvas.addEventListener('webglcontextrestored', prepare)

    return () => {
        ended = true
        cancelAnimationFrame(frame)
        clearTimeout(timer)
        soon.disconnect()
        seen.disconnect()
        resized.disconnect()
        section.removeEventListener('pointermove', onPointer)
        section.removeEventListener('pointerleave', onLeave)
        canvas.removeEventListener('webglcontextlost', onLost)
        canvas.removeEventListener('webglcontextrestored', prepare)
        delete section.dataset.lit
    }
}
