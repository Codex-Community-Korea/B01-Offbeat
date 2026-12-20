import { useState } from 'react'
import { Button } from './components/Button'
import { Panel } from './components/Panel'
import { Modal } from './components/Modal'
import { Hud } from './components/Hud'
import { RiskBar } from './components/RiskBar'

export function Gallery() {
  const [open, setOpen] = useState(false)
  const [risk, setRisk] = useState(42)
  return <main className="rum-gallery">
    <small>RUMOR　 /　 COMPONENT GALLERY</small>
    <h1>마을 기록실</h1>
    <Panel tone="dark" title="오늘의 장부 · Hud">
      <Hud day={3} gold={1174} fee={200} risk={risk} />
    </Panel>
    <div className="rum-samples">
      <Panel tone="parchment" title="행동 · Button">
        <div className="rum-actions">
          <Button variant="primary" onClick={() => setOpen(true)}>모달 열기</Button>
          <Button variant="secondary" onClick={() => setRisk(85)}>위험 경고</Button>
          <Button variant="ghost" onClick={() => setRisk(42)}>초기화</Button>
          <Button variant="primary" disabled disabledReason="카드 세 장이 필요합니다" onClick={() => setOpen(true)}>소문 확정</Button>
          <Button variant="secondary" loading onClick={() => setOpen(true)}>납부</Button>
        </div>
      </Panel>
      <Panel tone="parchment" title="마을의 의심 · RiskBar">
        <RiskBar value={42} preview={70} />
        <RiskBar value={70} preview={42} />
        <RiskBar value={85} />
        <RiskBar value={100} />
      </Panel>
    </div>
    <Modal open={open} onClose={() => setOpen(false)} label="오늘의 단서">
      <h2>오늘의 단서</h2>
      <p>숲에 해를 닮은 열매가 열렸대.</p>
    </Modal>
  </main>
}
