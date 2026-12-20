import { useLayoutEffect, useRef, type ReactNode } from 'react'
import '../../styles/tokens.css'

export function Stage({ children }: { children: ReactNode }) {
  const frame = useRef<HTMLDivElement>(null)
  const canvas = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const outer = frame.current!
    const inner = canvas.current!
    const fit = () => {
      const ratio = Math.min(outer.clientWidth / inner.offsetWidth, outer.clientHeight / inner.offsetHeight)
      inner.style.transform = 'scale(' + ratio + ')'
    }
    fit()
    const observer = new ResizeObserver(fit)
    observer.observe(outer)
    return () => observer.disconnect()
  }, [])
  return <div ref={frame} style={{position:'fixed', inset:0, overflow:'hidden', background:'var(--desk)', display:'flex', alignItems:'center', justifyContent:'center'}}>
    <div ref={canvas} style={{position:'relative', flex:'none', width:'var(--stage-width)', height:'var(--stage-height)', color:'var(--paper-light)', fontFamily:'var(--font-body)', fontSize:'var(--font-size-body)'}}>
      {children}
    </div>
  </div>
}
export default Stage
