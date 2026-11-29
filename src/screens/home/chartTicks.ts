// 총자산 추이 격자 — 가로선은 기준값(총자산 = 시작점 100%, 누적손익 = 0)에서 같은 간격, 세로선은 매달 1일.

/** 가로선 위치. unit = 간격을 재는 단위(총자산 금액 보기 = 시작 총자산의 1%, 나머지 = 1). 칸이 7개를 넘지 않는 가장 촘촘한 1·2·2.5·5 간격. */
export function anchoredTicks(min: number, max: number, anchor: number, unit = 1): number[] {
  const lo = (min - anchor) / unit
  const hi = (max - anchor) / unit
  for (let mag = 1; ; mag *= 10) {
    for (const m of [1, 2, 2.5, 5]) {
      const step = m * mag
      if (!Number.isInteger(step)) continue
      const from = Math.floor(lo / step)
      const to = Math.ceil(hi / step)
      if (to - from <= 7) return Array.from({ length: to - from + 1 }, (_, i) => anchor + (from + i) * step * unit)
    }
  }
}

/** 그해의 매달 1일(다음 해 1월 1일까지 13개)과 각 달의 가운데(월 이름 자리). */
export function monthGrid(year: number): { starts: number[]; middles: number[] } {
  const starts = Array.from({ length: 13 }, (_, i) => new Date(year, i, 1).getTime())
  return { starts, middles: starts.slice(0, 12).map((t, i) => (t + starts[i + 1]) / 2) }
}
