import type { CSSProperties } from 'react'
import AssetImage from './AssetImage'
import '../../styles/parts.css'
import type { RecipeId } from '../preview/types.tmp'
import { recipes, effects } from './labels'
export type MapObjectProps = { recipeId:RecipeId; quantity:number; state:'new'|'active'|'chain'|'removing'|'effect'; x:number; y:number; onHover?:()=>void; reactionDelay?:number }
const states = {new:'새 소문', active:'활성', chain:'연쇄', removing:'제거 중', effect:'일회성'}
export function MapObject({recipeId,quantity,state,x,y,onHover,reactionDelay=0}: MapObjectProps) {
  return <span className="rum-object" data-state={state} data-recipe={recipeId} aria-label={recipes[recipeId]+" "+states[state]} aria-description={state==="effect"?"이번 턴":effects[recipeId]} style={{position:'absolute',left:x,top:y,transform:'translate(-50%, -50%)','--reaction-delay':reactionDelay+'ms'} as CSSProperties} onMouseEnter={onHover} onFocus={onHover} tabIndex={0}>
    <span className="object-art" data-art={"obj-"+recipeId}>
      {Array.from({length:Math.max(1,quantity)},(_,i)=>
        <AssetImage key={i} asset={`obj-${recipeId}`}/>
      )}
      {quantity>1&&<b className="object-count">×{quantity}</b>}
    </span>
    <span className="object-caption"><strong>{recipes[recipeId]}{quantity>1?" ×"+quantity:""}</strong><span className="object-effect">{state==="effect"?"이번 턴":effects[recipeId]}</span></span>
  </span>
}
export default MapObject
