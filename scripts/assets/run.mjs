import sharp from 'sharp'
import {readFile,writeFile,rename,mkdir,stat} from 'node:fs/promises'
import {dirname,join} from 'node:path'
import {assetList} from '../../src/assets/manifest.ts'

const check=process.argv.includes('--check')
const rows=[]
let total=0, missing=0, errors=0
const crops=check?{}:JSON.parse(await readFile('art-raw/crop.json','utf8').catch(e=>{
  if(e.code==='ENOENT')return '{}'
  throw e
}))
if(!crops || Array.isArray(crops) || typeof crops!=='object')throw Error('crop.json은 파일별 설정 객체여야 합니다.')
for(const name of Object.keys(crops))if(!assetList.some(a=>a.raw===name||a.key===name)){
  console.warn('알 수 없는 자르기 대상',name)
  errors++
}

// 가장자리 여러 줄에 밝은 회색 두 톤이 주기적으로 교차하는지 검사한다.
function checker(data,w,h){
  const sample=(x,y)=>{
    const i=(y*w+x)*4
    const [r,g,b,a]=data.subarray(i,i+4)
    return a>245 && r>=125 && Math.max(r,g,b)-Math.min(r,g,b)<12?r:-1
  }
  for(const y of [0,h-1,Math.floor(h*.05)]){
    const edges=[]
    let prev=sample(0,y)
    for(let x=1;x<w;x++){
      const v=sample(x,y)
      if(v>=0&&prev>=0&&Math.abs(v-prev)>7)edges.push(x)
      prev=v
    }
    for(let i=3;i<edges.length;i++){
      const step=edges[i]-edges[i-1]
      if(step<2||step>=h||Math.abs(edges[i-1]-edges[i-2]-step)>1||Math.abs(edges[i-2]-edges[i-3]-step)>1)continue
      const x=edges[i]-Math.ceil(step/2), yy=y+step<h?y+step:y-step
      if(yy<0)continue
      const a=sample(x,y),b=sample(x-step,y),c=sample(x,yy),d=sample(x-step,yy)
      if(Math.min(a,b,c,d)>=0&&Math.abs(a-b)>7&&Math.abs(a-d)<7&&Math.abs(b-c)<7)return true
    }
  }
  return false
}
async function objectImage(image,warnings){
  const {data,info:{width:w,height:h}}=await image.toColourspace('srgb').ensureAlpha().raw().toBuffer({resolveWithObject:true})
  if(checker(data,w,h))warnings.push('가짜 투명 체크무늬 의심')
  let left=w,top=h,right=-1,bottom=-1,removed=0
  for(let i=0;i<data.length;i+=4){
    if(data[i]>245&&data[i+1]<10&&data[i+2]>245){data[i+3]=0;removed++}
    if(!data[i+3])continue
    const x=(i/4)%w,y=Math.floor(i/4/w)
    left=Math.min(left,x);right=Math.max(right,x);top=Math.min(top,y);bottom=Math.max(bottom,y)
  }
  if(removed)warnings.push('마젠타 제거')
  if(right<0)throw Error('보이는 픽셀 없음')
  if(!removed&&!data.some((v,i)=>i%4===3&&v<255))warnings.push('투명 영역 없음')
  return sharp(data,{raw:{width:w,height:h,channels:4}}).extract({left,top,width:right-left+1,height:bottom-top+1})
}
async function convert(a,source,file,warnings){
  let image=sharp(source)
  const meta=await image.metadata()
  if(meta.format!=='png')throw Error('PNG 원본 필요')
  const crop=crops[a.raw]??crops[a.key]
  if(crop!==undefined){
    const {left= crop.x,top=crop.y,width,height}=crop
    if(![left,top,width,height].every(Number.isInteger)||left<0||top<0||width<=0||height<=0||left+width>meta.width||top+height>meta.height)throw Error('crop.json 영역 확인')
    image=image.extract({left,top,width,height})
  }
  const obj=a.folder==='objects'
  if(obj)image=await objectImage(image,warnings)
  const resized=image.resize(a.width,a.height,obj?{fit:'contain',position:'south',background:'#00000000'}:{fit:'cover',position:'centre'})
  let bytes=await resized.clone().png({compressionLevel:9}).toBuffer()
  for(const colours of [256,128,64,32,16]){
    if(!a.limit||bytes.length<=a.limit)break
    bytes=await resized.clone().png({palette:true,colours,effort:4,compressionLevel:9}).toBuffer()
  }
  if(a.limit&&bytes.length>a.limit)throw Error('압축 후 용량 초과')
  await mkdir(dirname(file),{recursive:true})
  const tmp=file+'.'+process.pid+'.tmp'
  await writeFile(tmp,bytes)
  await rename(tmp,file)
}
for(const a of assetList){
  const file='public'+a.path,source=join('art-raw',a.raw),warnings=[]
  let size='—',bytes=0
  if(!check){
    try{await stat(source);await convert(a,source,file,warnings)}
    catch(e){if(e.code==='ENOENT')warnings.push('원본 없음');else{warnings.push('변환 실패 '+e.message);errors++}}
  }
  try{
    bytes=(await stat(file)).size
    total+=bytes
    const img=sharp(file,{failOn:'warning'})
    const m=await img.metadata()
    size=m.width+'×'+m.height
    if(m.format!=='png'||m.width!==a.width||m.height!==a.height){warnings.push('규격 오류 '+a.width+'×'+a.height+' PNG 필요');errors++}
    if(a.limit&&bytes>a.limit){warnings.push('용량 초과');errors++}
    const decoded=await img.toColourspace('srgb').ensureAlpha().raw().toBuffer()
    if(check&&a.folder==='objects'&&checker(decoded,m.width,m.height))warnings.push('가짜 투명 체크무늬 의심')
  }catch(e){
    if(e.code==='ENOENT'){warnings.push('누락');missing++}
    else{warnings.push('손상 또는 읽기 실패');errors++}
  }
  rows.push({파일:file.slice(14),크기:size,바이트:bytes,경고:warnings.join(' / ')||'—'})
}
console.table(rows)
console.log('전체 '+total.toLocaleString('en-US')+' / 7,000,000 바이트 · 누락 '+missing+'개 · 오류 '+errors+'개',total>7000000?'전체 용량 초과':'')
if(errors||total>7000000||(check&&missing))process.exitCode=1
