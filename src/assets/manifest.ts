export const groups = {
  map: {ids:['map-base'], prefix:'', width:2000, height:904, limit:3000000},
  objects: {ids:['golden_tree','gold_eater','infinite_crystal','sacred_well','cursed_market','tree_of_time'], prefix:'obj-', width:144, height:144, limit:0},
  cards: {ids:['forest','mine','well','market','tower','gold','monster','gem','water','ancient_tree','multiply','greed','duplicate','heal','curse'], prefix:'card-', width:240, height:208, limit:0},
  residents: {ids:['merchant','priest','child'], prefix:'resident-', width:440, height:512, limit:300000}
} as const
type Group = typeof groups
export type AssetKey = 'map-base-v9' | {[K in keyof Group]: `${Group[K]['prefix']}${Group[K]['ids'][number]}`}[keyof Group]
export const assetList = Object.entries(groups).flatMap(([folder,g])=>g.ids.map(id=>{
  const key = (g.prefix+id) as AssetKey
  return {key,folder,id,width:g.width,height:g.height,limit:g.limit,
    raw:folder+'/'+id+'.png',path:'/assets/'+folder+'/'+key+'.png'}
}))
export const manifest = { ...Object.fromEntries(assetList.map(a=>[a.key,a.path])), 'map-base-v9':'/assets/map/map-base-v9.png' } as Record<AssetKey,string>
export default manifest
