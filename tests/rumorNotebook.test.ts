import { createElement, type ComponentType } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it } from 'vitest';
import type { GameState } from '../src/shared';
import { runWithInvariants } from './helpers/runWithInvariants';

type Props = { discovered: GameState['discoveredRecipes']; clue: string };
// UI 브랜치가 합쳐진 작업 공간에서 실제 컴포넌트만 검증한다.
const components = import.meta.glob<{ RumorNotebook: ComponentType<Props> }>(
  '../src/ui/components/RumorNotebook.tsx',
);
const [loadNotebook] = Object.values(components);

it.skipIf(!loadNotebook)('수첩 6칸, 미발견 표시, 최초 설명, 단서 표시와 빈 단서 문구', async () => {
  const { RumorNotebook } = await loadNotebook();
  const render = runWithInvariants((props: Props) => renderToStaticMarkup(createElement(RumorNotebook, props)));
  const empty = render({ discovered: [], clue: '' });
  expect(empty.match(/\?\?\?/g)).toHaveLength(6);
  expect(empty).toContain('오늘은 새로운 특수 소문이 없습니다.');
  const discovered: Props['discovered'] = [{ id: 'golden_tree', description: '황금 열매가 열렸다' }];
  const loading = render({ discovered, clue: '장소는 숲입니다' });
  expect(loading.match(/\?\?\?/g)).toHaveLength(5);
  expect(loading).toContain('황금 열매가 열렸다');
  expect(loading).toContain('장소는 숲입니다');
  const ready = render({ discovered, clue: '숲에서 반짝이는 것을 찾아보세요' });
  expect(ready).toContain('숲에서 반짝이는 것을 찾아보세요');
  expect(ready).not.toContain('장소는 숲입니다');
});
