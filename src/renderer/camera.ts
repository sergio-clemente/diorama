import { animate } from 'motion'
import { calm } from './bridge'

export interface View { x: number; y: number; k: number }
export interface Box { x: number; y: number; w: number; h: number }
export interface Inset { left: number; right: number; top: number; bottom: number }
export const NO_INSET: Inset = { left: 40, right: 40, top: 70, bottom: 60 }

/** Where the viewer stands: `x`,`y` is the world point at the middle of the window, `k` the zoom. */
export class Camera {
  view: View = { x: 0, y: 0, k: 1 }
  width = 1
  height = 1
  /** False until the person or the agent moved it: a resize may then fit again. */
  touched = false
  moving = false
  private subs = new Set<() => void>()
  private run: { stop: () => void } | undefined
  constructor(readonly min = 0.25, readonly max = 2.6) {}
  on(f: () => void): () => void { this.subs.add(f); return () => this.subs.delete(f) }
  private emit() { this.subs.forEach(f => f()) }
  resize(w: number, h: number) { this.width = w; this.height = h; this.emit() }
  set(v: Partial<View>) { this.view = { ...this.view, ...v, k: Math.min(this.max, Math.max(this.min, v.k ?? this.view.k)) }; this.emit() }
  toScreen(p: { x: number; y: number }) { const { x, y, k } = this.view; return { x: (p.x - x) * k + this.width / 2, y: (p.y - y) * k + this.height / 2 } }
  transform(): string { const { x, y, k } = this.view; return `translate(${this.width / 2 - x * k}px, ${this.height / 2 - y * k}px) scale(${k})` }
  /** The view that frames a box in the free part of the window. */
  frame(b: Box, inset: Inset = NO_INSET, maxK = 1.15): View {
    const w = Math.max(120, this.width - inset.left - inset.right), h = Math.max(120, this.height - inset.top - inset.bottom)
    const k = Math.min(maxK, this.max, Math.max(this.min, Math.min(w / b.w, h / b.h)))
    return { k, x: b.x + b.w / 2 - (inset.left - inset.right) / 2 / k, y: b.y + b.h / 2 - (inset.top - inset.bottom) / 2 / k }
  }
  stop() { this.run?.stop(); this.run = undefined; this.moving = false }
  /** Travels there; a long way is flown a little higher, so the viewer sees where they go. */
  fly(to: View, seconds?: number): Promise<void> {
    this.stop()
    const from = { ...this.view }
    if (calm()) { this.set(to); return Promise.resolve() }
    const far = Math.hypot(to.x - from.x, to.y - from.y) * Math.min(from.k, to.k) / Math.max(1, this.width)
    const lift = Math.min(0.28, far * 0.16)
    const time = seconds ?? Math.min(1.1, 0.5 + far * 0.3)
    return new Promise(done => {
      this.moving = true
      const a = animate(0, 1, {
        duration: time, ease: [0.65, 0, 0.18, 1],
        onUpdate: t => {
          const k = Math.exp(Math.log(from.k) + (Math.log(to.k) - Math.log(from.k)) * t) * (1 - lift * Math.sin(Math.PI * t))
          this.view = { x: from.x + (to.x - from.x) * t, y: from.y + (to.y - from.y) * t, k }
          this.emit()
        },
        onComplete: () => { this.moving = false; this.run = undefined; this.emit(); done() },
      })
      this.run = { stop: () => { a.stop(); done() } }
    })
  }
  zoomAt(px: number, py: number, factor: number) {
    this.stop()
    const { x, y, k } = this.view
    const next = Math.min(this.max, Math.max(this.min, k * factor))
    const wx = x + (px - this.width / 2) / k, wy = y + (py - this.height / 2) / k
    this.touched = true
    this.set({ k: next, x: wx - (px - this.width / 2) / next, y: wy - (py - this.height / 2) / next })
  }
}

/** Drag to pan (it glides on when let go), wheel to zoom. */
export function steer(el: HTMLElement, cam: Camera): () => void {
  let id: number | undefined, last = { x: 0, y: 0, t: 0 }, v = { x: 0, y: 0 }, moved = 0
  const down = (e: PointerEvent) => {
    if (e.button !== 0 && e.button !== 1) return
    if ((e.target as HTMLElement).closest('button, a, input, textarea, iframe, [data-still]')) return
    cam.stop(); id = e.pointerId; moved = 0; v = { x: 0, y: 0 }; last = { x: e.clientX, y: e.clientY, t: e.timeStamp }
  }
  const move = (e: PointerEvent) => {
    if (e.pointerId !== id) return
    const dx = e.clientX - last.x, dy = e.clientY - last.y, dt = Math.max(1, e.timeStamp - last.t)
    moved += Math.abs(dx) + Math.abs(dy)
    if (moved > 4 && !el.hasPointerCapture(e.pointerId)) { el.setPointerCapture(e.pointerId); el.classList.add('grabbing') }
    v = { x: v.x * 0.6 + (dx / dt) * 0.4, y: v.y * 0.6 + (dy / dt) * 0.4 }
    last = { x: e.clientX, y: e.clientY, t: e.timeStamp }
    cam.touched = true
    cam.set({ x: cam.view.x - dx / cam.view.k, y: cam.view.y - dy / cam.view.k })
  }
  const up = (e: PointerEvent) => {
    if (e.pointerId !== id) return
    id = undefined; el.classList.remove('grabbing')
    if (e.timeStamp - last.t < 60 && Math.hypot(v.x, v.y) > 0.25 && !calm()) {
      const { x, y, k } = cam.view
      const s = animate(0, 1, { duration: 0.7, ease: [0.16, 1, 0.3, 1], onUpdate: t => { cam.set({ x: x - (v.x * 190 * t) / k, y: y - (v.y * 190 * t) / k }) } })
      const off = () => { s.stop(); el.removeEventListener('pointerdown', off); el.removeEventListener('wheel', off) }
      el.addEventListener('pointerdown', off); el.addEventListener('wheel', off)
    }
  }
  const wheel = (e: WheelEvent) => {
    if ((e.target as HTMLElement).closest('[data-scroll]')) return
    e.preventDefault()
    const r = el.getBoundingClientRect()
    if (e.shiftKey) { cam.touched = true; cam.set({ x: cam.view.x + (e.deltaY + e.deltaX) / cam.view.k }) }
    else cam.zoomAt(e.clientX - r.left, e.clientY - r.top, Math.exp(-e.deltaY * (e.ctrlKey ? 0.008 : 0.0014)))
  }
  el.addEventListener('pointerdown', down); el.addEventListener('pointermove', move); el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up); el.addEventListener('wheel', wheel, { passive: false })
  return () => { el.removeEventListener('pointerdown', down); el.removeEventListener('pointermove', move); el.removeEventListener('pointerup', up); el.removeEventListener('pointercancel', up); el.removeEventListener('wheel', wheel) }
}
