import { useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode, type RefObject } from 'react'
import { RumorGuide, guideProgress } from './RumorGuide'
import AssetImage from '../components/AssetImage'
import Card from '../components/Card'
import ResidentCard from '../components/ResidentCard'
import { Paper } from '../components/Ornament'
import { CardBack, DateTransition, DealingCard, useDayDeal, useRevealTimer, AnimatedNumber, FIRST_CARD_FLIP_MS } from '../components/Presentation'
import { recipes } from '../components/labels'
import type { ResidentId, CardId, TurnPreview, TurnResult } from '../preview/types.tmp'

type CardCategory = 'place' | 'entity' | 'property'
type HandCard = { id: CardId; name: string; category: CardCategory; selected: boolean }
type Resident = { id: ResidentId; name: string; selected: boolean; reason?: string; effectText: string }
import '../../styles/select-screen.css'

const cardCategories = ['place', 'entity', 'property'] as const
const categoryLabels: Record<CardCategory, string> = { place: '장소', entity: '대상', property: '속성' }
const roman = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII']
type Outcome = Pick<TurnResult, 'totalIncome' | 'goldAfterIncome' | 'riskAfter'>

type Props = {
  dealKey?: string
  realizing?: boolean
  onRevealDone?: () => void
  day: number
  gold: number
  fee: number
  risk: number
  collapseRisk: number
  clue: string
  map: ReactNode
  preview: TurnPreview | null
  outcomes: Outcome[]
  bannedPlace?: CardId | null
  residents: Resident[]
  onSelectResident: (id: ResidentId) => void
  hand: HandCard[]
  onSelectCard: (id: CardId) => void
  onConfirm: () => void
}

const format = (value: number) => value.toLocaleString('ko-KR')
const signed = (value: number) => (value > 0 ? '+' : value < 0 ? '−' : '') + format(Math.abs(value))
const subjectParticle = (name?: string) => name && (name.charCodeAt(name.length - 1) - 44032) % 28 === 0 ? '가' : '이'
const propertyEndings: Partial<Record<CardId, string>> = { greed: '을 부린다더라.', curse: '를 받는다더라.' }

function setFlightOrigin(target: HTMLElement, source?: Element | null, anchor = target) {
  if (!source) return false
  const from = source.getBoundingClientRect()
  const to = anchor.getBoundingClientRect()
  if (!from.width || !to.width || !to.height) return false

  // Convert viewport distances to the stage's local units when it is scaled to fit.
  const x = (from.left + from.width / 2 - to.left - to.width / 2) * anchor.offsetWidth / to.width
  const y = (from.top + from.height / 2 - to.top - to.height / 2) * anchor.offsetHeight / to.height
  target.style.setProperty('--card-from-x', x + 'px')
  target.style.setProperty('--card-from-y', y + 'px')
  target.style.setProperty('--card-from-scale', String(from.width / to.width))
  return true
}

