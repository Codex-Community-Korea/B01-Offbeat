import { freezePreset, v13 } from './v13';

const { price, maxPerDay } = v13.upgrades.echo;

// 원안은 마지막 세 납부액이 다르고 메아리에 하루 구매 한도만 있다.
export const v12 = freezePreset({
  ...v13,
  fees: [50, 100, 200, 400, 800, 1200, 2000],
  upgrades: { ...v13.upgrades, echo: { price, maxPerDay } },
});
