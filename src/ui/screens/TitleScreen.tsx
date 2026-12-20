type Props = { onStart: () => void }

export function TitleScreen({ onStart }: Props) {
  return (
    <main className="rum-table rum-title">
      <h1>RUMOR</h1>
      <p>거짓말이 자라는 마을</p>
      <button className="table-action" type="button" onClick={onStart}>게임 시작</button>
    </main>
  )
}
