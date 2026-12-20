// 앱에서만 호출하고 생성한 값을 createGame 또는 RESTART로 전달한다.
export function makeRunId(): string {
  return globalThis.crypto.randomUUID();
}
