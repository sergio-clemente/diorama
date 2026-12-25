import { useEffect, useState } from 'react'

/** The language of a text, as far as its small words tell. */
export function tongueOf(text: string, or: string): string {
  const words = text.toLowerCase().match(/\p{L}+/gu) ?? [], count = (set: string) => { const s = new Set(set.split(' ')); return words.filter(w => s.has(w)).length }
  const scores: [string, number][] = [
    ['pt', count('o os um uma de da do das dos que não para com em no na nos nas e é são por mais seu sua isso você ao à como') + (/[ãõ]/i.test(text) ? 2 : 0)],
    ['en', count('the and of to is are in it for with that this on you your what how be as from by an not')],
    ['es', count('el los las una de del que y en es son por para con su lo como más se al esto') + (/[ñ¿¡]/i.test(text) ? 2 : 0)],
    ['fr', count('le les des une du et est sont dans pour avec que qui ce sur pas au aux par vous') + (/[œêû]/i.test(text) ? 1 : 0)],
    ['de', count('der die das und ist sind ein eine für mit auf den dem nicht zu von im wie es')],
  ]
  const best = scores.reduce((a, b) => (b[1] > a[1] ? b : a)), mine = scores.find(([l]) => l === or)?.[1] ?? 0
  return best[1] > mine ? best[0] : or
}
/** Only voices on this computer: one from the internet would send the words there. */
export const voiceFor = (all: SpeechSynthesisVoice[], tongue: string): SpeechSynthesisVoice | undefined => {
  const near = all.filter(v => v.localService && v.lang.toLowerCase().startsWith(tongue))
  return near.find(v => /natural/i.test(v.name)) ?? near.find(v => v.default) ?? near[0]
}
const voices = (): Promise<SpeechSynthesisVoice[]> => new Promise(done => {
  const now = speechSynthesis.getVoices()
  if (now.length) return done(now)
  const end = () => { clearTimeout(i); speechSynthesis.removeEventListener('voiceschanged', end); done(speechSynthesis.getVoices()) }
  const i = setTimeout(end, 1500)
  speechSynthesis.addEventListener('voiceschanged', end)
})

/** Reads a text aloud when it changes. `read` is the text that was read to its end; `mute` means there is no voice for it here. */
export function useVoice(text: string | undefined, on: boolean, tongue: string): { read: string | undefined; mute: boolean } {
  const [read, setRead] = useState<string>(), [mute, setMute] = useState(false)
  useEffect(() => {
    if (!on || !text || !('speechSynthesis' in window)) return
    let off = false
    setRead(undefined)
    void voices().then(all => {
      if (off) return
      const lang = tongueOf(text, tongue), voice = voiceFor(all, lang)
      setMute(!voice)
      if (!voice) return
      const u = new SpeechSynthesisUtterance(text)
      u.voice = voice; u.lang = voice.lang; u.rate = 0.96
      u.onend = u.onerror = () => { if (!off) setRead(text) }
      speechSynthesis.speak(u)
    })
    return () => { off = true; speechSynthesis.cancel() }
  }, [text, on, tongue])
  return { read, mute }
}
