import { useEffect, useRef, useState, type ReactNode } from 'react'
import { useGameMusic } from './useGameMusic'
import { defaultConfig as config, type GameState } from '../shared'
import { PauseView, TutorialView } from '../ui/components/LedgerViews'
import RumorNotebook from '../ui/components/RumorNotebook'
import { TitleScreen } from '../ui/screens/TitleScreen'

type Props = {
  sound: { volume: number; onVolume: (value: number) => void }
  children: ReactNode
  phase: GameState['phase']
  risk: number
  day: number
  notebook: GameState['discoveredRecipes']
  clue: string
  onStart: () => void
  onRestart: () => void
}

export function GameMenu({ risk, sound, children, phase, day, notebook, clue, onStart, onRestart }: Props) {
  const music = useGameMusic(phase, risk)
  const [panel, setPanel] = useState<'pause' | 'tutorial' | null>(null)
  const [reduced, setReduced] = useState(() => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches)
  const [unfoldSelection, setUnfoldSelection] = useState(false)
  const [fullscreen, setFullscreen] = useState(() => typeof document !== 'undefined' && Boolean(document.fullscreenElement))
  const [fullscreenError, setFullscreenError] = useState(false)
  const book = useRef<HTMLDialogElement>(null)
  const pause = useRef<HTMLButtonElement>(null)
  const tutorial = useRef<HTMLDivElement>(null)
  const playing = phase !== 'title' && phase !== 'ending' && phase !== 'resolving'
  const unfolding = unfoldSelection && phase === 'select' && day === 1

  function startGame() {
    setUnfoldSelection(!reduced && !window.matchMedia('(prefers-reduced-motion: reduce)').matches)
    onStart()
  }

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
    setPanel(null)
    requestAnimationFrame(() => pause.current?.focus())
  }

  useEffect(() => {
    function keydown(event: KeyboardEvent) {
      if (event.key !== 'Escape' || event.repeat || document.querySelector('dialog[open]')) return
      if (panel === 'tutorial') setPanel(playing ? 'pause' : null)
      else if (playing && !panel) setPanel('pause')
      else if (panel === 'pause') resume()
    }
    document.addEventListener('keydown', keydown)
    return () => document.removeEventListener('keydown', keydown)
  }, [panel, playing])

  return (
    <div className="game-stage" data-reduced={reduced}>
      <div className="game-content" inert={panel !== null} data-unfolding={unfolding}
        onAnimationEnd={event => {
          if (event.target === event.currentTarget && event.animationName === 'selection-unfold') setUnfoldSelection(false)
        }}>
        {phase === 'title'
          ? <TitleScreen onStart={startGame} onTutorial={() => setPanel('tutorial')} />
          : children}
        {playing && (
          <button ref={pause} className="table-action pause-open" type="button"
            onClick={() => setPanel('pause')}>메뉴</button>
        )}
        {phase === 'select' && (
          <button className="table-action notebook-open" type="button"
            onClick={() => book.current?.showModal()}>소문 수첩</button>
        )}
      </div>
      {unfolding && <div className="selection-unfold-rolls" aria-hidden="true">
        <span className="parchment-roll parchment-roll-left"/>
        <span className="parchment-roll parchment-roll-right"/>
      </div>}
      {panel === 'tutorial' && (
        <div className="tutorial-layer" ref={tutorial}>
          <TutorialView fees={config.fees} maxStoredCards={config.maxStoredCards}
            collapseRisk={config.collapseRisk} label={playing ? '돌아가기' : '시작하기'}
            onDone={() => {
              setPanel(playing ? 'pause' : null)
              if (!playing) startGame()
            }} />
        </div>
      )}
      {panel === 'pause' && (
        <PauseView {...sound} {...music} day={day} onResume={resume} onTutorial={() => setPanel('tutorial')}
          onNotebook={() => book.current?.showModal()}
          onRestart={() => { setPanel(null); onRestart() }}
          reducedMotion={reduced} fullscreen={fullscreen} onMotion={enabled => {
            setReduced(enabled)
            if (enabled) setUnfoldSelection(false)
          }}
          onFullscreen={toggleFullscreen} />
      )}
      {panel === 'pause' && fullscreenError && (
        <p className="fullscreen-error" role="alert">이 창에서는 전체 화면을 전환할 수 없습니다.</p>
      )}
      <dialog ref={book} className="game-notebook" aria-label="소문 수첩">
        <RumorNotebook discovered={notebook} clue={clue} />
        <form method="dialog"><button className="table-action">닫기</button></form>
      </dialog>
    </div>
  )
}