function playCardReturn(slot: HTMLElement | null | undefined, handArt?: Element | null) {
  if (!slot || slot.closest('[data-reduced="true"]') || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
  const art = slot.querySelector<HTMLElement>('.s03-slot-fill .s03-slot-art')
  const layer = slot.querySelector('.s03-return-layer')
  if (!art || !layer) return

  const copy = art.cloneNode(true) as HTMLElement
  if (!setFlightOrigin(copy, handArt, art)) return
  copy.style.left = art.offsetLeft + 'px'
  copy.style.top = art.offsetTop + 'px'
  const remove = () => copy.remove()
  copy.addEventListener('animationend', remove, { once: true })
  copy.addEventListener('animationcancel', remove, { once: true })
  layer.replaceChildren(copy)
}

function CombinationCard({ card, hand }: { card: HandCard; hand: RefObject<HTMLElement | null> }) {
  const art = useRef<HTMLSpanElement>(null)

  useLayoutEffect(() => {
    const target = art.current
    if (!target) return
    target.closest('.s03-slot')?.querySelector('.s03-return-layer')?.replaceChildren()
    setFlightOrigin(target, hand.current?.querySelector(`[data-art="card-${card.id}"]`))
  }, [card.id, hand])

  return (
    <span className="s03-slot-fill">
      <span className="s03-slot-art" ref={art} aria-hidden="true">
        <AssetImage asset={`card-${card.id}`} />
      </span>
      <span className="ink-word">{card.name}</span>
    </span>
  )
}

export function SelectScreen({ dealKey, realizing=false, onRevealDone, day, gold, fee, risk, collapseRisk, clue, map, preview, outcomes,
  bannedPlace, hand, residents, onSelectCard, onSelectResident, onConfirm }: Props) {
  const {dealing,showDate,busy:dealingBusy,finish}=useDayDeal(dealKey,day)
  useRevealTimer(realizing,onRevealDone)
  const busy = dealingBusy || realizing
  const orderedHand=cardCategories.flatMap(category=>hand.filter(card=>card.category===category))
  const selected = cardCategories.flatMap(category => hand.filter(card => card.selected && card.category === category))
  const complete = selected.length === cardCategories.length
  const resident = residents.find(item => item.selected && !item.reason)
  const guide = busy ? null : guideProgress(selected, !!resident)
  const target = guide?.current[0]
  const entity = selected.find(card => card.category === 'entity')
  const effect = preview?.newRumorEffect
  const duration = effect?.duration === 'daily' ? '매일 지속' : effect?.duration === 'today' ? '오늘만' : '즉시 적용'
  const effectText = effect?.incomeText.replace(/(\d+)G/g, (_, amount: string) => format(Number(amount)) + ' G')
  const chance = preview && 'a' in preview.dayTotal ? preview.dayTotal.chance : null
  const values = (render: (outcome: Outcome) => string) => outcomes.length ? outcomes.map(render).join(' / ') : '—'
  const handSection = useRef<HTMLElement>(null)
  const sentence = useRef<HTMLDivElement>(null)
  const [anticipating, setAnticipating] = useState(false)
  const warningDialog = useRef<HTMLDialogElement>(null)
  const warnings = preview?.warnings ?? []
  const short = outcomes.some(o => o.riskAfter < collapseRisk && o.goldAfterIncome < fee)
  const collapse = outcomes.some(o => o.riskAfter >= collapseRisk)
  const balance = values(o => {
    if (o.riskAfter >= collapseRisk) return '붕괴'
    const left = o.goldAfterIncome - fee
    return format(Math.abs(left)) + (left < 0 ? ' G 부족' : ' G')
  })
  const income = values(o => signed(o.totalIncome) + ' G')
  const predictedRisk = values(outcome => outcome.riskAfter + '%')
  const animatedValues=(field:keyof Outcome,formatter:(value:number)=>string)=>outcomes.length?outcomes.map((outcome,i)=><span key={i}>{i>0?' / ':''}<AnimatedNumber value={outcome[field]} format={formatter}/></span>):'—'

  return (
    <main className="screen-select rum-select" data-realizing={realizing}>
      <header className="s03-header" aria-label="오늘의 정보">
        <div className="s03-day"><span>{roman[day - 1]}</span><div>{day}일차
          <div className="s03-days" aria-label={day + '일차 / 7일'}>{roman.map((mark, i) => <i key={mark} data-done={i < day}>◆</i>)}</div>
        </div></div>
        <div className="s03-gold"><small>금고</small><strong>{format(gold)} <em>G</em></strong></div>
        <div className="s03-fee" data-short={short}><Paper/><small>오늘 납부액</small><strong>{format(fee)} <em>G</em></strong></div>
        <div className="s03-risk"><small>마을의 의심 · 위험도</small>
          <div className="s03-risk-line"><strong>{risk}%</strong>{outcomes.length > 0 && <span> → {predictedRisk}</span>}</div>
          <div className="s03-risk-meter" role="meter" aria-label="마을의 의심 위험도" aria-valuenow={risk} aria-valuemin={0} aria-valuemax={collapseRisk}>
            <span style={{ width: 100 * risk / collapseRisk + '%' }}/>
            {outcomes.map((outcome, i) => <i key={i} style={{ left: 100 * outcome.riskAfter / collapseRisk + '%' }} title={'예상 ' + outcome.riskAfter + '%'}/>)}
          </div>
          <div className="s03-risk-scale" aria-hidden="true"><span>0%</span><span>{collapseRisk}% · 붕괴</span></div>
        </div>
      </header>
      <div className="s03-map" data-dealing={dealing}
        style={{ '--map-unfold-delay': FIRST_CARD_FLIP_MS + 'ms' } as CSSProperties}>
        <div className="s03-map-sheet" inert={busy}>{map}</div>
        {dealing && map && <>
          <span className="parchment-roll deal-map-roll parchment-roll-left" aria-hidden="true"/>
          <span className="parchment-roll deal-map-roll parchment-roll-right" aria-hidden="true"/>
        </>}
        {realizing && <button className="s03-reveal-skip" type="button" onClick={onRevealDone}>소문 현실화 중 · 정산 보기</button>}
      </div>
      <section className="s03-hand" ref={handSection} aria-label="손패">
        {guide ? <RumorGuide {...guide}/> :
          <p>손에 든 소문 · 유형마다 한 장 <span>{selected.length} / 3장 선택</span></p>}
        <div className="s03-cards" inert={busy}>
          {cardCategories.map(category => (
            <fieldset key={category} data-guide={target === category || undefined}>
              <legend>{categoryLabels[category]}</legend>
              {hand.filter(card => card.category === category).map(card => {
                const face=<Card key={card.id} id={card.id}
                  state={card.id === bannedPlace ? 'locked' : card.selected ? 'selected' : 'default'}
                  onSelect={() => {
                    if(busy)return
                    if(card.selected){
                      const slot=sentence.current?.querySelector<HTMLElement>(`.s03-slot[data-category="${category}"]`)
                      const handArt=handSection.current?.querySelector(`[data-art="card-${card.id}"]`)
                      playCardReturn(slot,handArt)
                    }
                    onSelectCard(card.id)
                  }}/>
                return showDate ? <div className="deal-slot" key={card.id}><CardBack/></div> : dealing ? <DealingCard key={card.id} index={orderedHand.indexOf(card)}>{face}</DealingCard> : face
              })}
            </fieldset>
          ))}
        </div>
      </section>

      <article className="s03-ledger" aria-label="오늘의 소문 장부" inert={busy}>
        <Paper shape="page"/>
        <header className="s03-ledger-heading"><h1>제 {roman[day - 1]} 일 · 오늘의 소문</h1></header>
        <p className="s03-clue" aria-label="오늘의 단서" aria-live="polite" aria-atomic="true">{clue}</p>
        <div className="s03-sentence" ref={sentence} data-complete={complete} aria-label={complete ? selected.map(card => card.name).join(' + ') : "선택한 소문 문장"}>
          {cardCategories.map((category, index) => {
            const card = selected.find(item => item.category === category)
            const ending = index === 0 ? '에서' : index === 1 ? subjectParticle(card?.name) : (card && propertyEndings[card.id]) || '된다더라.'
            return <div key={category} className="s03-phrase">
              <span className="s03-slot" data-category={category} data-empty={!card}>
                <Paper/>
                {card ? <CombinationCard key={card.id} card={card} hand={handSection}/> : <span className="s03-slot-placeholder">{categoryLabels[category]}</span>}
                <span className="s03-return-layer" aria-hidden="true"/>
              </span>
              <span>{ending}</span>
            </div>
          })}
        </div>
        <section className="s03-rumor" data-special={Boolean(preview&&preview.recipeId!=='generic')}>
          <small>이번 소문</small>
          {preview && effect ? <>
            <div className="s03-rumor-title"><h2 key={preview.recipeId}>{recipes[preview.recipeId]}</h2><span data-duration={effect.duration}>{duration}</span></div>
            <p>{effectText} · 위험 {signed(effect.riskDelta)}%p</p>
          </> : <p className="s03-placeholder">{complete ? '주민을 고르면 소문 효과가 나타납니다.' : '장소, 대상, 속성 카드를 골라 소문을 만드세요.'}</p>}
        </section>
        <section className="s03-preview" aria-label="예상 정산" aria-live="polite">
          {chance !== null && <p className="s03-chance">아이 · 성공 {Math.round(chance * 100)}% / 실패 {Math.round((1 - chance) * 100)}%</p>}
          <dl>
            <div><dt>오늘 수익 (예상)</dt><dd>{animatedValues('totalIncome',v=>signed(v)+' G')}</dd></div>
            <div><dt>정산 후 금고 (예상)</dt><dd>{animatedValues('goldAfterIncome',v=>format(v)+' G')}</dd></div>
            <div data-short={short}><dt>납부 후 잔액 (예상)</dt><dd>{balance}</dd></div>
            <div><dt>위험도 (예상)</dt><dd>{outcomes.length ? <>{risk}% → {animatedValues('riskAfter',v=>v+'%')}</> : '—'}</dd></div>
          </dl>
          {preview?.warnings.length ? <p className="s03-warning">{preview.warnings.join(' · ')}</p> : null}
        </section>
        <section className="s03-people" data-guide={target === 'resident' || undefined} aria-label="소문을 전할 주민">
          <h2>누구에게 속삭일까?</h2>
          <div className="s03-residents">
            {residents.map(({ id, selected, reason, effectText }) => (
              <div className="s03-person" key={id} data-selected={selected && !reason}>
                <ResidentCard id={id} risk={risk} anticipating={selected && !!preview && anticipating} state={reason ? 'disabled' : selected ? 'selected' : 'default'}
                  effectText={effectText} reason={reason} onSelect={() => {if(!busy)onSelectResident(id)}}/>
                <p>{effectText}</p>
                {reason && <small>{reason}</small>}
                {selected && !reason && <small className="s03-chosen">선택함</small>}
              </div>
            ))}
          </div>
        </section>
        <button data-guide={target === 'confirm' || undefined} className="s03-confirm"
          onPointerEnter={() => setAnticipating(true)} onPointerLeave={() => setAnticipating(false)}
          onFocus={() => setAnticipating(true)} onBlur={() => setAnticipating(false)} type="button" disabled={busy || !complete || !resident || !preview} onClick={() => busy ? undefined : warnings.length ? warningDialog.current?.showModal() : onConfirm()}>
          <Paper/><span aria-hidden="true">R</span>{realizing?"소문 현실화 중":"소문 퍼뜨리기"}
        </button>
      </article>
      {warnings.length > 0 && (
        <dialog ref={warningDialog} className="rum-warning" role="alertdialog"
          aria-labelledby="warning-title" aria-describedby="warning-list">
          <h2 id="warning-title">{short && collapse ? '파산 또는 마을 붕괴 위험' : short ? '파산 위험' : collapse ? '마을 붕괴 위험' : '소문 효과 확인'}</h2>
          <ul id="warning-list">{warnings.map(message => <li key={message}>{message}</li>)}</ul>
          <p>오늘 납부액 {format(fee)} G · 예상 위험도 {predictedRisk}</p>
          <p>납부 후 예상 잔액 {balance}</p>
          <footer>
            <button type="button" onClick={() => warningDialog.current?.close()}>다시 선택하기</button>
            <button type="button" onClick={() => {
              if (!warningDialog.current?.open) return
              warningDialog.current.close()
              onConfirm()
            }}>그래도 확정하기</button>
          </footer>
        </dialog>
      )}
      {showDate&&<DateTransition day={day} onSkip={finish}/>}
      {dealing&&<button className="deal-skip-layer" type="button" onClick={e=>{e.stopPropagation();finish()}}><span>카드 지급 중 · 클릭하여 건너뛰기</span></button>}
    </main>
  )
}
