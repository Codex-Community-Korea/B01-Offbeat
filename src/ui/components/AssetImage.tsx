import {useState} from 'react'
import {manifest,groups,type AssetKey} from '../../assets/manifest'
import {cards,recipes} from './labels'
import {Paper} from './Ornament'
import '../../styles/assets.css'

const names:Record<string,string>={...cards,...recipes,merchant:'상인',priest:'사제',child:'아이','map-base':'마을 지도','map-base-v9':'마을 지도'}
const cardIDs:readonly string[]=groups.cards.ids
type Key=AssetKey|'obj-generic'
type AssetImageProps = { asset: Key; animation?: string; fallback?: 'rumor-note' }
function Slot({asset, fallback, animation}:AssetImageProps){
  const [status,setStatus]=useState<'loading'|'ready'|'missing'>(asset==='obj-generic'?'missing':'loading')
  const id=asset.replace(/^(obj|card|resident)-/,'')
  const name=names[id]
  const kind=asset.split('-')[0]
  const category=Math.floor(cardIDs.indexOf(id)/5)
  return <span className={'asset-slot asset-'+kind} role="img" aria-label={name} data-status={status}>
    {status!=='ready'&&((asset==='obj-generic'||fallback==='rumor-note')?<RumorSlip/>:<>
      {kind==='map'&&['숲','광산','우물','시장','탑'].map(place=><b key={place}>{place}</b>)}
      {kind==='resident'&&<span className="asset-note"><Paper/>{name}</span>}
      {kind==='card'&&<span className="asset-symbol" data-category={category}><b>{['⌂','◈','♨'][category]}</b>{name}</span>}
      {kind==='obj'&&<b>{name[0]}</b>}
    </>)}
    {asset!=='obj-generic'&&status!=='missing'&&<img alt="" src={manifest[asset]} onLoad={()=>setStatus('ready')} onError={()=>setStatus('missing')} style={{visibility:status==='ready'?'visible':'hidden'}}/>}
    {animation && <img key={animation} alt="" src={animation} style={{visibility:'hidden'}}
      onLoad={event => { event.currentTarget.style.visibility = 'visible' }}
      onError={event => { event.currentTarget.style.visibility = 'hidden' }}/> }
  </span>
}
export function AssetImage({asset, fallback, animation}:AssetImageProps){return <Slot key={asset} asset={asset} fallback={fallback} animation={animation}/>}
export default AssetImage

function RumorSlip() {
  return <span className="asset-rumor-note" aria-hidden="true">
    <svg viewBox="0 0 44 36" width="44" height="36" fill="none">
      <g transform="rotate(-7 22 18)" strokeLinejoin="round" strokeLinecap="round">
        <path d="M3 5l6 1 3-1 5 1 7-1 3 1 6-1 3 1 4-1-1 6 1 3-1 5 1 4-1 6-5-1-3 1-6-1-5 1-4-1-6 1-3-1-4 1 1-6-1-4 1-4-1-4Z"
          fill="var(--paper)" stroke="var(--ink)" strokeWidth="1.2"/>
        <path d="M5 8l8-1 9 1 15-1-1 12-12 1-9 5-9-1Z" fill="var(--paper-light)"/>
        <path d="M8 11l10-.5 5 .5 9-.4M8 15l8-.5 4 .5 8-.4M8 19l6-.4 9 .4M9 23l7-.4M5 26l3-1m27-17 2 1"
          stroke="var(--sepia)" strokeWidth="1.25"/>
        <path d="M32 18q3-1 4 2 4 0 3 4 2 3-1 5-1 4-5 3-4 2-6-2-4-1-2-5-2-3 2-5 1-3 5-2Z"
          fill="var(--wax)" stroke="var(--ink-dark)"/>
        <circle cx="32" cy="25" r="4.5" stroke="var(--terracotta)" strokeWidth="1.5"/>
        <path d="M32 22.5l2 2.5-2 2.5-2-2.5Z" fill="var(--gold)"/>
      </g>
    </svg>
  </span>
}
