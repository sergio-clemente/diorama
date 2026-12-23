import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import type { Board } from '../../shared/types'
import { act } from '../bridge'
import { useWords } from '../strings'

/**
 * What Claude waits for. It lives in a closed shadow root with its own styles: whatever the agent does to the rest of
 * the interface, it can neither hide this card, nor change its words, nor press its buttons.
 */
const CSS = `
:host{all:initial!important;position:fixed!important;z-index:2147483000!important;top:60px!important;left:50%!important;transform:translateX(-50%)!important;width:min(520px,calc(100vw - 32px))!important;display:block!important;visibility:visible!important;opacity:1!important;pointer-events:auto!important;clip-path:none!important;filter:none!important}
*{box-sizing:border-box;font-family:'Hanken Grotesk Variable',system-ui,sans-serif}
.card{background:#fff;color:#1b2350;border-radius:16px;padding:18px 20px 16px;box-shadow:0 18px 50px -12px rgba(10,14,40,.5);transition:transform .32s cubic-bezier(.22,1,.36,1),opacity .2s;max-height:60vh;overflow:auto}
@starting-style{.card{transform:translateY(-14px);opacity:0}}
h2{font-size:13px;font-weight:600;margin:0 0 4px;color:#5a6285}
p{font-size:17px;line-height:1.4;font-weight:600;margin:0 0 14px;text-wrap:pretty;white-space:pre-line}
.row{display:flex;flex-wrap:wrap;gap:8px}
button{font-size:14px;font-weight:600;padding:9px 15px;border-radius:10px;border:0;background:#e7eaf5;color:#1b2350;cursor:pointer;transition:transform .14s ease-out,background-color .14s}
button:hover{background:#d8ddf0}button:active{transform:scale(.97)}
button.main{background:#1b2350;color:#fff}button.main:hover{background:#2c3876}
button:focus-visible,input:focus-visible{outline:3px solid #ffb938;outline-offset:2px}
form{display:flex;gap:8px;margin-top:10px}
input{flex:1;min-width:0;font-size:14px;padding:9px 12px;border-radius:10px;border:1.5px solid #c3c9e0;color:#1b2350;background:#fff}
input::placeholder{color:#5a6285}
@media (prefers-reduced-motion:reduce){.card,button{transition:opacity .2s}}`

export function Asks({ board }: { board: Board }) {
  const host = useRef<HTMLDivElement>(null)
  const [root, setRoot] = useState<ShadowRoot>()
  const [text, setText] = useState('')
  const t = useWords()
  const ask = board.asks.find(a => a.answer === undefined)
  useEffect(() => { if (host.current && !root) setRoot(host.current.attachShadow({ mode: 'closed' })) }, [root])
  useEffect(() => setText(''), [ask?.id])
  const say = (answer: string) => { if (ask && answer.trim()) act({ type: 'feedback', kind: 'answer', ask: ask.id, text: answer.trim() }) }
  return (
    <div ref={host}>
      {root && createPortal(ask ? <>
        <style>{CSS}</style>
        <section className="card" key={ask.id} role="dialog" aria-label={t.needsYou}>
          <h2>{t.needsYou}</h2><p>{ask.text}</p>
          <div className="row">
            {ask.kind === 'approval' && <button className="main" onClick={() => say(t.approve)}>{t.approve}</button>}
            {ask.options.map((o, i) => <button key={o} className={ask.kind === 'question' && i === 0 ? 'main' : ''} onClick={() => say(o)}>{o}</button>)}
          </div>
          <form onSubmit={e => { e.preventDefault(); say(text) }}><input value={text} onChange={e => setText(e.target.value)} placeholder={t.other} aria-label={t.other} /><button type="submit">{t.answer}</button></form>
        </section>
      </> : <style>{':host{display:none!important}'}</style>, root)}
    </div>
  )
}
