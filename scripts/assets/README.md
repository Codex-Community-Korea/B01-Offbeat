# RUMOR 그림 넣기

공식 B01-Offbeat에서 Node 24로 검증했다. 변환기는 TypeScript 파일을 직접 읽으므로 Node 22.18 이상을 권장한다.

1. 아래 원본 경로에 PNG를 넣는다. art-raw와 crop.json은 개인 작업용으로 Git에 올리지 않는다.
2. npm run assets 로 변환한다. 같은 ID의 변환본만 교체하며 없는 원본은 건너뛴다.
3. npm run check-assets 로 검사한다. 누락, 규격 오류, 용량 초과 시 종료 코드 1을 반환한다. 전체 7MB, 지도 3MB, 주민 각 300KB까지다.
4. 개발 서버의 /src/ui/preview/?parts 를 새로고침하고 ‘그림 25’를 선택한다.

지도·카드·주민은 중앙을 기준으로 자른다. 오브젝트는 마젠타와 투명 여백을 제거하고 아래 중앙에 맞춘다. 마젠타는 그림 내부에서도 제거되므로 배경에만 사용한다. 회색 체크무늬 감지는 추정이므로 실제 투명 여부도 확인한다.

## 자르기

필요한 그림만 art-raw/crop.json에 적는다. x와 y는 왼쪽 위부터의 시작 위치, width와 height는 남길 영역의 크기다. 모두 원본 기준 픽셀이다.

```json
{"cards/mine.png":{"x":100,"y":80,"width":720,"height":624}}
```

| 원본 | 게임 파일 | 크기 |
|---|---|---|
| art-raw/map/map-base.png | public/assets/map/map-base.png | 2000×904 |
| art-raw/objects/golden_tree.png | public/assets/objects/obj-golden_tree.png | 144×144 |
| art-raw/objects/gold_eater.png | public/assets/objects/obj-gold_eater.png | 144×144 |
| art-raw/objects/infinite_crystal.png | public/assets/objects/obj-infinite_crystal.png | 144×144 |
| art-raw/objects/sacred_well.png | public/assets/objects/obj-sacred_well.png | 144×144 |
| art-raw/objects/cursed_market.png | public/assets/objects/obj-cursed_market.png | 144×144 |
| art-raw/objects/tree_of_time.png | public/assets/objects/obj-tree_of_time.png | 144×144 |
| art-raw/cards/forest.png | public/assets/cards/card-forest.png | 240×208 |
| art-raw/cards/mine.png | public/assets/cards/card-mine.png | 240×208 |
| art-raw/cards/well.png | public/assets/cards/card-well.png | 240×208 |
| art-raw/cards/market.png | public/assets/cards/card-market.png | 240×208 |
| art-raw/cards/tower.png | public/assets/cards/card-tower.png | 240×208 |
| art-raw/cards/gold.png | public/assets/cards/card-gold.png | 240×208 |
| art-raw/cards/monster.png | public/assets/cards/card-monster.png | 240×208 |
| art-raw/cards/gem.png | public/assets/cards/card-gem.png | 240×208 |
| art-raw/cards/water.png | public/assets/cards/card-water.png | 240×208 |
| art-raw/cards/ancient_tree.png | public/assets/cards/card-ancient_tree.png | 240×208 |
| art-raw/cards/multiply.png | public/assets/cards/card-multiply.png | 240×208 |
| art-raw/cards/greed.png | public/assets/cards/card-greed.png | 240×208 |
| art-raw/cards/duplicate.png | public/assets/cards/card-duplicate.png | 240×208 |
| art-raw/cards/heal.png | public/assets/cards/card-heal.png | 240×208 |
| art-raw/cards/curse.png | public/assets/cards/card-curse.png | 240×208 |
| art-raw/residents/merchant.png | public/assets/residents/resident-merchant.png | 440×512 |
| art-raw/residents/priest.png | public/assets/residents/resident-priest.png | 440×512 |
| art-raw/residents/child.png | public/assets/residents/resident-child.png | 440×512 |
