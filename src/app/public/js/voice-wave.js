// 아차 로고의 음성 파형. 자리만으로 높이를 정해 늘 같은 모양이 나온다(상태 페이지와 같은 모양).
export function voiceWave(count) {
  return Array.from({ length: count }, (_, n) => {
    const loud = 0.5 + 0.5 * Math.sin(n / 5.2 - 1) * Math.cos(n / 13);
    const height = 10 + 86 * loud * (0.45 + 0.55 * Math.abs(Math.sin(n * 2.4)));
    return `<i style="height:${height.toFixed(0)}%;animation-delay:${(-n * 0.11).toFixed(2)}s"></i>`;
  }).join('');
}
