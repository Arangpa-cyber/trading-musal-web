// "차트 보기" 메뉴 항목 — 대시보드에 그 종목 차트가 있을 때만(달러: 나스닥100 · 김진 탭 티커, 원화: 김진 탭 한국 종목 · 코인).
// 같은 창으로 넘어가고 뒤로 가기로 돌아온다. 현황 보유 종목·매수 건, 거래내역 매수·매도 카드가 함께 쓴다.
import { ChartCandlestick } from 'lucide-react'
import type { Currency } from '../core'
import { dashChartUrl, useDashFollow, useDashTickers } from '../data/dashTickers'
import type { MenuItem } from './Menu'

/** (자산명, 통화) → 넣을 항목(없으면 빈 목록). */
export type ChartMenu = (assetName: string, currency: Currency) => MenuItem[]

export function useChartMenu(): ChartMenu {
  const tickers = useDashTickers()
  const follow = useDashFollow()
  return (assetName, currency) => {
    const url = dashChartUrl(assetName, currency, tickers, follow)
    return url ? [{ label: '차트 보기', detail: '추세 대시보드의 큰 차트', icon: ChartCandlestick, onSelect: () => window.location.assign(url) }] : []
  }
}
