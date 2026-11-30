// "차트 보기" 메뉴 항목 — 달러 종목이고 대시보드 목록에 있는 티커일 때만. 같은 창으로 넘어가고 뒤로 가기로 돌아온다.
// 현황 보유 종목·매수 건, 거래내역 매수·매도 카드가 함께 쓴다.
import { ChartCandlestick } from 'lucide-react'
import { dashChartUrl, useDashTickers } from '../data/dashTickers'
import type { MenuItem } from './Menu'

/** (자산명, 달러 종목인지) → 넣을 항목(없으면 빈 목록). */
export type ChartMenu = (assetName: string, isForeign: boolean) => MenuItem[]

export function useChartMenu(): ChartMenu {
  const tickers = useDashTickers()
  return (assetName, isForeign) => {
    const url = isForeign ? dashChartUrl(assetName, tickers) : null
    return url ? [{ label: '차트 보기', detail: '추세 대시보드의 큰 차트', icon: ChartCandlestick, onSelect: () => window.location.assign(url) }] : []
  }
}
