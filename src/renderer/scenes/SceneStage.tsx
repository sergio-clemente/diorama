import { useRef } from 'react'
import type { Board, Scene } from '../../shared/types'
import type { Inset } from '../camera'
import { calm } from '../bridge'
import { MapScene } from './MapScene'
import { Bars, Chart, Compare, Handmade, Mockup, Sequence, Tree, useArrive } from './Others'

export interface Opened { scene: string; from?: { x: number; y: number } | undefined }

/** The inside of a step: it opens out of the place the reader pressed. */
export function SceneStage({ board, opened, index, inset, onOpen, onPick, picked, onProblem }: {
  board: Board; opened: Opened; index: number; inset: Inset; onOpen: (o: Opened) => void; onPick: (id: string) => void; picked?: string | undefined; onProblem?: (t: string) => void
}) {
  const ref = useRef<HTMLDivElement>(null)
  useArrive(ref, opened.from, calm())
  const scene: Scene | undefined = board.scenes[opened.scene]
  if (!scene) return null
  const step = scene.steps?.[index]
  const pad = { paddingLeft: inset.left, paddingRight: inset.right, paddingTop: inset.top, paddingBottom: inset.bottom }
  const inner = () => {
    switch (scene.kind) {
      case 'map': case 'flow': return <MapScene scene={scene} step={step} inset={inset} picked={picked} onPick={onPick} onOpen={(s, from) => onOpen({ scene: s, from })} />
      case 'sequence': return <div className="framed" style={pad}><Sequence scene={scene} step={step} index={index} /></div>
      case 'tree': return <div className="framed" style={pad}><Tree scene={scene} step={step} /></div>
      case 'compare': return <div className="framed" style={pad}><Compare scene={scene} /></div>
      case 'timeline': return <div className="framed" style={pad}><Bars scene={scene} step={step} /></div>
      case 'mockup': return <div className="framed" style={pad}><Mockup scene={scene} step={step} /></div>
      case 'chart': return <div className="framed" style={pad}><Chart scene={scene} /></div>
      case 'handmade': return <div className="framed" style={pad}><Handmade scene={scene} board={board.id} index={index} onProblem={onProblem} /></div>
    }
  }
  return <div ref={ref} className="scenestage" data-kind={scene.kind}>{inner()}</div>
}
