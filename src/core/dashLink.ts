// 추세 대시보드(같은 주소 arangpa-cyber.github.io) 크게 보기 차트로 가는 기호 — 대시보드 index.html의 무살 연결(muKey · muSym)과 같은 규칙.
// 달러 기록: 자산명 앞의 영문 티커가 대시보드 종목 목록이나 김진 탭에 있으면 그것, 없고 코인 차트가 있으면 BTC → BTC-USD.
// 원화 기록(2026-12-09): 김진 탭의 한국 종목(6자리.KS/.KQ)과 이름 · 짧은 이름 · 6자리 코드로 맞춤(띄어쓰기 · 대소문자 무시),
// 아니면 코인(비트코인 · BTC → BTC-USD). 원화 기록은 영문 티커를 보지 않는다(SGC에너지가 미국 SGC로 읽히지 않게).
import type { Currency } from './types'

/** 대시보드 종목 목록(tickers.json) [티커, 회사 이름] */
export type DashTicker = [string, string]
/** 대시보드 김진 탭 기호(follow/kimjin.json) [기호, 이름, 짧은 이름] */
export type DashFollow = [string, string, string]

const tickerOf = (name: string): string => name.trim().toUpperCase().match(/^[A-Z][A-Z0-9.-]{0,6}(?![A-Z0-9])/)?.[0] ?? ''
const norm = (s: string): string => s.replace(/\s+/g, '').toUpperCase()

/** 이 기록의 대시보드 차트 기호(대시보드에 없으면 null). */
export function dashSymbol(assetName: string, currency: Currency, tickers: DashTicker[], follow: DashFollow[]): string | null {
  const known = (t: string) => tickers.some(([x]) => x === t) || follow.some(([x]) => x === t)
  const k = tickerOf(assetName)
  const coin = k && !k.endsWith('-USD') && known(`${k}-USD`) ? `${k}-USD` : null
  if (currency === 'USD') return k && known(k) ? k : coin
  const n = norm(assetName)
  const code = n.match(/(?:^|\D)(\d{6})(?!\d)/)?.[1]
  const hit = (re: RegExp) =>
    follow.find(([t, name, short]) => re.test(t) && ((!!code && t.slice(0, 6) === code) || [name, short].some((v) => !!v && norm(v) === n)))?.[0]
  return hit(/^\d{6}\.K[SQ]$/) ?? hit(/^[A-Z0-9]+-USD$/) ?? coin
}
