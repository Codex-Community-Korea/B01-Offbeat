import { useCallback, useEffect, useRef, useState } from 'react'
import AssetImage from './AssetImage'
import { useReducedMotion } from "./Presentation"
import { Paper } from './Ornament'
import '../../styles/story-intro.css'

const scenes = [
  {
    title: '마을의 비밀',
    dialogue: '여행자여, 멘닥스에 온 것을 환영하네.\n이곳에서는 사람들이 믿는 거짓말이 현실이 되지.',
  },
  {
    title: '소문의 힘',
    dialogue: '숲에 황금이 열린다는 소문을 퍼뜨려 보게.\n주민들이 믿는 순간,\n그 거짓말은 자네의 재산이 될 걸세.',
  },
  {
    title: '거짓말의 대가',
    dialogue: '하지만 모든 거짓말에는 대가가 따르지.\n욕심이 지나치면 주민들의 의심이 쌓이고,\n결국 마을 전체가 무너질 걸세.',
  },
  {
    title: '일곱 날의 약속',
    dialogue: '자네에게 주어진 시간은 일곱 날.\n매일 늘어나는 납부액을 채우고,\n마을이 무너지기 전에 이곳을 떠나게.',
  },
] as const
const roman = ['I', 'II', 'III', 'IV']

function TypedDialogue({ onSpeech, text, reducedMotion, finished, onFinished, onAdvance }: { onSpeech?: () => void; text: string; reducedMotion: boolean; finished:boolean; onFinished:()=>void; onAdvance:()=>void }) {
  const characters = Array.from(text)
  const [count, setCount] = useState(reducedMotion ? characters.length : 0)
  useEffect(() => {
    if (reducedMotion || finished) return
    const start = performance.now()
    let lastSpeech = -Infinity
    let frame = 0
    function tick(now: number) {
      const shown = Math.min(characters.length, Math.floor((now - start) / 27) + 1)
      if (now - lastSpeech >= 102 && characters[shown - 1]?.trim()) {
        onSpeech?.()
        lastSpeech = now
      }
      setCount(shown)
      if (shown < characters.length) frame = requestAnimationFrame(tick)
      else onFinished()
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [text, reducedMotion, finished, onFinished, onSpeech, characters.length])
  const visible = reducedMotion || finished ? text : characters.slice(0, count).join('')
  return <button type="button" className="story-dialogue-text" aria-label={text} onClick={onAdvance}>
    <span aria-hidden="true">{visible}</span>
    {!reducedMotion && !finished && count < characters.length && <span className="story-caret" aria-hidden="true">▏</span>}
  </button>
}

export function StoryIntro({ onSpeech, onComplete, onBack, reducedMotion = false }: { onSpeech?: () => void; onComplete: () => void; onBack: () => void; reducedMotion?: boolean }) {
  const [index, setIndex] = useState(0)
  const [finished,setFinished]=useState(false)
  const systemReduced=useReducedMotion()
  const reduced=reducedMotion||systemReduced
  const complete=finished||reduced
  const nextButton = useRef<HTMLButtonElement>(null)
  useEffect(() => { nextButton.current?.focus() }, [index])
  const scene = scenes[index]
  const last = index === scenes.length - 1
  const finishTyping=useCallback(()=>setFinished(true),[])
  function advance() {
    if(!complete){setFinished(true);return}
    if (last) onComplete()
    else {setFinished(false);setIndex(current => current + 1)}
  }

  return (
    <main className="story-intro" data-reduced={reduced} aria-label="멘닥스 이야기">
      <div className="story-backgrounds" aria-hidden="true">
        {scenes.map((item, i) => (
          <div key={item.title} className="story-scene" data-scene={i} data-active={i === index}>
            <AssetImage asset="map-base"/>
            {i === 1 && <div className="story-golden-tree"><AssetImage asset="obj-golden_tree"/></div>}
            <div className="story-shade"/>
          </div>
        ))}
      </div>
      <header className="story-heading">
        <div className="story-chapter" aria-live="polite">
          <span>{roman[index]} / IV</span>
          <h1>{scene.title}</h1>
        </div>
        <div className="story-heading-actions">
          <button type="button" className="story-skip" onClick={onBack}>← 타이틀로</button>
          <button type="button" className="story-skip" onClick={onComplete}>건너뛰기 <span aria-hidden="true">→</span></button>
        </div>
      </header>
      <div className="story-portrait">
        <AssetImage asset="resident-priest"/>
      </div>
      <article className="story-dialogue" key={index} aria-label="사제의 대사">
        <Paper/>
        <div className="story-speaker"><Paper/>사제</div>
        <TypedDialogue onSpeech={onSpeech} key={index} text={scene.dialogue} reducedMotion={reduced} finished={complete} onFinished={finishTyping} onAdvance={advance}/>
        <nav className="story-actions" aria-label="이야기 장면 선택">
          <button type="button" className="story-previous" disabled={index === 0} onClick={() => {setFinished(false);setIndex(current => current - 1)}}>← 이전</button>
          <button ref={nextButton} type="button" className="story-next" onClick={advance}>
            <Paper/><span className="story-wax" aria-hidden="true">R</span>
            {last ? '첫 번째 소문을 퍼뜨리기' : '다음 →'}
          </button>
        </nav>
      </article>
    </main>
  )
}
