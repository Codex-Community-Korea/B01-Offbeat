import { createContext, useContext, useEffect, useRef, useState, type ReactNode, type CSSProperties } from 'react'
import '../../styles/presentation.css'
import '../../styles/motion.css'

export const MotionPreference = createContext(false)
export function useReducedMotion() {
  const preference = useContext(MotionPreference)
  const [system, setSystem] = useState(() => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches)
  useEffect(() => {
    const query = window.matchMedia('(prefers-reduced-motion: reduce)')
    const update = () => setSystem(query.matches)
    query.addEventListener('change', update)
    return () => query.removeEventListener('change', update)
  }, [])
  return preference || system
}

export const DEAL_DURATION = 1850
export const FIRST_CARD_FLIP_MS = 1200

export function useDayDeal(dealKey?: string, day=1) {
  const reduced=useReducedMotion()
  type Phase='date'|'deal'|'ready'
  const [progress,setProgress]=useState<{key?:string;phase:Phase}>({phase:'ready'})
  const phase:Phase=!dealKey||reduced?'ready':progress.key===dealKey?progress.phase:day>1?'date':'deal'
  const advance=()=>setProgress({key:dealKey,phase:phase==='date'?'deal':'ready'})
  useEffect(()=>{
    if(!dealKey) return
    if(reduced){setProgress({key:dealKey,phase:'ready'});return}
    if(phase==='ready') return
    const timer=window.setTimeout(()=>setProgress({key:dealKey,phase:phase==='date'?'deal':'ready'}),phase==='date'?850:DEAL_DURATION)
    return ()=>window.clearTimeout(timer)
  },[dealKey,phase,reduced])
  return {dealing:phase==='deal',showDate:phase==='date',busy:phase!=='ready',finish:advance}
}

export function DateTransition({day,onSkip}:{day:number;onSkip:()=>void}) {
  return <button type="button" className="date-transition" data-final={day===7} onClick={onSkip}>
    <span className="date-title">제 {day}일</span>
    {day===7&&<span className="date-subtitle">마지막 납부의 날</span>}
    <span className="date-skip">클릭하여 건너뛰기</span>
  </button>
}

export function CardBack() {
  return <svg className="deal-back-art" viewBox="0 0 144 208" aria-hidden="true">
    <rect x="1.5" y="1.5" width="141" height="205" rx="4" fill="var(--wax)" stroke="var(--gold)" strokeWidth="3"/>
    <rect x="8" y="8" width="128" height="192" rx="2" fill="var(--ink-dark)" stroke="var(--gold-light)" strokeWidth="1"/>
    <rect x="13" y="13" width="118" height="182" rx="2" fill="var(--wax)" stroke="var(--gold)" strokeWidth="1"/>
    <g stroke="var(--gold)" fill="none" strokeWidth="1.5" strokeLinecap="round">
      {[0,1,2,3].map(index => <g key={index} transform={'translate('+ (index%2?144:0) +' '+(index>1?208:0)+') scale('+(index%2?-1:1)+' '+(index>1?-1:1)+')'}>
        <path d="M20 53Q19 23 48 20M21 48Q32 38 29 27M26 39Q38 38 40 29M31 33Q38 22 51 25"/>
        <path d="M22 21Q34 22 32 32Q22 33 22 21Z M39 19Q53 13 55 23Q47 28 39 19Z" fill="var(--gold)" fillOpacity=".65"/>
      </g>)}
      <path d="M72 24L121 104L72 184L23 104Z"/>
      <path d="M72 34L113 104L72 174L31 104Z" strokeOpacity=".45"/>
      <ellipse cx="72" cy="104" rx="35" ry="52" strokeWidth="2"/>
      <ellipse cx="72" cy="104" rx="29" ry="45" strokeDasharray="2 3"/>
    </g>
    <text x="72" y="123" fill="var(--gold-light)" fontFamily="var(--font-date)" fontSize="58" textAnchor="middle">R</text>
    <path d="M72 53l4 5-4 5-4-5ZM72 145l4 5-4 5-4-5Z" fill="var(--gold-light)"/>
  </svg>
}

const offsets=[420,264,94,-62,-232,-388]
export function DealingCard({ index, children }: { index: number; children: ReactNode }) {
  const style = {
    '--stack-x': (offsets[index] ?? 0) + 'px',
    '--stack-y': (index - 2.5) * 2 + 'px',
    '--shuffle-x': (index%2===0 ? -38 : 38) + 'px',
    '--shuffle-angle': (index%2===0 ? -5 : 5) + 'deg',
    '--flight-start': (650 + index*55) + 'ms',
    '--flip-start': (FIRST_CARD_FLIP_MS + index*85) + 'ms',
  } as CSSProperties
  return <div className="deal-slot" style={style} inert aria-hidden="true">
    <div className="deal-transport"><div className="deal-shuffle"><div className="deal-turn">
      <div className="deal-back"><CardBack/></div>
      <div className="deal-front">{children}</div>
    </div></div></div>
  </div>
}

export function useRevealTimer(realizing: boolean, onDone?: () => void) {
  const reduced = useReducedMotion()
  useEffect(() => {
    if (!realizing || !onDone) return
    if (reduced) { onDone(); return }
    const timer = window.setTimeout(onDone, 1150)
    return () => window.clearTimeout(timer)
  }, [realizing, reduced, onDone])
}

// Only presentation values interpolate. The underlying result is supplied by the engine.
export function AnimatedNumber({value,from,format=String,skip=false,duration=550}:{value:number;from?:number;format?:(value:number)=>string;skip?:boolean;duration?:number}) {
  const reduced=useReducedMotion()
  const [display,setDisplay]=useState(typeof window === "undefined" ? value : from??value)
  const current=useRef(from??value)
  useEffect(()=>{
    if(skip||reduced){current.current=value;setDisplay(value);return}
    const start=current.current
    if(start===value){setDisplay(value);return}
    let frame=0
    const begin=performance.now()
    function tick(now:number){
      const progress=Math.min(1,(now-begin)/duration)
      current.current=Math.round(start+(value-start)*(1-Math.pow(1-progress,3)))
      setDisplay(current.current)
      if(progress<1) frame=requestAnimationFrame(tick)
    }
    frame=requestAnimationFrame(tick)
    return ()=>cancelAnimationFrame(frame)
  },[value,skip,reduced,duration])
  return <span className="motion-number" aria-label={format(value)}>{format(skip||reduced?value:display)}</span>
}

export function usePresentation(duration:number){
  const reduced=useReducedMotion()
  const [finished,setFinished]=useState(false)
  useEffect(()=>{
    if(finished)return
    if(reduced){setFinished(true);return}
    const timer=window.setTimeout(()=>setFinished(true),duration)
    return ()=>window.clearTimeout(timer)
  },[duration,finished,reduced])
  return {running:typeof window !== "undefined"&&!finished&&!reduced,skip:()=>setFinished(true)}
}
