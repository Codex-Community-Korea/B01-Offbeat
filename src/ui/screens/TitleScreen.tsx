type Props = { onStart: () => void }

export function TitleScreen({ onStart }: Props) {
  return (
    <main>
      <h1>RUMOR</h1>
      <button type="button" onClick={onStart}>게임 시작</button>
    </main>
  )
}
