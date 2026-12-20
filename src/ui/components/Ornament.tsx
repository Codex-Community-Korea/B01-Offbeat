import { useId } from 'react'

// 장식 전용. 그림은 별도 슬롯에 연결한다.
export function Paper({shape='note'}:{shape?:'note'|'spread'|'page'|'tag'}) {
  const id=useId()
  const spread=shape==='spread'
  const edge=spread?'M6 10 Q282 -3 580 12 Q884 -3 1154 10 Q1161 271 1157 558 Q850 545 580 560 Q315 545 3 558 Q-1 260 6 10Z':
    shape==='page'?'M2 4 Q184 0 378 6 L377 788 Q200 795 1 788Z':
    'M1 2L6 3 10 1 15 2 22 1 26 3 32 2 38 3 43 1 48 2 57 1 61 3 69 1 74 2 79 1 85 3 91 2 95 3 99 1 98 19 99 32 98 40 99 61 98 76 99 99 91 97 85 99 77 97 72 99 67 98 62 99 55 97 51 99 41 98 35 99 30 97 25 99 17 98 12 99 7 97 1 99 2 80 1 69 2 56 1 32 2 22Z'
  return <svg aria-hidden className="ru-paper" preserveAspectRatio="none" viewBox={spread?'0 0 1160 566':shape==='page'?'0 0 380 792':'0 0 100 100'}>
    <defs><radialGradient id={id}><stop offset="0.78" stopColor="var(--sepia)" stopOpacity="0"/><stop offset="1" stopColor="var(--sepia)" stopOpacity=".18"/></radialGradient>
    <linearGradient id={id+'fold'}><stop stopColor="var(--sepia)" stopOpacity=".25"/><stop offset=".53" stopColor="var(--sepia)" stopOpacity=".65"/><stop offset=".55" stopColor="var(--ink)" stopOpacity=".35"/><stop offset="1" stopColor="var(--sepia)" stopOpacity=".12"/></linearGradient></defs>
    <path d={edge} fill="var(--sheet,var(--paper-light))" stroke="var(--sepia)" vectorEffect="non-scaling-stroke"/>
    <path d={edge} fill={'url(#'+id+')'}/>
    {spread&&<path d="M556 11L600 11V559H556Z" fill={'url(#'+id+'fold)'}/>}
    {shape==='tag'&&<circle cx="12" cy="50" r="4" fill="var(--ink-dark)"/>}
  </svg>
}

export function Medal({locked=false}:{locked?:boolean}) {
  return <svg aria-hidden width="132" height="140" viewBox="0 0 132 140">
    <ellipse cx="66" cy="70" rx="59" ry="65" fill="var(--paper-deep)" stroke="var(--ink-dark)" strokeWidth="3"/>
    <ellipse cx="66" cy="70" rx="53" ry="59" fill={locked?'var(--ink)':'var(--paper-deep)'} stroke="var(--ink-dark)" strokeWidth="2"/>
    <ellipse cx="66" cy="70" rx="61" ry="67" stroke="var(--gold)" strokeDasharray="2 3" fill="none"/>
    {locked&&<path d="M60 67V62a6 6 0 0 1 12 0V67M55 67h22v17H55Z" fill="var(--ink-dark)" stroke="var(--gold)" strokeWidth="1.6"/>}
  </svg>
}
