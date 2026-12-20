import { cards } from './cards.ts'
import type { ChronicleFacts } from './chronicle.ts'
import { recipes } from './recipes.ts'
import { residents } from './residents.ts'

const days = ['첫째 날', '둘째 날', '셋째 날', '넷째 날', '다섯째 날', '여섯째 날', '일곱째 날']

const endings = {
  success: { title: ['마을을 떠나는 날', '완납의 기록'], sentence: '마지막 몫까지 납부한 뒤, 마을을 떠났다.' },
  bankruptcy: { title: ['끝내 바치지 못한 몫', '파산의 기록'], sentence: '마지막에 납부할 몫을 채우지 못해 파산했다.' },
  collapse: { title: ['의심이 무너뜨린 마을', '붕괴의 기록'], sentence: '마을의 의심이 한계에 닿아 끝내 마을이 무너졌다.' },
} as const

type EventKind = 'rumor_spread' | 'settlement' | 'chain' | 'growth' | 'dialogue' | 'ending'
type ChronicleEvent = {
  id: string; day: number; type: EventKind; confirmed: true; required: boolean; sentence: string
}

export function chronicleTitles(ending: ChronicleFacts['ending']) {
  return endings[ending].title
}

export function buildChronicleEvents(facts: ChronicleFacts): ChronicleEvent[] {
  const events: ChronicleEvent[] = []
  for (const turn of facts.days) {
    let sequence = 0
    const add = (type: EventKind, sentence: string, required = false) => {
      const number = String(++sequence).padStart(2, '0')
      events.push({ id: 'D' + turn.day + '-E' + number, day: turn.day, type, confirmed: true, required, sentence })
    }
    const resident = residents[turn.residentId].name
    const combination = [turn.cards.place, turn.cards.entity, turn.cards.property].map(id => cards[id].name).join('·')
    const rumor = turn.recipeId === 'generic' ? '일반 소문' : recipes[turn.recipeId].name
    add('rumor_spread', days[turn.day - 1] + ', ' + resident + '에게 ' + combination + ' 조합을 맡겼다. 장부에 ‘' + rumor + '’ 한 줄이 더해졌다.', true)

    const risk = turn.riskAfter > turn.riskBefore ? '커졌다' : turn.riskAfter < turn.riskBefore ? '가라앉았다' : '그대로였다'
    const income = turn.totalIncome ? '그날 수익이 생겼고' : '그날 수익은 없었고'
    add('settlement', income + ' 마을의 의심은 ' + risk + '.')

    for (const combo of turn.combos) {
      if (combo.kind === 'convert') add('chain', '괴물이 황금을 먹고 보석을 만들어 냈다.')
      if (combo.kind === 'amplify') add('chain', '무한 수정이 보석의 가치를 높였다.')
      if (combo.kind === 'double') add('chain', (combo.from === 'echo' ? '메아리' : '시간의 나무') + ' 덕분에 생산 수익이 늘었다.')
    }

    if (turn.growthDays.some(day => day <= facts.daysPlayed)) add('growth', '장부에는 다음 날 적용될 괴물 무리의 증식이 기록됐다.')

    // 마지막 날 대사는 확정된 문장 그대로 인용한다.
    if (turn.day === facts.daysPlayed) {
      const quote = turn.text?.residentDialogue.trim()
      if (quote) add('dialogue', '장부에 남은 ' + resident + '의 말은 “' + quote + '”였다.', true)

      const remaining = Object.entries(facts.counts).filter(([, quantity]) => quantity > 0)
        .map(([id, quantity]) => recipes[id as keyof typeof recipes].name + ' ' + quantity)
      if (remaining.length) add('settlement', '마지막 지도에 남은 소문은 ' + remaining.join(', ') + '이었다.')
      add('ending', endings[facts.ending].sentence, true)
    }
  }
  return events
}

// Valid starting layout for the model, especially when there are only one or two recorded turns.
export function exampleChroniclePlan(facts: ChronicleFacts, events: ChronicleEvent[]) {
  const chosen = new Set(events.filter(event => event.required).map(event => event.id))
  for (const event of events) {
    const length = events.filter(item => chosen.has(item.id)).map(item => item.sentence).join(' ').length
    if (length >= 300 && chosen.size >= 3) break
    chosen.add(event.id)
  }
  const ids = events.filter(event => chosen.has(event.id)).map(event => event.id)
  const paragraphs = Array.from({length:3}, (_, index) =>
    ids.slice(Math.floor(index * ids.length / 3), Math.floor((index + 1) * ids.length / 3)))
  return { title: chronicleTitles(facts.ending)[0], paragraphs }
}
