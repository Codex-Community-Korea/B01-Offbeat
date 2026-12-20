import {useState} from 'react'
import {manifest,groups,type AssetKey} from '../../assets/manifest'
import {cards,recipes} from './labels'
import {Paper} from './Ornament'
import '../../styles/assets.css'

const names:Record<string,string>={...cards,...recipes,merchant:'상인',priest:'사제',child:'아이','map-base':'마을 지도'}
const cardIDs:readonly string[]=groups.cards.ids
type Key=AssetKey|'obj-generic'
function Slot({asset}:{asset:Key}){
  const [status,setStatus]=useState<'loading'|'ready'|'missing'>(asset==='obj-generic'?'missing':'loading')
  const id=asset.replace(/^(obj|card|resident)-/,'')
  const name=names[id]
  const kind=asset.split('-')[0]
  const category=Math.floor(cardIDs.indexOf(id)/5)
  return <span className={'asset-slot asset-'+kind} role="img" aria-label={name} data-status={status}>
    {status!=='ready'&&<>
      {kind==='map'&&['숲','광산','우물','시장','탑'].map(place=><b key={place}>{place}</b>)}
      {kind==='resident'&&<span className="asset-note"><Paper/>{name}</span>}
      {kind==='card'&&<span className="asset-symbol" data-category={category}><b>{['⌂','◈','♨'][category]}</b>{name}</span>}
      {kind==='obj'&&<b>{name[0]}</b>}
    </>}
    {asset!=='obj-generic'&&status!=='missing'&&<img alt="" src={manifest[asset]} onLoad={()=>setStatus('ready')} onError={()=>setStatus('missing')} style={{visibility:status==='ready'?'visible':'hidden'}}/>}
  </span>
}
export function AssetImage({asset}:{asset:Key}){return <Slot key={asset} asset={asset}/>}
export default AssetImage
