import { rumorTextLimits } from '../shared/ai';
import { specialRecipeIds } from '../shared/ids';
import type { GameState } from '../shared/types';

export type StorageLike = Pick<Storage, 'getItem' | 'setItem'>;
type Discoveries = GameState['discoveredRecipes'];
type Session = { entries: Discoveries; unsaved: boolean };

const key = 'rumor.discovered.v2';
const legacyNotebookKey = 'rumor:notebook:v1';
const browserSession: Session = { entries: [], unsaved: false };
const injectedSessions = new WeakMap<StorageLike, Session>();

function sessionFor(storage?: StorageLike): Session {
  if (!storage) return browserSession;
  let session = injectedSessions.get(storage);
  if (!session) {
    session = { entries: [], unsaved: false };
    injectedSessions.set(storage, session);
  }
  return session;
}

function normalize(value: unknown): Discoveries {
  if (!Array.isArray(value)) return [];
  const entries: Discoveries = [];
  for (const item of value) {
    if (!item || typeof item !== 'object' || !specialRecipeIds.includes(item.id)) continue;
    const description = typeof item.description === 'string'
      && Array.from(item.description).length <= rumorTextLimits.eventDescription ? item.description : '';
    const previous = entries.find(entry => entry.id === item.id);
    if (!previous) entries.push({ id: item.id, description });
    else if (!previous.description) previous.description = description;
  }
  return entries;
}

function decode(raw: string | null): Discoveries {
  if (raw === null) return [];
  try {
    return normalize(JSON.parse(raw));
  } catch {
    return [];
  }
}

export function loadDiscovered(storage?: StorageLike): Discoveries {
  const session = sessionFor(storage);
  // 쓰기만 실패한 경우 저장소에는 이전 설명이 남아 있을 수 있다.
  if (!session.unsaved) {
    try {
      const store = storage ?? globalThis.localStorage;
      if (store) {
        session.entries = normalize([...decode(store.getItem(key)), ...decode(store.getItem(legacyNotebookKey))]);
      }
    } catch {
      // localStorage 속성 접근과 getItem 모두 거부될 수 있다.
    }
  }
  return session.entries.map(entry => ({ ...entry }));
}

export function saveDiscovered(list: Discoveries, storage?: StorageLike): void {
  const session = sessionFor(storage);
  session.entries = normalize(list);
  session.unsaved = true;
  try {
    const store = storage ?? globalThis.localStorage;
    if (!store) return;
    store.setItem(key, JSON.stringify(session.entries));
    session.unsaved = false;
  } catch {
    // 다음 저장이 성공할 때까지 최신 발견 기록은 세션에만 둔다.
  }
}
