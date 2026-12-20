import { wrongPhase } from './devWarn';
import { upgrades, type BalanceConfig, type GameState, type UpgradeId } from '../shared';
import { purchaseStep } from '../shared/upgrades';
import { isCollapsed } from './flow';
import { getFee } from './turn';

export type ShopItemView = {
  id: UpgradeId;
  state: 'available' | 'owned' | 'sold' | 'insufficient';
  reason?: string;
};

export function getGoldAfterPurchase(state: Pick<GameState, 'gold'>, id: UpgradeId, config: BalanceConfig): number {
  return state.gold - config.upgrades[id].price;
}

function itemView(state: GameState, id: UpgradeId, config: BalanceConfig): ShopItemView {
  const rules = config.upgrades[id];
  if (state.phase !== 'shop' || isCollapsed(state, config) || state.day === config.totalDays) {
    return { id, state: 'sold', reason: '지금은 구매할 수 없습니다' };
  }
  if (id === 'golden_tongue' && Number(state.ownedGoldenTongue) >= config.upgrades.golden_tongue.maxPerRun) {
    return { id, state: 'owned', reason: '이미 보유한 상품입니다' };
  }
  const { maxPerRun } = config.upgrades.echo;
  if (id === 'echo' && maxPerRun !== undefined && state.echoBought >= maxPerRun) {
    return { id, state: 'sold', reason: `메아리는 게임당 ${maxPerRun}회` };
  }
  if ('maxPerDay' in rules && state.shopPurchases.filter(bought => bought === id).length >= rules.maxPerDay) {
    return { id, state: 'sold', reason: `하루 구매 한도 ${rules.maxPerDay}회에 도달했습니다` };
  }
  if (id === 'oblivion' && !state.activeRumors.length) {
    return { id, state: 'sold', reason: '제거할 활성 소문이 없습니다' };
  }
  if (getGoldAfterPurchase(state, id, config) < getFee(state, config)) {
    return { id, state: 'insufficient', reason: '구매하면 오늘 납부액이 부족합니다' };
  }
  return { id, state: 'available' };
}

export function getShopView(state: GameState, config: BalanceConfig): ShopItemView[] {
  return (Object.keys(upgrades) as UpgradeId[]).map(id => itemView(state, id, config));
}

export function canBuy(
  state: GameState, id: UpgradeId, config: BalanceConfig, targetRumorId?: string,
): boolean {
  if (itemView(state, id, config).state !== 'available') return false;
  return id !== 'oblivion' || state.activeRumors.some(r => r.id === targetRumorId);
}

export function buy(
  state: GameState, id: UpgradeId, config: BalanceConfig, targetRumorId?: string,
): GameState {
  if (state.phase !== 'shop') return wrongPhase(state, 'BUY');
  if (!canBuy(state, id, config, targetRumorId)) return state;
  const purchased = {
    ...state, gold: getGoldAfterPurchase(state, id, config),
    shopPurchases: [...state.shopPurchases, id],
  };
  switch (id) {
    case 'golden_tongue':
      return { ...purchased, ownedGoldenTongue: true };
    case 'echo':
      return { ...purchased, echoBought: state.echoBought + purchaseStep, echoPending: true };
    case 'oblivion':
      return {
        ...purchased, risk: Math.max(config.minRisk, state.risk + config.oblivionRisk),
        activeRumors: state.activeRumors.filter(r => r.id !== targetRumorId),
      };
  }
}
