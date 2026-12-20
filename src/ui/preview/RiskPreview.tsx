import {createRoot} from 'react-dom/client'
import Stage from '../components/Stage'
import VillageMap,{type VillageObject} from '../components/VillageMap'

const objects:VillageObject[]=[
  {slotId:'forest_1',recipeId:'golden_tree',quantity:1,state:'active'},
  {slotId:'forest_3',recipeId:'gold_eater',quantity:1,state:'active'},
  {slotId:'mine_1',recipeId:'infinite_crystal',quantity:1,state:'active'},
  {slotId:'well_1',recipeId:'sacred_well',quantity:1,state:'active'},
  {slotId:'market_1',recipeId:'cursed_market',quantity:1,state:'effect'},
  {slotId:'tower_1',recipeId:'tree_of_time',quantity:1,state:'effect'},
]
function RiskPreview(){
  return <Stage><main style={{padding:'24px 42px',display:'grid',gridTemplateColumns:'1fr 1fr',gap:22}}>
    {[0,45,72,90].map(risk=><section key={risk} style={{height:360}}>
      <h2 style={{margin:'0 0 8px',fontSize:22}}>위험도 {risk}%</h2>
      <div style={{width:650,height:300,overflow:'hidden'}}><div style={{transform:'scale(.64)',transformOrigin:'top left'}}><VillageMap risk={risk} objects={objects}/></div></div>
    </section>)}
  </main></Stage>
}
createRoot(document.getElementById('root')!).render(<RiskPreview/>)
