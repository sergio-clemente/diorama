import { useState } from 'react'
import type { Board, Snapshot } from '../../shared/types'
import { act } from '../bridge'
import { useWords } from '../strings'
import { NameField } from './Editable'
import { Menu } from './Menu'
import { Icon } from './icons'

const stripes = (colors: string[]) => ({ background: `linear-gradient(180deg, ${colors.slice(0, 3).length > 1 ? colors.slice(0, 3).join(', ') : `${colors[0]}, ${colors[0]}`})` })
function Items({ snap, board, journey, close }: { snap: Snapshot; board: Board; journey: string | undefined; close: () => void }) {
  const t = useWords(), [naming, setNaming] = useState(false)
  const save = (as: 'png' | 'pdf' | 'html') => () => { close(); act({ type: 'export', as, ...(journey ? { journey } : {}) }) }
  return <>
    {board.nodes.length > 0 && <><h3>{t.saveAs}</h3>
      <button className="menuitem" onClick={save('png')}><Icon name="picture" size={17} />{t.asPicture}</button>
      <button className="menuitem" onClick={save('pdf')}><Icon name="page" size={17} />{t.asPdf}</button>
      <button className="menuitem" onClick={save('html')}><Icon name="save" size={17} />{t.asPage}</button></>}
    <h3>{t.sound}</h3>
    {(['voice', 'sounds'] as const).map(k => <button key={k} className="menuitem" role="switch" aria-checked={snap.settings[k]} onClick={() => act({ type: 'setting', set: { [k]: !snap.settings[k] } })}><Icon name={k === 'voice' ? 'voice' : 'note'} size={17} />{t[k]}<i className="switch" /></button>)}
    <h3>{t.looks}</h3>
    {naming ? <div className="menuitem"><NameField value={board.look.name} max={40} label={t.lookName} onSave={name => act({ type: 'look', do: 'save', name })} onDone={close} always /></div>
      : <button className="menuitem" onClick={() => setNaming(true)}><Icon name="keep" size={17} />{t.saveLook}…</button>}
    {snap.looks.map(l => <div key={l.name} className="menurow">
      <button className="menuitem" disabled={board.isExample} title={board.isExample ? t.notOnExample : undefined} onClick={() => { act({ type: 'look', do: 'use', name: l.name }); close() }}><span className="swatch small" style={stripes(l.colors)}>{l.colors.slice(-3).map((c, i) => <i key={i} style={{ background: c }} />)}</span>{l.name}</button>
      <button className="iconbutton small" aria-label={`${t.remove}: ${l.name}`} title={t.remove} onClick={() => act({ type: 'look', do: 'drop', name: l.name })}><Icon name="bin" size={16} /></button>
    </div>)}
  </>
}
/** What the person does with the board as a whole. */
export const BoardMenu = ({ snap, board, journey }: { snap: Snapshot; board: Board; journey: string | undefined }) => {
  const t = useWords()
  return <Menu label={t.boardMenu} icon="dots">{close => <Items snap={snap} board={board} journey={journey} close={close} />}</Menu>
}
