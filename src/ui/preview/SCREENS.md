# RUMOR V6 화면 연결

한주원 담당은 LedgerViews.tsx와 screens.css, 미리보기다. 여언 님이 feat/app의 기존 화면 분기와 이벤트를 연결한다. 기준 커밋은 1952dd8이다.

## 미리보기

npm run dev 실행 후 표시된 주소에 /src/ui/preview/?screens=title 을 붙인다.
title 대신 payment, short, last, success, bankruptcy, collapse, tutorial, pause 를 넣어 확인한다.
Screens.tsx는 예시 값과 화면 이동만 제공한다. 시작과 일반 납부는 ?parts로 이동한다. 부족과 마지막 날은 각각 파산과 성공 예시로 이동한다. 일시정지 배경은 납부 예시다. 편지와 일부 결과값은 검수용이며 게임에 복사하지 않는다.

## 앱에서 연결하기

기존 Stage 안에서 아래 부품을 한 번만 렌더링한다. LedgerViews가 CSS를 가져온다. 미리보기 파일을 앱에 import하지 않는다.

```tsx
import { TitleView, PaymentView, EndingView, TutorialView, PauseView } from '../ui/components/LedgerViews'
import { defaultConfig as config } from '../shared'
```

| 부품과 CSS | 연결 방법 |
|---|---|
| TitleView · .screen-title | 기존 TitleScreen에서 onStart를 그대로 전달한다. START는 카드 선택으로 이동한다. onTutorial을 전달할 때만 게임 방법이 나타난다. |
| PaymentView · .screen-payment | day는 result.day, fees는 config.fees, fee는 result.fee, gold는 상점 이용 후 state.gold다. onPay는 부족하거나 마지막 날이어도 기존 PAY 하나만 호출한다. remaining과 shortage는 부모가 제공하는 표시용 금액이다. 없으면 대시 또는 납부 불가로 표시한다. keptCard에는 비활성 Card를, keptName에는 카드 이름을 넣는다. |
| EndingView · .screen-ending | EndingReport의 buildEndingSummary 결과에서 ending, headline, daysPlayed, finalGold를 전달한다. risk는 state.risk, fees는 config.fees다. 기존 총수익, 날짜별 소문, 최고 생산, 새 발견 JSX는 records에, villageChanges는 letter에 넣는다. onRestart는 기존 RESTART와 newRun을 사용한다. 외부 버튼은 중복 표시하지 않는다. |
| TutorialView · .screen-tutorial | config의 fees, maxStoredCards, collapseRisk를 전달한다. 시작 전에는 onDone에 onStart, 메뉴에서는 돌아가는 콜백과 label="돌아가기"를 준다. |
| PauseView · .screen-pause | 기존 Stage 안에서 게임 위에 띄우고 아래 화면에 inert를 준다. day와 onResume, onTutorial, onNotebook, onRestart를 전달한다. 앱이 기존 수첩 열기와 배경 단축키 차단을 담당한다. reducedMotion과 fullscreen은 현재 설정값이며 onMotion과 onFullscreen은 다음 값을 받는다. 상위 .lv에 data-reduced="true"를 주면 내부 움직임이 꺼진다. |

기존 SettlementSheet의 collapsed와 VillageMap의 availablePlaces는 그대로 둔다. 새 게임 단계나 저장 규칙은 추가하지 않는다. .lv-seal은 밀랍 버튼, .lv-back은 지도, .lv-cover와 .lv-letter는 엔딩 장부와 편지다. 엔딩 색상은 data-ending 값으로 결정한다.
