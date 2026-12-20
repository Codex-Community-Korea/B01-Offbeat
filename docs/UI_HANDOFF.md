# RUMOR 화면 부품 연결 안내

Node 20.19 이상 또는 22.12 이상 환경에서 npm ci 후 npm run dev를 실행하고 표시된 서버 주소의 /src/ui/preview/?parts 로 접속한다. 예를 들어 http://localhost:5173/src/ui/preview/?parts 이다. 루트 주소는 팀의 기본 화면을 유지한다. npm run build로 타입과 빌드를 확인한다. 미리보기는 상태별 고정 예시이며 조작 결과는 상단에서 확인한다.

아래 경로는 src/App.tsx 기준이다. 실제 게임에서는 부모 화면이 상태와 이벤트를 전달한다. 선택 콜백에는 인자가 없으므로 부모가 ID를 묶어 전달한다. ? 표시는 생략 가능하다.

```tsx
import Stage from './ui/components/Stage'
import { result, preview, text, unused, discovered, clue } from './ui/preview/mock'

// 기존 화면 전체를 한 번만 감싼다.
<Stage>{children}</Stage>
```

Stage는 1440×810을 가운데 맞춘다. MapObject의 x, y는 position이 relative인 지도 안에서의 중심 좌표다. SettlementSheet의 text를 생략하면 기본 문장이 표시된다. KeepPanel의 onKeep(null)은 보관 취소다.

미리보기는 개발 서버 전용으로, 기본 배포 빌드의 진입점은 팀의 index.html이다. 공용 타입이 생기면 src/ui/preview/types.tmp.ts에서 같은 이름으로 다시 내보낸다. 미리보기 전용 Parts.tsx는 현재 root에 직접 마운트하므로 기존 앱과 동시에 마운트하지 않는다.

## Card

```tsx
import Card from './ui/components/Card'
// type CardProps = { id: CardId; state: 'default'|'selected'|'locked'|'kept'; onSelect?: () => void }
<Card id="mine" state="selected" onSelect={() => selectCard("mine")} />
```

## ResidentCard

```tsx
import ResidentCard from './ui/components/ResidentCard'
// type ResidentCardProps = { id: ResidentId; state:'default'|'selected'|'disabled'; effectText:string; reason?:string; onSelect?:()=>void }
<ResidentCard id="merchant" state="selected" effectText="예상 +704 G · 42%" />
```

## MapObject

```tsx
import MapObject from './ui/components/MapObject'
// type MapObjectProps = { recipeId:RecipeId; quantity:number; state:'new'|'active'|'chain'|'removing'|'effect'; x:number; y:number; onHover?:()=>void }
<MapObject recipeId="golden_tree" quantity={1} state="active" x={x} y={y} />
```

## ShopItem

```tsx
import ShopItem from './ui/components/ShopItem'
// type ShopItemProps = { id:UpgradeId; state:'available'|'owned'|'sold'|'insufficient'; reason?:string; onBuy?:()=>void }
<ShopItem id="echo" state="available" onBuy={() => buy("echo")} />
```

## SettlementSheet

```tsx
import SettlementSheet from './ui/components/SettlementSheet'
// type SettlementSheetProps = { result:TurnResult; preview?:TurnPreview; text?:TurnText }
<SettlementSheet result={result} preview={preview} text={text} />
```

## KeepPanel

```tsx
import KeepPanel from './ui/components/KeepPanel'
// type KeepPanelProps = { cards:CardId[]; keptId:CardId|null; onKeep:(id:CardId|null)=>void }
<KeepPanel cards={unused} keptId={null} onKeep={setKeptId} />
```

## RumorNotebook

```tsx
import RumorNotebook from './ui/components/RumorNotebook'
// type RumorNotebookProps = { discovered:{id:RecipeId;description:string}[]; clue:string }
<RumorNotebook discovered={discovered} clue={clue} />
```
