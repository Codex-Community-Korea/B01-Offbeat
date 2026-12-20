import AssetImage from './AssetImage'
import '../../styles/parts.css'
import type { RecipeId } from '../preview/types.tmp'
import { recipes } from './labels'
export type MapObjectProps = { recipeId:RecipeId; quantity:number; state:'new'|'active'|'chain'|'removing'|'effect'; x:number; y:number; onHover?:()=>void }
const states = {new:'새 소문', active:'활성', chain:'연쇄', removing:'제거 중', effect:'일회성'}
export function MapObject({recipeId,quantity,state,x,y,onHover}: MapObjectProps) {
  return <span className="rum-object" data-state={state} aria-label={recipes[recipeId]+" "+states[state]} style={{position:'absolute',left:x,top:y,transform:'translate(-50%, -50%)'}} onMouseEnter={onHover} onFocus={onHover} tabIndex={onHover ? 0 : undefined}>
    <span data-art={"obj-"+recipeId}><AssetImage asset={`obj-${recipeId}`}/></span> <span><strong>{recipes[recipeId]}{quantity>1?" ×"+quantity:""}</strong>{state==="effect"?"이번 턴":effects[recipeId]}</span>
  </span>
}
export default MapObject
import {effects} from './labels'
