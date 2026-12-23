import { memo, useEffect, useMemo, useRef } from 'react'
import type { BackdropLayer } from '../../shared/types'
import type { Camera } from '../camera'
import { calm } from '../bridge'

const random = (seed: number) => () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296 }
const W = 2400

/** Blocks of a city with a window grid; a window lights up when the work passes its number. */
const Skyline = memo(function Skyline({ layer, progress }: { layer: Extract<BackdropLayer, { kind: 'skyline' }>; progress: number }) {
  const { body, windows } = useMemo(() => {
    const r = random((layer.seed ?? 1) * 7919)
    const H = 400
    let d = `M0 ${H}`, x = 0
    const windows: { x: number; y: number; at: number }[] = []
    while (x < W) {
      const w = 46 + Math.round(r() * 7) * 12, h = 90 + r() * r() * 290
      const top = H - h, roof = r()
      if (roof < 0.2) d += ` L${x} ${top + 18} L${x + w / 2} ${top - 8} L${x + w} ${top + 18}`
      else if (roof < 0.36) d += ` L${x} ${top} L${x + w * 0.42} ${top} L${x + w * 0.42} ${top - 34} L${x + w * 0.48} ${top - 34} L${x + w * 0.48} ${top} L${x + w} ${top}`
      else if (roof < 0.5) d += ` L${x} ${top + 14} Q${x + w / 2} ${top - 26} ${x + w} ${top + 14}`
      else d += ` L${x} ${top} L${x + w} ${top}`
      for (let wy = top + 28; wy < H - 14; wy += 22) for (let wx = x + 11; wx < x + w - 12; wx += 16) if (r() < 0.46) windows.push({ x: wx, y: wy, at: r() })
      x += w
      const gap = r() < 0.25 ? 10 + r() * 26 : 0
      if (gap) { d += ` L${x} ${H - 26} L${x + gap} ${H - 26}`; x += gap }
    }
    return { body: `${d} L${W} ${H} Z`, windows }
  }, [layer.seed])
  const glow = 0.1 + progress * 0.8
  return (
    <svg className="land" viewBox={`0 0 ${W} 400`} preserveAspectRatio="xMidYMax slice" style={{ height: `${layer.height * 100}%` }}>
      <path d={body} fill={layer.color} />
      {layer.lit && windows.map((w, i) => <rect key={i} className="window" x={w.x} y={w.y} width="7" height="10" rx="1" fill={layer.lit} style={{ opacity: w.at < glow ? 0.92 : 0.07 }} />)}
    </svg>
  )
})

function Hills({ layer }: { layer: Extract<BackdropLayer, { kind: 'hills' }> }) {
  const d = useMemo(() => {
    const r = random((layer.seed ?? 1) * 104729)
    let d = 'M0 400 L0 200', x = 0, y = 200
    while (x < W) { const nx = x + 220 + r() * 200, ny = 60 + r() * 200; d += ` C${x + 110} ${y} ${nx - 110} ${ny} ${nx} ${ny}`; x = nx; y = ny }
    return `${d} L${x} 400 Z`
  }, [layer.seed])
  return <svg className="land" viewBox={`0 0 ${W} 400`} preserveAspectRatio="xMidYMax slice" style={{ height: `${layer.height * 100}%` }}><path d={d} fill={layer.color} /></svg>
}

function Stars({ layer }: { layer: Extract<BackdropLayer, { kind: 'stars' }> }) {
  const dots = useMemo(() => { const r = random(31); return Array.from({ length: Math.min(160, layer.count ?? 60) }, () => ({ x: r() * W, y: r() * r() * 620, s: 0.8 + r() * 1.5, o: 0.3 + r() * 0.6 })) }, [layer.count])
  return <svg className="fill" viewBox={`0 0 ${W} 1200`} preserveAspectRatio="xMidYMin slice">{dots.map((s, i) => <circle key={i} cx={s.x} cy={s.y} r={s.s} fill={layer.color ?? '#fff'} opacity={s.o} />)}</svg>
}

