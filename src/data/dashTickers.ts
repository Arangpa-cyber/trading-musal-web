// 추세 대시보드(같은 주소 arangpa-cyber.github.io의 나스닥100 대시보드)의 기호 목록 — 매수 화면 자산명 자동완성, "차트 보기"용.
// 대시보드는 무살 기록을 달러는 자산명 = 티커로, 원화는 김진 탭의 한국 종목 이름으로 맞춰 차트에 그린다(규칙은 core/dashLink.ts).
// 대시보드 저장소의 tickers.json(나스닥100 종목)과 follow/kimjin.json(5층 김진 탭: 한국 종목 · 코인 · 그 밖)을 읽고
// 하루 동안 이 기기에 저장해 둔다. 못 읽으면 저장해 둔 것, 그것도 없으면 빈 목록(자동완성·차트 보기만 빠지고 입력은 그대로).
import { useEffect, useState } from 'react'
import { dashSymbol, type Currency, type DashFollow, type DashTicker } from '../core'

export type { DashFollow, DashTicker }

const DASH = 'https://arangpa-cyber.github.io/trend-dashboard/'
const DAY = 86_400_000

/**
 * 대시보드의 이 종목 크게 보기 차트 주소(대시보드에 없으면 null). `#chart=` 형식은 대시보드 openLinked와 맞춘다.
 */
export function dashChartUrl(assetName: string, currency: Currency, tickers: DashTicker[], follow: DashFollow[]): string | null {
  const symbol = dashSymbol(assetName, currency, tickers, follow)
  return symbol ? `${DASH}#chart=${encodeURIComponent(symbol)}` : null
}

type List<T> = { source: string; key: string; parse: (j: { items?: unknown }) => T[] }

const str = (v: unknown): string => (typeof v === 'string' ? v : '')
const TICKERS: List<DashTicker> = {
  source: `${DASH}tickers.json`,
  key: 'dashTickers',
  parse: (j) =>
    (Array.isArray(j.items) ? j.items : []).filter(
      (x): x is DashTicker => Array.isArray(x) && typeof x[0] === 'string' && typeof x[1] === 'string',
    ),
}
// 김진 탭 항목 {t 기호, name 이름, lb 짧은 이름, …}에서 기호와 두 이름만
const FOLLOW: List<DashFollow> = {
  source: `${DASH}follow/kimjin.json`,
  key: 'dashFollow',
  parse: (j) =>
    (Array.isArray(j.items) ? (j.items as Record<string, unknown>[]) : [])
      .filter((x) => !!x && typeof x.t === 'string')
      .map((x): DashFollow => [str(x.t), str(x.name), str(x.lb)]),
}

function cached<T>(list: List<T>): { at: number; items: T[] } | null {
  try {
    const v = JSON.parse(localStorage.getItem(list.key) ?? 'null') as { at?: unknown; items?: unknown } | null
    return v && typeof v.at === 'number' && Array.isArray(v.items) ? { at: v.at, items: v.items as T[] } : null
  } catch {
    return null
  }
}

const pending = new Map<string, Promise<unknown[]>>()
function load<T>(list: List<T>): Promise<T[]> {
  const c = cached(list)
  if (c && Date.now() - c.at < DAY) return Promise.resolve(c.items)
  let p = pending.get(list.key) as Promise<T[]> | undefined
  if (!p) {
    p = fetch(list.source)
      .then((r) => (r.ok ? (r.json() as Promise<{ items?: unknown }>) : Promise.reject(new Error(String(r.status)))))
      .then((j) => {
        const items = list.parse(j)
        try {
          localStorage.setItem(list.key, JSON.stringify({ at: Date.now(), items }))
        } catch {
          // 저장을 못 해도 이번에는 쓴다
        }
        return items
      })
      .catch(() => c?.items ?? [])
      .finally(() => {
        pending.delete(list.key)
      })
    pending.set(list.key, p)
  }
  return p
}

function useList<T>(list: List<T>): T[] {
  const [items, setItems] = useState<T[]>(() => cached(list)?.items ?? [])
  useEffect(() => {
    let alive = true
    load(list).then((v) => {
      if (alive) setItems(v)
    })
    return () => {
      alive = false
    }
  }, [list])
  return items
}

/** 대시보드 나스닥100 티커 목록(처음엔 저장해 둔 것, 받으면 바뀜). */
export const useDashTickers = (): DashTicker[] => useList(TICKERS)
/** 대시보드 김진 탭 기호 목록(한국 종목 · 코인 등, 처음엔 저장해 둔 것, 받으면 바뀜). */
export const useDashFollow = (): DashFollow[] => useList(FOLLOW)
