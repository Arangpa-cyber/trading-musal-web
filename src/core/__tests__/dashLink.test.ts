import { describe, expect, it } from 'vitest'
import { dashSymbol, type DashFollow, type DashTicker } from '../dashLink'

// 대시보드 tickers.json · follow/kimjin.json의 일부(2026-12-09)
const tickers: DashTicker[] = [['NVDA', 'NVIDIA'], ['QQQ', 'Invesco QQQ'], ['SGC', '가짜 미국 SGC']]
const follow: DashFollow[] = [
  ['018260.KS', '삼성SDS', '삼성SDS'],
  ['000660.KS', 'SK하이닉스', '하이닉스'],
  ['069500.KS', 'KODEX 200', 'KODEX200'],
  ['ORCL', '오라클', 'ORCL'],
  ['BTC-USD', '비트코인', 'BTC'],
]
const sym = (name: string, cur: 'KRW' | 'USD') => dashSymbol(name, cur, tickers, follow)

describe('대시보드 차트 기호 (대시보드 muSym과 같은 규칙)', () => {
  it('달러: 앞의 영문 티커가 나스닥100이나 김진 탭에 있으면', () => {
    expect(sym('NVDA', 'USD')).toBe('NVDA')
    expect(sym('nvda 2차', 'USD')).toBe('NVDA')
    expect(sym('ORCL', 'USD')).toBe('ORCL')
    expect(sym('TSLA', 'USD')).toBeNull()
  })
  it('원화 한국 종목: 이름 · 짧은 이름 · 6자리 코드, 띄어쓰기 · 대소문자 무시', () => {
    expect(sym('삼성SDS', 'KRW')).toBe('018260.KS')
    expect(sym('삼성sds', 'KRW')).toBe('018260.KS')
    expect(sym('SK 하이닉스', 'KRW')).toBe('000660.KS')
    expect(sym('하이닉스', 'KRW')).toBe('000660.KS')
    expect(sym('KODEX200', 'KRW')).toBe('069500.KS')
    expect(sym('삼성에스디에스(018260)', 'KRW')).toBe('018260.KS')
  })
  it('원화 기록은 영문 티커로 읽지 않는다', () => {
    expect(sym('SGC에너지', 'KRW')).toBeNull()
    expect(sym('달바글로벌', 'KRW')).toBeNull()
  })
  it('코인: 원화 비트코인 · BTC, 달러 BTC → BTC-USD, 차트 없는 코인은 없음', () => {
    expect(sym('비트코인', 'KRW')).toBe('BTC-USD')
    expect(sym('BTC', 'KRW')).toBe('BTC-USD')
    expect(sym('BTC', 'USD')).toBe('BTC-USD')
    expect(sym('ETH', 'KRW')).toBeNull()
  })
})
