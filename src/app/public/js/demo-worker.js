// 예시를 둘러볼 때는 장치가 없어도 된다. 새 녹음이 있으면 실제 대기 상태를 숨기지 않는다.
export function isSampleBrowsing(meta) {
  const worker = meta?.worker;
  return meta?.demo === true && worker?.online === false &&
    worker.queue?.waiting === 0 && worker.queue?.working === 0;
}