function Clouds({ layer }: { layer: Extract<BackdropLayer, { kind: 'clouds' }> }) {
  const r = random(77)
  return <svg className="fill" viewBox={`0 0 ${W} 1200`} preserveAspectRatio="xMidYMin slice">{Array.from({ length: Math.min(10, layer.count ?? 5) }, (_, i) => {
    const x = r() * W, y = (layer.y ?? 0.2) * 1200 + (r() - 0.5) * 220, w = 160 + r() * 260
    return <g key={i} fill={layer.color}><rect x={x} y={y} width={w} height="16" rx="8" /><rect x={x + w * 0.18} y={y - 13} width={w * 0.5} height="16" rx="8" /><rect x={x + w * 0.3} y={y + 13} width={w * 0.6} height="12" rx="6" /></g>
  })}</svg>
}

function Layer({ layer, progress }: { layer: BackdropLayer; progress: number }) {
  switch (layer.kind) {
    case 'sky': return <div className="fill" style={{ background: layer.colors.length === 1 ? layer.colors[0] : `linear-gradient(${layer.angle ?? 180}deg, ${layer.colors.join(', ')})` }} />
    case 'stars': return <Stars layer={layer} />
    case 'sun': return <div className="sun" style={{ left: `${layer.x * 100}%`, top: `${layer.y * 100}%`, width: layer.size, height: layer.size, background: layer.color }} />
    case 'clouds': return <Clouds layer={layer} />
    case 'skyline': return <Skyline layer={layer} progress={progress} />
    case 'hills': return <Hills layer={layer} />
    case 'water': return <div className="water" style={{ height: `${layer.height * 100}%`, background: layer.color }} />
    case 'svg': return <img className="drawn" alt="" src={`data:image/svg+xml;utf8,${encodeURIComponent(layer.svg)}`} style={{ left: `${(layer.x ?? 0) * 100}%`, [layer.foot ? 'bottom' : 'top']: `${(layer.y ?? 0) * 100}%`, width: `${(layer.width ?? 1) * 100}%` }} />
  }
}

/** The world behind the map. Nearer layers move more when the camera moves, and lean a little toward the pointer. */
export function Backdrop({ layers, cam, progress }: { layers: BackdropLayer[]; cam: Camera; progress: number }) {
  const refs = useRef<(HTMLDivElement | null)[]>([])
  useEffect(() => {
    const lean = { x: 0, y: 0, tx: 0, ty: 0 }
    let frame = 0
    const draw = () => {
      const { x, y, k } = cam.view
      layers.forEach((l, i) => {
        const el = refs.current[i], d = l.depth ?? 0
        if (!el || !d) return
        const limit = cam.width * 0.14
        const dx = Math.max(-limit, Math.min(limit, -x * k * d * 0.35)) - lean.x * d * 34
        const dy = Math.max(-40, Math.min(60, -y * k * d * 0.12)) - lean.y * d * 10
        el.style.transform = `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0) scale(${1 + Math.max(0, k - 0.6) * d * 0.12})`
      })
    }
    const ease = () => {
      lean.x += (lean.tx - lean.x) * 0.07; lean.y += (lean.ty - lean.y) * 0.07
      draw()
      frame = Math.abs(lean.tx - lean.x) + Math.abs(lean.ty - lean.y) > 0.002 ? requestAnimationFrame(ease) : 0
    }
    const point = (e: PointerEvent) => { lean.tx = e.clientX / innerWidth - 0.5; lean.ty = e.clientY / innerHeight - 0.5; frame ||= requestAnimationFrame(ease) }
    if (!calm()) addEventListener('pointermove', point, { passive: true })
    const off = cam.on(draw)
    draw()
    return () => { off(); removeEventListener('pointermove', point); cancelAnimationFrame(frame) }
  }, [layers, cam])
  return <div className="backdrop" aria-hidden="true">{layers.map((l, i) => <div key={i} ref={el => { refs.current[i] = el }} className="layer" style={{ opacity: l.opacity ?? 1 }}><Layer layer={l} progress={progress} /></div>)}</div>
}
