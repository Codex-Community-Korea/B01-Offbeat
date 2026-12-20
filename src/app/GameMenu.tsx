import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { useGameMusic } from './useGameMusic'
import { defaultConfig as config, type GameState } from '../shared'
import { PauseView, TutorialView } from '../ui/components/LedgerViews'
import RumorNotebook from '../ui/components/RumorNotebook'
import { TitleScreen } from '../ui/screens/TitleScreen'
import { StoryIntro } from '../ui/components/StoryIntro'
import { MotionPreference, useReducedMotion } from '../ui/components/Presentation'

type Props = {
  sound: { onSpeech?: () => void; onBook?: (fresh: boolean) => void; onClosePanel?: () => void; volume: number; onVolume: (value: number) => void }
  children: ReactNode
  phase: GameState['phase']
  risk: number
  day: number
  dayKey: string
  notebook: GameState['discoveredRecipes']
  clue: string
  onStart: () => void
  onRestart: () => void
}

export function GameMenu({ risk, sound, children, phase, day, dayKey, notebook, clue, onStart, onRestart }: Props) {
  const [unfoldSelection,setUnfoldSelection]=useState(false)
  const openedDay = useRef<string>(undefined)
  const [panel, setPanel] = useState<'pause' | 'tutorial' | 'intro' | null>(null)
  const music = useGameMusic(phase, risk, panel === 'intro')
  const [reduced, setReduced] = useState(() => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches)
  const systemReduced=useReducedMotion()
  const effectiveReduced=reduced||systemReduced
  const [closing,setClosing]=useState(false)
  const [bookClosing,setBookClosing]=useState(false)
  const closeTimer=useRef<number|undefined>(undefined)
  const bookTimer=useRef<number|undefined>(undefined)
  const previousIds=useRef(notebook.map(entry=>entry.id))
  const pendingDiscovery=useRef<GameState['discoveredRecipes'][number]['id']|undefined>(undefined)
  const [highlight,setHighlight]=useState<GameState['discoveredRecipes'][number]['id']|undefined>()
  useEffect(()=>{
    const newEntry=notebook.find(entry=>!previousIds.current.includes(entry.id))
    if(newEntry) pendingDiscovery.current=newEntry.id
    previousIds.current=notebook.map(entry=>entry.id)
  },[notebook])
  useEffect(()=>()=>{window.clearTimeout(closeTimer.current);window.clearTimeout(bookTimer.current)},[])
  const [fullscreen, setFullscreen] = useState(() => typeof document !== 'undefined' && Boolean(document.fullscreenElement))
  const [fullscreenError, setFullscreenError] = useState(false)
  const book = useRef<HTMLDialogElement>(null)
  const pause = useRef<HTMLButtonElement>(null)
  const tutorial = useRef<HTMLDivElement>(null)
  const playing = phase !== 'title' && phase !== 'ending' && phase !== 'resolving'
  const unfolding = !effectiveReduced && unfoldSelection && phase === 'select'

  useLayoutEffect(() => {
    if (effectiveReduced || phase !== 'select') setUnfoldSelection(false)
    if (phase !== 'select' || openedDay.current === dayKey) return
    openedDay.current = dayKey
    setUnfoldSelection(!effectiveReduced)
  }, [dayKey, effectiveReduced, phase])

  useEffect(() => {
    const sync = () => setFullscreen(Boolean(document.fullscreenElement))
    document.addEventListener('fullscreenchange', sync)
    return () => document.removeEventListener('fullscreenchange', sync)
  }, [])

  useEffect(() => {
    if (panel === 'tutorial') tutorial.current?.querySelector('button')?.focus()
  }, [panel])

  async function toggleFullscreen(enabled: boolean) {
    setFullscreenError(false)
    try {
      if (enabled) await document.documentElement.requestFullscreen()
      else await document.exitFullscreen()
    } catch {
      setFullscreenError(true)
    }
  }

  function resume() {
    if(closeTimer.current!==undefined)return
    sound.onClosePanel?.()
    function done(){
      closeTimer.current=undefined
      setClosing(false)
      setPanel(null)
      requestAnimationFrame(() => pause.current?.focus())
    }
    if(effectiveReduced){done();return}
    setClosing(true)
    closeTimer.current=window.setTimeout(done,260)
  }

  function openNotebook(){
    if(book.current?.open)return
    sound.onBook?.(!!pendingDiscovery.current)
    setHighlight(pendingDiscovery.current)
    pendingDiscovery.current=undefined
    setBookClosing(false)
    book.current?.showModal()
  }
  function closeNotebook(){
    if(bookTimer.current!==undefined)return
    function done(){bookTimer.current=undefined;book.current?.close();setBookClosing(false)}
    if(effectiveReduced){done();return}
    setBookClosing(true)
    bookTimer.current=window.setTimeout(done,260)
  }

  useEffect(() => {
    function keydown(event: KeyboardEvent) {
      if (event.key !== 'Escape' || event.repeat || document.querySelector('dialog[open]')) return
      if (panel === 'intro') setPanel(null)
      else if (panel === 'tutorial') setPanel(playing ? 'pause' : null)
      else if (playing && !panel) setPanel('pause')
      else if (panel === 'pause') resume()
    }
    document.addEventListener('keydown', keydown)
    return () => document.removeEventListener('keydown', keydown)
  }, [panel, playing])

  return (
    <MotionPreference.Provider value={effectiveReduced}><div className="game-stage" data-reduced={effectiveReduced} data-menu-closing={closing}>
      <div className="game-content" inert={panel !== null} data-unfolding={unfolding}
        onAnimationEnd={event => {
          if (event.target === event.currentTarget && event.animationName === 'selection-unfold') setUnfoldSelection(false)
        }}>
        {phase === 'title'
          ? <TitleScreen onStart={()=>setPanel("intro")} onTutorial={() => setPanel('tutorial')} />
          : children}
        {playing && (
          <button ref={pause} className="table-action pause-open" type="button"
            onClick={() => setPanel('pause')}>메뉴</button>
        )}
        {phase === 'select' && (
          <button className="table-action notebook-open" type="button"
            onClick={openNotebook}>소문 수첩</button>
        )}
      </div>
      {unfolding && <div className="selection-unfold-rolls" aria-hidden="true">
        <span className="parchment-roll parchment-roll-left"/>
        <span className="parchment-roll parchment-roll-right"/>
      </div>}
      {panel === 'intro' && (
        <StoryIntro onSpeech={sound.onSpeech} reducedMotion={effectiveReduced} onBack={() => setPanel(null)} onComplete={() => {
          setPanel(null)
          onStart()
        }}/>
      )}
      {panel === 'tutorial' && (
        <div className="tutorial-layer" ref={tutorial}>
          <TutorialView fees={config.fees}
            collapseRisk={config.collapseRisk} label={playing ? '돌아가기' : '시작하기'}
            onBack={playing ? undefined : () => setPanel(null)}
            onDone={() => {
              setPanel(playing ? 'pause' : 'intro')
            }} />
        </div>
      )}
      {panel === 'pause' && (
        <PauseView {...sound} {...music} day={day} onResume={resume} onTutorial={() => setPanel('tutorial')}
          onNotebook={openNotebook}
          onRestart={() => { setPanel(null); onRestart() }}
          reducedMotion={effectiveReduced} fullscreen={fullscreen} onMotion={enabled => {
            setReduced(enabled)
            if (enabled) setUnfoldSelection(false)
          }}
          onFullscreen={toggleFullscreen} />
      )}
      {panel === 'pause' && fullscreenError && (
        <p className="fullscreen-error" role="alert">이 창에서는 전체 화면을 전환할 수 없습니다.</p>
      )}
      <dialog ref={book} className="game-notebook" data-closing={bookClosing} aria-label="소문 수첩" onCancel={e=>{e.preventDefault();closeNotebook()}}>
        <RumorNotebook discovered={notebook} clue={clue} highlightId={highlight} />
        <form method="dialog" onSubmit={e=>{e.preventDefault();closeNotebook()}}><button className="table-action">닫기</button></form>
      </dialog>
    </div></MotionPreference.Provider>
  )
}
