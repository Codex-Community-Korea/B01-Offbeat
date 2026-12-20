import {useLayoutEffect,useRef} from 'react'

// 지정된 두 줄보다 길 때만 줄을 나눠 폭을 맞춘다.
export function LedgerText({value,limit}:{value:string;limit:number}){
  const box=useRef<HTMLSpanElement>(null)
  const chars=Array.from(value.replace(/\s+/g,' ')).slice(0,limit)
  useLayoutEffect(()=>{
    const el=box.current!
    const fit=()=>{
      for(const line of el.querySelectorAll('span')){
        line.style.transform='scaleX('+Math.min(1,(el.clientWidth-1)/Math.max(1,line.offsetWidth))+')'
      }
    }
    const observer=new ResizeObserver(fit)
    observer.observe(el)
    el.querySelectorAll('span').forEach(line=>observer.observe(line))
    fit()
    return ()=>observer.disconnect()
  },[value])
  const mid=chars.length>limit/2?Math.ceil(chars.length/2):chars.length
  return <span ref={box} className="ledger-lines"><span>{chars.slice(0,mid).join('')}</span><span>{chars.slice(mid).join('')}</span></span>
}
