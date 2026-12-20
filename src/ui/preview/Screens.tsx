import {useState,useEffect} from 'react'
import {RumorNotebook} from '../components/RumorNotebook'
import {createRoot} from 'react-dom/client'
import Stage from '../components/Stage'
import Card from '../components/Card'
import {result,day3,clue,discovered} from './mock'
import {TitleView,PaymentView,EndingView,TutorialView,PauseView} from '../components/LedgerViews'

const page=new URLSearchParams(location.search).get('screens')
const go=(name:string)=>{location.search='?screens='+name}
const start=()=>{location.search='?parts'}
const fees=[50,100,200,400,700,1000,1500]
function ExamplePayment(){return <PaymentView day={result.day} gold={result.goldAfterIncome} fee={result.fee} remaining={day3.afterPayment} fees={fees} keptName="고목" keptCard={<div inert><Card id={day3.keptId} state="kept"/></div>} onPay={start}/>}
function PauseExample(){
  const [panel,setPanel]=useState('pause')
  const [reduced,setReduced]=useState(false)
  const [full,setFull]=useState(!!document.fullscreenElement)
  useEffect(()=>{
    const sync=()=>setFull(!!document.fullscreenElement)
    document.addEventListener('fullscreenchange',sync)
    return ()=>document.removeEventListener('fullscreenchange',sync)
  },[])
  const back=()=>setPanel('pause')
  if(panel==='help')return <TutorialView fees={fees} collapseRisk={100} maxStoredCards={1} label="돌아가기" onDone={back}/>
  return <main className="lv" data-reduced={reduced}>
    <div inert={panel!=='resume'}><ExamplePayment/></div>
    {panel==='resume'&&<button type="button" style={{position:'absolute',right:48,top:32}} onClick={back}>일시정지</button>}
    {panel==='book'&&<div style={{position:'absolute',inset:0,display:'flex',justifyContent:'center',background:'var(--desk)'}}>
      <RumorNotebook clue={clue} discovered={discovered}/><button type="button" onClick={back}>돌아가기</button>
    </div>}
    {panel==='pause'&&<PauseView day={result.day} onResume={()=>setPanel('resume')} onTutorial={()=>setPanel('help')}
      onNotebook={()=>setPanel('book')} onRestart={()=>go('title')} reducedMotion={reduced} onMotion={setReduced}
      fullscreen={full} onFullscreen={enabled=>{void (enabled?document.documentElement.requestFullscreen():document.exitFullscreen()).catch(()=>setFull(!!document.fullscreenElement))}}/>}
  </main>
}
function Example(){
  switch(page){
    case "tutorial":return <TutorialView fees={fees} collapseRisk={100} maxStoredCards={1} onDone={start}/>
    case 'success':
    case 'bankruptcy':
    case 'collapse':{
      const win=page==='success'
      const broke=page==='bankruptcy'
      return <EndingView ending={page} fees={fees} daysPlayed={win?7:broke?6:5}
        finalGold={win?4899:broke?770:day3.afterPayment} risk={win?56:broke?undefined:100}
        records={win?<><p>최고 연쇄 <b>VI · +2,816 G</b></p><p>소문 수첩 <b>5 / 6</b></p></>:broke?<p>부족한 금액 <b>230 G</b></p>:null}
        letter={win?'일곱 밤이 지나고, 당신이 떠난 마을에는 황금 나무가 남았습니다.':broke?'여섯 번째 밤, 장부의 마지막 칸은 끝내 비어 있었습니다.':'이제 마을에서는 누구도 소문과 현실을 구분하지 못합니다.'}
        onRestart={()=>go('title')}/>
    }
    case 'pause':return <PauseExample/>
    case 'payment':return <ExamplePayment/>
    case 'short':return <PaymentView day={6} gold={770} fee={1000} shortage={230} fees={fees} onPay={()=>go('bankruptcy')}/>
    case 'last':return <PaymentView day={7} gold={6399} fee={1500} remaining={4899} fees={fees} onPay={()=>go('success')}/>
    default:return <TitleView onStart={start} onTutorial={()=>go('tutorial')}/>
  }
}
createRoot(document.getElementById('root')!).render(<Stage><Example/></Stage>)
