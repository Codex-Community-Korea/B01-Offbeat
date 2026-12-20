import KeepPanel, { type KeepPanelProps } from '../components/KeepPanel'
import '../../styles/screens.css'

export function KeepScreen({ cards, keptId, onKeep, onContinue }: KeepPanelProps & { onContinue: () => void }) {
  return <main className="rum-table rum-keep-screen">
    <h1>카드 한 장 보관</h1>
    <p className="keep-instructions">
      사용하지 않은 카드 중 한 장을 내일의 손패로 가져갈 수 있습니다.<br />
      다음에 만들고 싶은 소문을 생각하며 선택하세요.
    </p>
    <KeepPanel cards={cards} keptId={keptId} onKeep={onKeep}/>
    <button className="table-action" type="button" onClick={onContinue}>
      {keptId ? '선택한 카드 보관하고 납부하기' : '보관 없이 납부하기'}
    </button>
  </main>
}
