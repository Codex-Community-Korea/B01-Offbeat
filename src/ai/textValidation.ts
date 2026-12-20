export function isValidAiText(value: unknown, limit: number): value is string {
  if (typeof value !== 'string' || !value.trim() || [...value].length > limit) return false
  const normalized = value.normalize('NFKC')
  if (/[\p{N}%\p{Cc}\p{Cf}]|퍼센트|골드|\bG\b/iu.test(normalized)) return false
  return !/한다\s*한다더라|(?:는다|인다|진다)대|(?:는다|인다|진다)더라더라|[가-힣][는인]한대/.test(normalized)
}
