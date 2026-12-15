// 질문은 자유 문장이다. 단어 경계와 방향·품번·수량은 보존한다.
// 같은 질문에 답을 받았을 때만 해당 원본 행을 함께 제외한다.
export function orderQuestions(lines) {
  const groups = new Map();
  if (!Array.isArray(lines)) return [];
  lines.forEach((line, index) => {
    if (typeof line !== 'string') return;
    const text = line.trim().replace(/\s+/gu, ' ');
    if (!text) return;
    const key = text.replace(/[?？]+$/u, '').trim() || text;
    if (!groups.has(key)) groups.set(key, { text, indices: [] });
    groups.get(key).indices.push(index);
  });
  return [...groups.values()];
}

export function remainingQuestions(lines, answered) {
  const removed = new Set(orderQuestions(lines).flatMap((group, index) =>
    answered.has(index) ? group.indices : []));
  return lines.filter((_, index) => !removed.has(index));
}
